import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { getEventsForOffer } from '@/server/events/log';
import { getOfferSnapshot } from '@/server/routers/deals';
import type { ActivityEvent } from '@/server/events/types';

export const queryOfferEventsInput = z.object({
  offer_id: z.string().min(1),
  since_iso: z.string().optional(),
});

export const queryPartnerStatusInput = z.object({
  partner_slug: z.string().min(1),
  offer_id: z.string().min(1),
});

export const queryUserOfferHistoryInput = z.object({
  user_id: z.string().min(1),
  partner_slug: z.string().min(1),
});

export type QueryOfferEventsInput = z.infer<typeof queryOfferEventsInput>;
export type QueryPartnerStatusInput = z.infer<typeof queryPartnerStatusInput>;
export type QueryUserOfferHistoryInput = z.infer<typeof queryUserOfferHistoryInput>;

export type PartnerStatus = {
  partner_slug: string;
  offer_id: string;
  attribution_last_checked: string;
  last_known_state: 'pending' | 'verified' | 'failed' | 'paid';
  known_issues: string[];
};

export type UserOfferHistory = {
  user_id: string;
  partner_slug: string;
  total_offers: number;
  completion_rate: number;
  typical_time_to_verify_minutes: number;
};

// Scripted partner state — deterministic by offer_id so the demo is reproducible.
// The iOS-attribution-lag issue is seeded against any offer whose id starts with
// 'needs_attention_' so the agent reliably reasons about it for the "Why is this
// stuck?" demo beat. Other offers return a clean "verified" status.
export function runQueryPartnerStatus(input: QueryPartnerStatusInput): PartnerStatus {
  const snapshot = getOfferSnapshot(input.offer_id);
  const now = new Date();
  const isSeededStuck = snapshot?.scenario_key === 'needs_attention';

  return {
    partner_slug: input.partner_slug,
    offer_id: input.offer_id,
    attribution_last_checked: new Date(now.getTime() - 8 * 60 * 1000).toISOString(),
    last_known_state: isSeededStuck ? 'pending' : 'verified',
    known_issues: isSeededStuck ? ['ios_attribution_lag_24h'] : [],
  };
}

export function runQueryUserOfferHistory(
  input: QueryUserOfferHistoryInput,
): UserOfferHistory {
  return {
    user_id: input.user_id,
    partner_slug: input.partner_slug,
    total_offers: 7,
    completion_rate: 0.71,
    typical_time_to_verify_minutes: 42,
  };
}

export function runQueryOfferEvents(input: QueryOfferEventsInput): ActivityEvent[] {
  const events = getEventsForOffer(input.offer_id);
  if (!input.since_iso) return events;
  const since = Date.parse(input.since_iso);
  if (!Number.isFinite(since)) return events;
  return events.filter((event) => Date.parse(event.at) >= since);
}

export const INVESTIGATION_TOOLS: Anthropic.Messages.Tool[] = [
  {
    name: 'queryOfferEvents',
    description:
      'Return every event in the offer event log. Shows offer creation, status changes, partner webhooks, and milestone completions. Use this first to anchor your reasoning.',
    input_schema: {
      type: 'object',
      properties: {
        offer_id: {
          type: 'string',
          description: 'The offer_id to query. Matches the offer being investigated.',
        },
        since_iso: {
          type: 'string',
          description: 'Optional ISO-8601 timestamp. Only events at or after this time are returned.',
        },
      },
      required: ['offer_id'],
    },
  },
  {
    name: 'queryPartnerStatus',
    description:
      "Return the partner's current attribution posture for this offer: last time we checked, the last known state ('pending' | 'verified' | 'failed' | 'paid'), and any known issues (e.g. 'ios_attribution_lag_24h'). Call this to explain why the partner hasn't confirmed.",
    input_schema: {
      type: 'object',
      properties: {
        partner_slug: {
          type: 'string',
          description: 'The partner slug on the offer (e.g. "gokart").',
        },
        offer_id: {
          type: 'string',
          description: 'The offer_id to query.',
        },
      },
      required: ['partner_slug', 'offer_id'],
    },
  },
  {
    name: 'queryUserOfferHistory',
    description:
      "Return the user's history with a specific partner: total offers, completion rate, and typical time to verify. Useful when you want to judge whether this user's experience is unusual.",
    input_schema: {
      type: 'object',
      properties: {
        user_id: {
          type: 'string',
          description: 'The user_id.',
        },
        partner_slug: {
          type: 'string',
          description: 'The partner slug.',
        },
      },
      required: ['user_id', 'partner_slug'],
    },
  },
];

export type ToolName = 'queryOfferEvents' | 'queryPartnerStatus' | 'queryUserOfferHistory';

export function runTool(
  name: string,
  input: Record<string, unknown>,
): { ok: true; output: unknown } | { ok: false; error: string } {
  try {
    switch (name as ToolName) {
      case 'queryOfferEvents': {
        const parsed = queryOfferEventsInput.parse(input);
        return { ok: true, output: runQueryOfferEvents(parsed) };
      }
      case 'queryPartnerStatus': {
        const parsed = queryPartnerStatusInput.parse(input);
        return { ok: true, output: runQueryPartnerStatus(parsed) };
      }
      case 'queryUserOfferHistory': {
        const parsed = queryUserOfferHistoryInput.parse(input);
        return { ok: true, output: runQueryUserOfferHistory(parsed) };
      }
      default:
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}
