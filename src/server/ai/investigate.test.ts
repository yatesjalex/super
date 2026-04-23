import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appRouter } from '../routers/_app';
import { __resetActivityStore } from '../routers/deals';
import { __resetIdempotencyStore } from '../webhooks/idempotency';
import { getLatestSeq } from '../events/log';
import { findCachedInvestigation } from './cache';
import { streamInvestigation, type InvestigationStreamEvent } from './investigate';

// These tests run against the demo-mode simulator (ANTHROPIC_API_KEY unset).
// They assert the shape of the stream, not Claude behaviour.
beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  __resetActivityStore();
  __resetIdempotencyStore();
});

afterEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

async function collect(offerId: string): Promise<InvestigationStreamEvent[]> {
  const events: InvestigationStreamEvent[] = [];
  for await (const event of streamInvestigation(offerId)) {
    events.push(event);
  }
  return events;
}

async function firstNeedsAttentionOfferId(): Promise<string> {
  const caller = appRouter.createCaller({ scenario: 'needs-attention' }).deals;
  const list = await caller.getActivityOfferPlacements({ device_platform: 'web' });
  const first = list.data.pending[0];
  if (!first) throw new Error('expected fixture to include a needs_attention offer');
  return first.id;
}

async function firstTrackingOfferId(): Promise<string> {
  const caller = appRouter.createCaller({ scenario: 'tracking' }).deals;
  const list = await caller.getActivityOfferPlacements({ device_platform: 'web' });
  const first = list.data.pending[0];
  if (!first) throw new Error('expected fixture to include a tracking offer');
  return first.id;
}

describe('streamInvestigation (demo mode)', () => {
  it('emits tool_use, tool_result, text, and done events in order', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const events = await collect(offerId);

    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('tool_use');
    expect(kinds).toContain('tool_result');
    expect(kinds).toContain('text_delta');
    expect(kinds[kinds.length - 1]).toBe('done');
  });

  it('names queryOfferEvents and queryPartnerStatus as the tool calls', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const events = await collect(offerId);
    const toolUses = events.flatMap((e) => (e.kind === 'tool_use' ? [e.name] : []));
    expect(toolUses).toEqual(['queryOfferEvents', 'queryPartnerStatus']);
  });

  it('for a needs_attention offer, recommends recheck_attribution with the iOS-lag partner issue named', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const events = await collect(offerId);
    const done = events.at(-1);
    expect(done?.kind).toBe('done');
    if (done?.kind === 'done') {
      expect(done.recommendation?.action).toBe('recheck_attribution');
      expect(done.summary.toLowerCase()).toContain('ios_attribution_lag_24h');
      expect(done.mode).toBe('demo');
      expect(done.cached).toBe(false);
    }
  });

  it('persists the result as an investigation_completed event in the log', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const seqBefore = getLatestSeq();
    await collect(offerId);
    const cached = findCachedInvestigation(offerId, seqBefore);
    expect(cached).not.toBeNull();
    expect(cached?.recommendation?.action).toBe('recheck_attribution');
  });

  it('replays from the cache on a second run without reinvoking the agent', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const first = await collect(offerId);
    const second = await collect(offerId);
    const firstDone = first.at(-1);
    const secondDone = second.at(-1);
    if (secondDone?.kind === 'done' && firstDone?.kind === 'done') {
      expect(secondDone.cached).toBe(true);
      expect(secondDone.summary).toEqual(firstDone.summary);
    }
    const toolUses = second.filter((e) => e.kind === 'tool_use').length;
    expect(toolUses).toBe(firstDone?.kind === 'done' ? firstDone.tool_calls.length : 0);
  });

  it('for a tracking offer (no known issues), the answer omits the lag issue id and recommends contact_support', async () => {
    const offerId = await firstTrackingOfferId();
    const events = await collect(offerId);
    const done = events.at(-1);
    if (done?.kind === 'done') {
      expect(done.summary.toLowerCase()).not.toContain('ios_attribution_lag_24h');
      expect(done.recommendation?.action).toBe('contact_support');
    }
  });

  it('produces a short answer (at most 3 sentences)', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    const events = await collect(offerId);
    const done = events.at(-1);
    if (done?.kind === 'done') {
      const sentenceCount = (done.summary.match(/[.!?](\s|$)/g) ?? []).length;
      expect(sentenceCount).toBeLessThanOrEqual(3);
    }
  });

  it('yields an error event when the offer does not exist', async () => {
    const events = await collect('nonexistent-offer-id');
    expect(events).toHaveLength(1);
    expect(events[0].kind).toBe('error');
  });
});

describe('deals.getInvestigation (tRPC procedure)', () => {
  it('returns null cached before any investigation has run', async () => {
    const caller = appRouter.createCaller({ scenario: 'needs-attention' }).deals;
    const offerId = await firstNeedsAttentionOfferId();
    const result = await caller.getInvestigation({ offer_id: offerId });
    expect(result.cached).toBeNull();
    expect(result.demo_mode).toBe(true);
  });

  it('returns the cached summary after investigate has run for the same seq', async () => {
    const offerId = await firstNeedsAttentionOfferId();
    await collect(offerId);
    const caller = appRouter.createCaller({ scenario: 'needs-attention' }).deals;
    const result = await caller.getInvestigation({ offer_id: offerId });
    expect(result.cached).not.toBeNull();
    expect(result.cached?.recommendation?.action).toBe('recheck_attribution');
  });

  it('throws NOT_FOUND when the offer is unknown', async () => {
    const caller = appRouter.createCaller({ scenario: 'needs-attention' }).deals;
    await expect(caller.getInvestigation({ offer_id: 'missing' })).rejects.toThrow();
  });
});
