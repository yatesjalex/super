import { TRPCError } from '@trpc/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { publicProcedure, router } from '../trpc';
import type { Scenario } from '../context';
import scenariosFixture from '../fixtures/scenarios.json';

const eventSchema = z.object({
  id: z.string(),
  name: z.string(),
  payout: z.string().nullable(),
  is_completed: z.boolean(),
  days_remaining: z.number().nullable(),
  completed_at: z.string().nullable(),
  is_expired: z.boolean(),
  display_order: z.number(),
  is_side_quest: z.boolean(),
});

const offerSchema = z.object({
  id: z.string(),
  title: z.string(),
  icon_url: z.string(),
  images: z.object({
    default: z.string().nullable(),
    medium: z.string().nullable(),
    large: z.string().nullable(),
  }),
  assets: z.object({
    images: z.record(z.unknown()),
    video_url: z.string().nullable(),
    screenshots: z.array(z.unknown()),
  }),
  description: z.string(),
  secondary_description: z.string(),
  additional_information: z.string(),
  detailed_highlights: z.unknown().nullable(),
  supported_platforms: z.array(z.string()),
  offer_status: z.string(),
  payout: z.string(),
  requirements: z.string(),
  redirect_url: z.string(),
  categories: z.array(z.string()),
  events: z.array(eventSchema),
  last_completed_at: z.string().nullable(),
  started_at: z.string().nullable(),
  support_url: z.string().nullable(),
  partner_slug: z.string(),
  metric_value: z.unknown().nullable(),
  payout_boost_factor: z.unknown().nullable(),
  featured_copy: z.unknown().nullable(),
  user_offer_activity: z.object({
    status: z.string().nullable(),
    created_at: z.string().nullable(),
  }),
  offer_progress_state: z.unknown().nullable(),
});

const responseSchema = z.object({
  data: z.object({
    pending: z.array(offerSchema),
    in_progress: z.array(offerSchema),
    completed: z.array(offerSchema),
  }),
});

type Bucket = 'pending' | 'in_progress' | 'completed';
type ScenarioKey = 'tracking' | 'needs_attention' | 'in_progress' | 'rewarded';

const BUCKETS = ['pending', 'in_progress', 'completed'] as const satisfies readonly Bucket[];
const SCENARIO_KEYS = [
  'tracking',
  'needs_attention',
  'in_progress',
  'rewarded',
] as const satisfies readonly ScenarioKey[];

type FixtureEntry = {
  _bucket: Bucket;
  _createdAtMinutesAgo: number | null;
  _startedAtMinutesAgo: number | null;
  _lastCompletedAtMinutesAgo: number | null;
  _eventCompletedAtMinutesAgo: (number | null)[];
  id: string;
  title: string;
  icon_url: string;
  images: { default: string | null; medium: string | null; large: string | null };
  assets: { images: Record<string, unknown>; video_url: string | null; screenshots: unknown[] };
  description: string;
  secondary_description: string;
  additional_information: string;
  detailed_highlights: unknown;
  supported_platforms: string[];
  offer_status: string;
  payout: string;
  requirements: string;
  redirect_url: string;
  categories: string[];
  events: Array<{
    id: string;
    name: string;
    payout: string | null;
    is_completed: boolean;
    days_remaining: number | null;
    is_expired: boolean;
    display_order: number;
    is_side_quest: boolean;
  }>;
  support_url: string | null;
  partner_slug: string;
  metric_value: unknown;
  payout_boost_factor: unknown;
  featured_copy: unknown;
  user_offer_activity: { status: string | null };
  offer_progress_state: unknown;
};

type FixtureShape = Record<ScenarioKey, FixtureEntry[]>;

function cloneFixture(): FixtureShape {
  return JSON.parse(JSON.stringify(scenariosFixture)) as FixtureShape;
}

const store: FixtureShape = cloneFixture();

export function __resetActivityStore(): void {
  const seed = cloneFixture();
  for (const key of SCENARIO_KEYS) {
    store[key] = seed[key];
  }
}

function findEntry(id: string): { key: ScenarioKey; index: number } | null {
  for (const key of SCENARIO_KEYS) {
    const index = store[key].findIndex((entry) => entry.id === id);
    if (index !== -1) return { key, index };
  }
  return null;
}

function minutesAgo(minutes: number | null, now: Date): string | null {
  if (minutes == null) return null;
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

function buildOffer(entry: FixtureEntry, now: Date): z.infer<typeof offerSchema> {
  const {
    _bucket,
    _createdAtMinutesAgo,
    _startedAtMinutesAgo,
    _lastCompletedAtMinutesAgo,
    _eventCompletedAtMinutesAgo,
    events,
    user_offer_activity,
    ...rest
  } = entry;
  void _bucket;

  return {
    ...rest,
    events: events.map((event, idx) => ({
      ...event,
      completed_at: event.is_completed
        ? minutesAgo(_eventCompletedAtMinutesAgo[idx] ?? _lastCompletedAtMinutesAgo, now)
        : null,
    })),
    last_completed_at: minutesAgo(_lastCompletedAtMinutesAgo, now),
    started_at: minutesAgo(_startedAtMinutesAgo, now),
    user_offer_activity: {
      status: user_offer_activity.status,
      created_at: minutesAgo(_createdAtMinutesAgo, now),
    },
  };
}

function keysForScenario(scenario: Scenario): ScenarioKey[] {
  switch (scenario) {
    case 'mixed':
      return [...SCENARIO_KEYS];
    case 'tracking':
      return ['tracking'];
    case 'needs-attention':
      return ['needs_attention'];
    case 'in-progress':
      return ['in_progress'];
    case 'rewarded':
      return ['rewarded'];
  }
}

const createInputSchema = z.object({
  device_platform: z.string(),
  scenario: z.enum(SCENARIO_KEYS).default('tracking'),
  bucket: z.enum(BUCKETS).default('pending'),
  title: z.string().min(1),
  partner_slug: z.string().min(1),
  payout: z.string(),
  icon_url: z.string().default(''),
  description: z.string().default(''),
  secondary_description: z.string().default(''),
  additional_information: z.string().default(''),
  requirements: z.string().default(''),
  redirect_url: z.string().default(''),
  offer_status: z.string().default('new'),
  supported_platforms: z.array(z.string()).default([]),
  categories: z.array(z.string()).default([]),
  user_offer_activity_status: z.string().nullable().default(null),
  created_at_minutes_ago: z.number().int().nullable().default(0),
  started_at_minutes_ago: z.number().int().nullable().default(null),
  last_completed_at_minutes_ago: z.number().int().nullable().default(null),
});

const updatePatchSchema = z
  .object({
    title: z.string().min(1),
    partner_slug: z.string().min(1),
    payout: z.string(),
    icon_url: z.string(),
    description: z.string(),
    secondary_description: z.string(),
    additional_information: z.string(),
    requirements: z.string(),
    redirect_url: z.string(),
    offer_status: z.string(),
    supported_platforms: z.array(z.string()),
    categories: z.array(z.string()),
    bucket: z.enum(BUCKETS),
    user_offer_activity_status: z.string().nullable(),
    created_at_minutes_ago: z.number().int().nullable(),
    started_at_minutes_ago: z.number().int().nullable(),
    last_completed_at_minutes_ago: z.number().int().nullable(),
  })
  .partial();

const updateInputSchema = z.object({
  device_platform: z.string(),
  id: z.string().min(1),
  patch: updatePatchSchema,
});

const deleteInputSchema = z.object({
  device_platform: z.string(),
  id: z.string().min(1),
});

const mutationResponseSchema = z.object({
  data: offerSchema,
});

const deleteResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    deleted: z.literal(true),
  }),
});

type CreateInput = z.infer<typeof createInputSchema>;
type UpdatePatch = z.infer<typeof updatePatchSchema>;

function buildEntryFromCreate(input: CreateInput): FixtureEntry {
  return {
    _bucket: input.bucket,
    _createdAtMinutesAgo: input.created_at_minutes_ago,
    _startedAtMinutesAgo: input.started_at_minutes_ago,
    _lastCompletedAtMinutesAgo: input.last_completed_at_minutes_ago,
    _eventCompletedAtMinutesAgo: [],
    id: randomUUID(),
    title: input.title,
    icon_url: input.icon_url,
    images: { default: null, medium: null, large: null },
    assets: { images: {}, video_url: null, screenshots: [] },
    description: input.description,
    secondary_description: input.secondary_description,
    additional_information: input.additional_information,
    detailed_highlights: null,
    supported_platforms: input.supported_platforms,
    offer_status: input.offer_status,
    payout: input.payout,
    requirements: input.requirements,
    redirect_url: input.redirect_url,
    categories: input.categories,
    events: [],
    support_url: null,
    partner_slug: input.partner_slug,
    metric_value: null,
    payout_boost_factor: null,
    featured_copy: null,
    user_offer_activity: { status: input.user_offer_activity_status },
    offer_progress_state: null,
  };
}

function applyPatch(entry: FixtureEntry, patch: UpdatePatch): FixtureEntry {
  const next: FixtureEntry = { ...entry };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.partner_slug !== undefined) next.partner_slug = patch.partner_slug;
  if (patch.payout !== undefined) next.payout = patch.payout;
  if (patch.icon_url !== undefined) next.icon_url = patch.icon_url;
  if (patch.description !== undefined) next.description = patch.description;
  if (patch.secondary_description !== undefined) next.secondary_description = patch.secondary_description;
  if (patch.additional_information !== undefined) next.additional_information = patch.additional_information;
  if (patch.requirements !== undefined) next.requirements = patch.requirements;
  if (patch.redirect_url !== undefined) next.redirect_url = patch.redirect_url;
  if (patch.offer_status !== undefined) next.offer_status = patch.offer_status;
  if (patch.supported_platforms !== undefined) next.supported_platforms = patch.supported_platforms;
  if (patch.categories !== undefined) next.categories = patch.categories;
  if (patch.bucket !== undefined) next._bucket = patch.bucket;
  if (patch.user_offer_activity_status !== undefined) {
    next.user_offer_activity = { status: patch.user_offer_activity_status };
  }
  if (patch.created_at_minutes_ago !== undefined) next._createdAtMinutesAgo = patch.created_at_minutes_ago;
  if (patch.started_at_minutes_ago !== undefined) next._startedAtMinutesAgo = patch.started_at_minutes_ago;
  if (patch.last_completed_at_minutes_ago !== undefined) {
    next._lastCompletedAtMinutesAgo = patch.last_completed_at_minutes_ago;
  }
  return next;
}

export const dealsRouter = router({
  getActivityOfferPlacements: publicProcedure
    .input(z.object({ device_platform: z.string() }))
    .output(responseSchema)
    .query(({ ctx }) => {
      const now = new Date();
      const entries = keysForScenario(ctx.scenario).flatMap((key) => store[key]);
      const bucketed: Record<Bucket, z.infer<typeof offerSchema>[]> = {
        pending: [],
        in_progress: [],
        completed: [],
      };
      for (const entry of entries) {
        bucketed[entry._bucket].push(buildOffer(entry, now));
      }
      return { data: bucketed };
    }),

  createActivityOfferPlacement: publicProcedure
    .input(createInputSchema)
    .output(mutationResponseSchema)
    .mutation(({ input }) => {
      const entry = buildEntryFromCreate(input);
      store[input.scenario].push(entry);
      return { data: buildOffer(entry, new Date()) };
    }),

  updateActivityOfferPlacement: publicProcedure
    .input(updateInputSchema)
    .output(mutationResponseSchema)
    .mutation(({ input }) => {
      const found = findEntry(input.id);
      if (!found) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No activity offer placement found with id "${input.id}"`,
        });
      }
      const updated = applyPatch(store[found.key][found.index], input.patch);
      store[found.key][found.index] = updated;
      return { data: buildOffer(updated, new Date()) };
    }),

  deleteActivityOfferPlacement: publicProcedure
    .input(deleteInputSchema)
    .output(deleteResponseSchema)
    .mutation(({ input }) => {
      const found = findEntry(input.id);
      if (!found) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No activity offer placement found with id "${input.id}"`,
        });
      }
      store[found.key].splice(found.index, 1);
      return { data: { id: input.id, deleted: true } };
    }),
});
