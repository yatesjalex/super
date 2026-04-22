import { TRPCError } from '@trpc/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { publicProcedure, router } from '../trpc';
import type { Scenario } from '../context';
import scenariosFixture from '../fixtures/scenarios.json';
import {
  __resetActivityEventLog,
  appendEvent,
  getEventsForOffer,
  getEventsSince,
  getLatestSeq,
} from '../events/log';
import { projectOfferFromEvents } from '../events/projection';
import type {
  ActivityEvent,
  Actor,
  Bucket,
  OfferPatch,
  OfferSnapshot,
  ScenarioKey,
} from '../events/types';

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

const BUCKETS = ['pending', 'in_progress', 'completed'] as const satisfies readonly Bucket[];
const SCENARIO_KEYS = [
  'tracking',
  'needs_attention',
  'in_progress',
  'rewarded',
] as const satisfies readonly ScenarioKey[];

type FixtureEntry = Omit<OfferSnapshot, 'scenario_key'>;
type FixtureShape = Record<ScenarioKey, FixtureEntry[]>;

function cloneFixture(): FixtureShape {
  return JSON.parse(JSON.stringify(scenariosFixture)) as FixtureShape;
}

const store = new Map<string, OfferSnapshot>();

const SEED_ACTOR: Actor = { kind: 'system' };
const USER_ACTOR: Actor = { kind: 'user', id: 'demo-user' };

function reprojectOffer(offerId: string): OfferSnapshot | null {
  const events = getEventsForOffer(offerId);
  const snapshot = projectOfferFromEvents(events);
  if (snapshot) {
    store.set(offerId, snapshot);
  } else {
    store.delete(offerId);
  }
  return snapshot;
}

export function __resetActivityStore(): void {
  store.clear();
  __resetActivityEventLog();
  const seed = cloneFixture();
  for (const scenarioKey of SCENARIO_KEYS) {
    for (const entry of seed[scenarioKey]) {
      const snapshot: OfferSnapshot = { ...entry, scenario_key: scenarioKey };
      appendEvent({
        kind: 'offer_created',
        actor: SEED_ACTOR,
        offer_id: snapshot.id,
        payload: snapshot,
      });
      store.set(snapshot.id, snapshot);
    }
  }
}

__resetActivityStore();

function minutesAgo(minutes: number | null, now: Date): string | null {
  if (minutes == null) return null;
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

function buildOffer(snapshot: OfferSnapshot, now: Date): z.infer<typeof offerSchema> {
  const {
    scenario_key: _scenarioKey,
    _bucket,
    _createdAtMinutesAgo,
    _startedAtMinutesAgo,
    _lastCompletedAtMinutesAgo,
    _eventCompletedAtMinutesAgo,
    events,
    user_offer_activity,
    ...rest
  } = snapshot;
  void _scenarioKey;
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

const activityEventSchema = z.custom<ActivityEvent>(
  (value) => typeof value === 'object' && value !== null && 'kind' in value && 'seq' in value,
);

const eventsResponseSchema = z.object({
  events: z.array(activityEventSchema),
  latest_seq: z.number(),
});

type CreateInput = z.infer<typeof createInputSchema>;
type UpdatePatch = z.infer<typeof updatePatchSchema>;

function buildSnapshotFromCreate(input: CreateInput): OfferSnapshot {
  return {
    id: randomUUID(),
    scenario_key: input.scenario,
    _bucket: input.bucket,
    _createdAtMinutesAgo: input.created_at_minutes_ago,
    _startedAtMinutesAgo: input.started_at_minutes_ago,
    _lastCompletedAtMinutesAgo: input.last_completed_at_minutes_ago,
    _eventCompletedAtMinutesAgo: [],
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

function resolvePatch(patch: UpdatePatch): OfferPatch {
  const out: OfferPatch = {};
  if (patch.title !== undefined) out.title = patch.title;
  if (patch.partner_slug !== undefined) out.partner_slug = patch.partner_slug;
  if (patch.payout !== undefined) out.payout = patch.payout;
  if (patch.icon_url !== undefined) out.icon_url = patch.icon_url;
  if (patch.description !== undefined) out.description = patch.description;
  if (patch.secondary_description !== undefined)
    out.secondary_description = patch.secondary_description;
  if (patch.additional_information !== undefined)
    out.additional_information = patch.additional_information;
  if (patch.requirements !== undefined) out.requirements = patch.requirements;
  if (patch.redirect_url !== undefined) out.redirect_url = patch.redirect_url;
  if (patch.offer_status !== undefined) out.offer_status = patch.offer_status;
  if (patch.supported_platforms !== undefined)
    out.supported_platforms = patch.supported_platforms;
  if (patch.categories !== undefined) out.categories = patch.categories;
  if (patch.bucket !== undefined) out._bucket = patch.bucket;
  if (patch.user_offer_activity_status !== undefined) {
    out.user_offer_activity = { status: patch.user_offer_activity_status };
  }
  if (patch.created_at_minutes_ago !== undefined)
    out._createdAtMinutesAgo = patch.created_at_minutes_ago;
  if (patch.started_at_minutes_ago !== undefined)
    out._startedAtMinutesAgo = patch.started_at_minutes_ago;
  if (patch.last_completed_at_minutes_ago !== undefined)
    out._lastCompletedAtMinutesAgo = patch.last_completed_at_minutes_ago;
  return out;
}

export const dealsRouter = router({
  getActivityOfferPlacements: publicProcedure
    .input(z.object({ device_platform: z.string() }))
    .output(responseSchema)
    .query(({ ctx }) => {
      const now = new Date();
      const allowed = new Set(keysForScenario(ctx.scenario));
      const bucketed: Record<Bucket, z.infer<typeof offerSchema>[]> = {
        pending: [],
        in_progress: [],
        completed: [],
      };
      for (const snapshot of store.values()) {
        if (!allowed.has(snapshot.scenario_key)) continue;
        bucketed[snapshot._bucket].push(buildOffer(snapshot, now));
      }
      return { data: bucketed };
    }),

  getActivityEvents: publicProcedure
    .input(z.object({ since_seq: z.number().int().nonnegative().default(0) }))
    .output(eventsResponseSchema)
    .query(({ input }) => {
      return {
        events: getEventsSince(input.since_seq),
        latest_seq: getLatestSeq(),
      };
    }),

  createActivityOfferPlacement: publicProcedure
    .input(createInputSchema)
    .output(mutationResponseSchema)
    .mutation(({ input }) => {
      const snapshot = buildSnapshotFromCreate(input);
      appendEvent({
        kind: 'offer_created',
        actor: USER_ACTOR,
        offer_id: snapshot.id,
        payload: snapshot,
      });
      const projected = reprojectOffer(snapshot.id);
      if (!projected) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Projection failed after offer_created',
        });
      }
      return { data: buildOffer(projected, new Date()) };
    }),

  updateActivityOfferPlacement: publicProcedure
    .input(updateInputSchema)
    .output(mutationResponseSchema)
    .mutation(({ input }) => {
      if (!store.has(input.id)) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No activity offer placement found with id "${input.id}"`,
        });
      }
      const resolved = resolvePatch(input.patch);
      appendEvent({
        kind: 'offer_updated',
        actor: USER_ACTOR,
        offer_id: input.id,
        patch: resolved,
      });
      const projected = reprojectOffer(input.id);
      if (!projected) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Projection failed after offer_updated',
        });
      }
      return { data: buildOffer(projected, new Date()) };
    }),

  deleteActivityOfferPlacement: publicProcedure
    .input(deleteInputSchema)
    .output(deleteResponseSchema)
    .mutation(({ input }) => {
      if (!store.has(input.id)) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No activity offer placement found with id "${input.id}"`,
        });
      }
      appendEvent({
        kind: 'offer_deleted',
        actor: USER_ACTOR,
        offer_id: input.id,
      });
      reprojectOffer(input.id);
      return { data: { id: input.id, deleted: true } };
    }),
});
