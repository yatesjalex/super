import { describe, expect, it } from 'vitest';
import {
  applyOptimisticEntriesToResponse,
  applyOptimisticToOffer,
  createOptimisticEntry,
  OPTIMISTIC_FIELD_KEYS,
  resolveOptimisticAgainstEvent,
  type OptimisticEntry,
} from './optimistic';
import type { ActivityEvent } from '@/server/events/types';
import { buildOffer } from '@/server/events/buildOffer';
import type { ActivityResponse } from './applyEvent';
import type { OfferSnapshot } from '@/server/events/types';

const OFFER_ID = 'offer-1';
const NOW = new Date('2026-04-22T00:00:00.000Z');

function snapshot(overrides: Partial<OfferSnapshot> = {}): OfferSnapshot {
  return {
    id: OFFER_ID,
    scenario_key: 'needs_attention',
    _bucket: 'pending',
    _createdAtMinutesAgo: 60,
    _startedAtMinutesAgo: null,
    _lastCompletedAtMinutesAgo: null,
    _eventCompletedAtMinutesAgo: [],
    title: 'Demo offer',
    icon_url: '',
    images: { default: null, medium: null, large: null },
    assets: { images: {}, video_url: null, screenshots: [] },
    description: '',
    secondary_description: '',
    additional_information: '',
    detailed_highlights: null,
    supported_platforms: [],
    offer_status: 'new',
    payout: '1.00',
    requirements: '',
    redirect_url: '',
    categories: [],
    events: [],
    support_url: null,
    partner_slug: 'demo',
    metric_value: null,
    payout_boost_factor: null,
    featured_copy: null,
    user_offer_activity: { status: 'RETRY' },
    offer_progress_state: null,
    ...overrides,
  };
}

function entry(
  patch: OptimisticEntry['patch'],
  overrides: Partial<OptimisticEntry> = {},
): OptimisticEntry {
  return {
    mutation_id: 'mut-1',
    offer_id: OFFER_ID,
    patch,
    created_at: NOW.getTime(),
    ...overrides,
  };
}

describe('createOptimisticEntry', () => {
  it('generates a mutation_id and created_at when not supplied', () => {
    const result = createOptimisticEntry({
      offer_id: OFFER_ID,
      patch: { user_offer_activity_status: 'IN_PROGRESS' },
    });
    expect(result.offer_id).toBe(OFFER_ID);
    expect(result.patch).toEqual({ user_offer_activity_status: 'IN_PROGRESS' });
    expect(typeof result.mutation_id).toBe('string');
    expect(result.mutation_id.length).toBeGreaterThan(0);
    expect(typeof result.created_at).toBe('number');
  });

  it('honours explicit mutation_id and created_at', () => {
    const result = createOptimisticEntry({
      offer_id: OFFER_ID,
      patch: { title: 'New' },
      mutation_id: 'fixed',
      created_at: 123,
    });
    expect(result.mutation_id).toBe('fixed');
    expect(result.created_at).toBe(123);
  });
});

describe('applyOptimisticToOffer', () => {
  it('merges the optimistic patch into a wire offer', () => {
    const offer = buildOffer(snapshot(), NOW);
    const e = entry({ user_offer_activity_status: 'IN_PROGRESS', title: 'Override' });
    const patched = applyOptimisticToOffer(offer, e);
    expect(patched.title).toBe('Override');
    expect(patched.user_offer_activity.status).toBe('IN_PROGRESS');
    expect(patched.user_offer_activity.created_at).toBe(offer.user_offer_activity.created_at);
  });

  it('returns the original offer reference when patch is empty', () => {
    const offer = buildOffer(snapshot(), NOW);
    const patched = applyOptimisticToOffer(offer, entry({}));
    expect(patched).toBe(offer);
  });
});

describe('resolveOptimisticAgainstEvent', () => {
  const e = entry({ user_offer_activity_status: 'IN_PROGRESS' });

  it('returns unrelated for events on a different offer', () => {
    const event: ActivityEvent = {
      seq: 5,
      at: NOW.toISOString(),
      kind: 'activity_status_changed',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: 'other-offer',
      from: 'RETRY',
      to: 'IN_PROGRESS',
      reason: null,
    };
    expect(resolveOptimisticAgainstEvent(e, event)).toEqual({ kind: 'unrelated' });
  });

  it('returns unrelated for partner_webhook_received audit frames', () => {
    const event: ActivityEvent = {
      seq: 5,
      at: NOW.toISOString(),
      kind: 'partner_webhook_received',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: OFFER_ID,
      event_name: 'attribution_verified',
      idempotency_key: 'k1',
    };
    expect(resolveOptimisticAgainstEvent(e, event)).toEqual({ kind: 'unrelated' });
  });

  it('returns match when offer_updated sets the same user_offer_activity.status', () => {
    const event: ActivityEvent = {
      seq: 6,
      at: NOW.toISOString(),
      kind: 'offer_updated',
      actor: { kind: 'system' },
      offer_id: OFFER_ID,
      patch: { user_offer_activity: { status: 'IN_PROGRESS' } },
    };
    expect(resolveOptimisticAgainstEvent(e, event)).toEqual({ kind: 'match' });
  });

  it('returns conflict when offer_updated sets a different user_offer_activity.status', () => {
    const event: ActivityEvent = {
      seq: 7,
      at: NOW.toISOString(),
      kind: 'offer_updated',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: OFFER_ID,
      patch: { user_offer_activity: { status: 'RETRY' } },
    };
    const result = resolveOptimisticAgainstEvent(e, event);
    expect(result.kind).toBe('conflict');
    if (result.kind !== 'conflict') return;
    expect(result.details).toEqual([
      {
        field: 'user_offer_activity_status',
        local_value: 'IN_PROGRESS',
        remote_value: 'RETRY',
      },
    ]);
  });

  it('returns match when activity_status_changed.to equals the optimistic target', () => {
    const event: ActivityEvent = {
      seq: 8,
      at: NOW.toISOString(),
      kind: 'activity_status_changed',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: OFFER_ID,
      from: 'RETRY',
      to: 'IN_PROGRESS',
      reason: null,
    };
    expect(resolveOptimisticAgainstEvent(e, event)).toEqual({ kind: 'match' });
  });

  it('returns conflict when activity_status_changed.to differs from the optimistic target', () => {
    const event: ActivityEvent = {
      seq: 9,
      at: NOW.toISOString(),
      kind: 'activity_status_changed',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: OFFER_ID,
      from: 'RETRY',
      to: 'COMPLETED',
      reason: null,
    };
    const result = resolveOptimisticAgainstEvent(e, event);
    expect(result.kind).toBe('conflict');
    if (result.kind !== 'conflict') return;
    expect(result.details[0]).toEqual({
      field: 'user_offer_activity_status',
      local_value: 'IN_PROGRESS',
      remote_value: 'COMPLETED',
    });
  });

  it('returns conflict when offer_deleted lands on an optimistic offer', () => {
    const event: ActivityEvent = {
      seq: 10,
      at: NOW.toISOString(),
      kind: 'offer_deleted',
      actor: { kind: 'ops', id: 'admin' },
      offer_id: OFFER_ID,
    };
    const result = resolveOptimisticAgainstEvent(e, event);
    expect(result.kind).toBe('conflict');
    if (result.kind !== 'conflict') return;
    expect(result.details[0].field).toBe('_deleted');
  });

  it('reports conflicts per overlapping field only', () => {
    const multi = entry({
      user_offer_activity_status: 'IN_PROGRESS',
      title: 'Optimistic title',
    });
    const event: ActivityEvent = {
      seq: 11,
      at: NOW.toISOString(),
      kind: 'offer_updated',
      actor: { kind: 'partner', slug: 'demo' },
      offer_id: OFFER_ID,
      patch: {
        title: 'Someone else title',
        user_offer_activity: { status: 'IN_PROGRESS' },
      },
    };
    const result = resolveOptimisticAgainstEvent(multi, event);
    expect(result.kind).toBe('conflict');
    if (result.kind !== 'conflict') return;
    expect(result.details).toEqual([
      {
        field: 'title',
        local_value: 'Optimistic title',
        remote_value: 'Someone else title',
      },
    ]);
  });

  it('exposes the list of field keys it knows how to diff', () => {
    expect(new Set(OPTIMISTIC_FIELD_KEYS)).toEqual(
      new Set(['user_offer_activity_status', 'title', 'payout', 'offer_status']),
    );
  });
});

describe('applyOptimisticEntriesToResponse', () => {
  function responseWith(offer: ReturnType<typeof buildOffer>): ActivityResponse {
    return { data: { pending: [offer], in_progress: [], completed: [] } };
  }

  it('returns the response unchanged when there are no entries', () => {
    const response = responseWith(buildOffer(snapshot(), NOW));
    const next = applyOptimisticEntriesToResponse(response, []);
    expect(next).toBe(response);
  });

  it('merges each matching entry into its offer', () => {
    const offer = buildOffer(snapshot(), NOW);
    const response = responseWith(offer);
    const next = applyOptimisticEntriesToResponse(response, [
      entry({ user_offer_activity_status: 'IN_PROGRESS' }),
    ]);
    expect(next.data.pending[0].user_offer_activity.status).toBe('IN_PROGRESS');
  });

  it('leaves offers without matching entries untouched (reference stable)', () => {
    const offer = buildOffer(snapshot({ id: 'other' }), NOW);
    const response = responseWith(offer);
    const next = applyOptimisticEntriesToResponse(response, [
      entry({ user_offer_activity_status: 'IN_PROGRESS' }),
    ]);
    expect(next).toBe(response);
  });
});
