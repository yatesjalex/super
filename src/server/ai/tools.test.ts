import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __resetActivityStore } from '../routers/deals';
import { __resetIdempotencyStore } from '../webhooks/idempotency';
import { appRouter } from '../routers/_app';
import {
  INVESTIGATION_TOOLS,
  runQueryPartnerStatus,
  runQueryUserOfferHistory,
  runTool,
} from './tools';

beforeEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

afterEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

async function findNeedsAttentionOfferId(): Promise<string> {
  const caller = appRouter.createCaller({ scenario: 'needs-attention' }).deals;
  const list = await caller.getActivityOfferPlacements({ device_platform: 'web' });
  const first = list.data.pending[0];
  if (!first) throw new Error('expected fixture to provide a needs_attention offer');
  return first.id;
}

async function findTrackingOfferId(): Promise<string> {
  const caller = appRouter.createCaller({ scenario: 'tracking' }).deals;
  const list = await caller.getActivityOfferPlacements({ device_platform: 'web' });
  const first = list.data.pending[0];
  if (!first) throw new Error('expected fixture to provide a tracking offer');
  return first.id;
}

describe('INVESTIGATION_TOOLS', () => {
  it('declares three tools with matching names', () => {
    const names = INVESTIGATION_TOOLS.map((tool) => tool.name).sort();
    expect(names).toEqual([
      'queryOfferEvents',
      'queryPartnerStatus',
      'queryUserOfferHistory',
    ]);
  });

  it('each tool has a Zod-backed input_schema with required fields', () => {
    for (const tool of INVESTIGATION_TOOLS) {
      expect(tool.input_schema).toHaveProperty('properties');
      expect(tool.input_schema).toHaveProperty('required');
    }
  });
});

describe('runQueryPartnerStatus (scripted)', () => {
  it('returns the ios_attribution_lag_24h known issue for needs_attention offers', async () => {
    const offerId = await findNeedsAttentionOfferId();
    const status = runQueryPartnerStatus({ partner_slug: 'gokart', offer_id: offerId });
    expect(status.known_issues).toContain('ios_attribution_lag_24h');
    expect(status.last_known_state).toBe('pending');
  });

  it('returns clean data for tracking offers', async () => {
    const offerId = await findTrackingOfferId();
    const status = runQueryPartnerStatus({ partner_slug: 'gokart', offer_id: offerId });
    expect(status.known_issues).toEqual([]);
    expect(status.last_known_state).toBe('verified');
  });
});

describe('runQueryUserOfferHistory (scripted)', () => {
  it('returns deterministic history shape', () => {
    const history = runQueryUserOfferHistory({ user_id: 'demo-user', partner_slug: 'gokart' });
    expect(history).toMatchObject({
      user_id: 'demo-user',
      partner_slug: 'gokart',
      total_offers: expect.any(Number),
      completion_rate: expect.any(Number),
      typical_time_to_verify_minutes: expect.any(Number),
    });
  });
});

describe('runTool', () => {
  it('validates tool input via Zod', async () => {
    const offerId = await findNeedsAttentionOfferId();
    const ok = runTool('queryOfferEvents', { offer_id: offerId });
    expect(ok.ok).toBe(true);
  });

  it('returns an error result for unknown tools', () => {
    const result = runTool('somethingElse', {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Unknown tool');
    }
  });

  it('returns an error result for invalid input', () => {
    const result = runTool('queryOfferEvents', {});
    expect(result.ok).toBe(false);
  });

  it('returns the offer event log via queryOfferEvents', async () => {
    const offerId = await findNeedsAttentionOfferId();
    const result = runTool('queryOfferEvents', { offer_id: offerId });
    expect(result.ok).toBe(true);
    if (result.ok && Array.isArray(result.output)) {
      expect(result.output.length).toBeGreaterThanOrEqual(1);
      expect(result.output[0]).toMatchObject({
        kind: 'offer_created',
        offer_id: offerId,
      });
    }
  });
});
