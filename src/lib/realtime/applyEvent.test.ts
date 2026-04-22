import { describe, expect, it } from 'vitest';
import { applyEvent, type ActivityResponse } from './applyEvent';
import type { ActivityEvent, OfferSnapshot } from '@/server/events/types';
import { buildOffer } from '@/server/events/buildOffer';

const NOW = new Date('2026-04-01T00:00:00.000Z');

function snapshotFixture(id: string, overrides: Partial<OfferSnapshot> = {}): OfferSnapshot {
  return {
    id,
    scenario_key: 'tracking',
    _bucket: 'pending',
    _createdAtMinutesAgo: 5,
    _startedAtMinutesAgo: null,
    _lastCompletedAtMinutesAgo: null,
    _eventCompletedAtMinutesAgo: [],
    title: `Offer ${id}`,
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
    user_offer_activity: { status: null },
    offer_progress_state: null,
    ...overrides,
  };
}

function emptyResponse(): ActivityResponse {
  return { data: { pending: [], in_progress: [], completed: [] } };
}

function responseWith(offers: OfferSnapshot[], now: Date = NOW): ActivityResponse {
  const data = emptyResponse().data;
  for (const snapshot of offers) {
    data[snapshot._bucket].push(buildOffer(snapshot, now));
  }
  return { data };
}

function createdEvent(
  snapshot: OfferSnapshot,
  seq = 1,
  at = '2026-04-01T00:00:00.000Z',
): ActivityEvent {
  return {
    seq,
    at,
    kind: 'offer_created',
    actor: { kind: 'system' },
    offer_id: snapshot.id,
    payload: snapshot,
  };
}

describe('applyEvent', () => {
  describe('offer_created', () => {
    it('adds a new offer to the correct bucket', () => {
      const snapshot = snapshotFixture('a', { _bucket: 'pending' });
      const next = applyEvent(emptyResponse(), createdEvent(snapshot), { now: NOW });
      expect(next?.data.pending).toHaveLength(1);
      expect(next?.data.pending[0].id).toBe('a');
      expect(next?.data.in_progress).toHaveLength(0);
      expect(next?.data.completed).toHaveLength(0);
    });

    it('places the offer in the bucket declared by the snapshot', () => {
      const snapshot = snapshotFixture('b', { _bucket: 'in_progress' });
      const next = applyEvent(emptyResponse(), createdEvent(snapshot), { now: NOW });
      expect(next?.data.in_progress.map((o) => o.id)).toEqual(['b']);
    });

    it('skips duplicate ids', () => {
      const snapshot = snapshotFixture('c');
      const base = responseWith([snapshot]);
      const next = applyEvent(base, createdEvent(snapshot, 2), { now: NOW });
      expect(next?.data.pending).toHaveLength(1);
    });

    it('filters out offers from disallowed scenarios', () => {
      const snapshot = snapshotFixture('d', { scenario_key: 'rewarded' });
      const next = applyEvent(emptyResponse(), createdEvent(snapshot), {
        now: NOW,
        allowedScenarios: ['tracking'],
      });
      expect(next?.data.pending).toHaveLength(0);
    });

    it('allows any scenario when allowedScenarios is null', () => {
      const snapshot = snapshotFixture('e', { scenario_key: 'rewarded' });
      const next = applyEvent(emptyResponse(), createdEvent(snapshot), {
        now: NOW,
        allowedScenarios: null,
      });
      expect(next?.data.pending).toHaveLength(1);
    });
  });

  describe('offer_deleted', () => {
    it('removes the offer wherever it lives', () => {
      const snapshot = snapshotFixture('a', { _bucket: 'in_progress' });
      const base = responseWith([snapshot]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'offer_deleted',
          actor: { kind: 'user', id: 'demo' },
          offer_id: 'a',
        },
        { now: NOW },
      );
      expect(next?.data.in_progress).toHaveLength(0);
    });

    it('is a no-op when the offer is unknown', () => {
      const base = responseWith([snapshotFixture('only')]);
      const next = applyEvent(
        base,
        {
          seq: 10,
          at: NOW.toISOString(),
          kind: 'offer_deleted',
          actor: { kind: 'system' },
          offer_id: 'ghost',
        },
        { now: NOW },
      );
      expect(next).toBe(base);
    });
  });

  describe('offer_updated', () => {
    it('merges scalar fields into the existing offer', () => {
      const base = responseWith([snapshotFixture('a', { title: 'Before', payout: '1.00' })]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'offer_updated',
          actor: { kind: 'system' },
          offer_id: 'a',
          patch: { title: 'After', payout: '9.99' },
        },
        { now: NOW },
      );
      const offer = next?.data.pending.find((o) => o.id === 'a');
      expect(offer?.title).toBe('After');
      expect(offer?.payout).toBe('9.99');
    });

    it('moves the offer to a new bucket when _bucket changes', () => {
      const base = responseWith([snapshotFixture('a', { _bucket: 'pending' })]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'offer_updated',
          actor: { kind: 'system' },
          offer_id: 'a',
          patch: { _bucket: 'completed' },
        },
        { now: NOW },
      );
      expect(next?.data.pending).toHaveLength(0);
      expect(next?.data.completed).toHaveLength(1);
    });

    it('updates user_offer_activity.status when patched', () => {
      const base = responseWith([
        snapshotFixture('a', { user_offer_activity: { status: null } }),
      ]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'offer_updated',
          actor: { kind: 'system' },
          offer_id: 'a',
          patch: { user_offer_activity: { status: 'IN_PROGRESS' } },
        },
        { now: NOW },
      );
      expect(next?.data.pending[0].user_offer_activity.status).toBe('IN_PROGRESS');
    });

    it('is a no-op when the offer is unknown', () => {
      const base = responseWith([snapshotFixture('a')]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'offer_updated',
          actor: { kind: 'system' },
          offer_id: 'ghost',
          patch: { title: 'nope' },
        },
        { now: NOW },
      );
      expect(next).toBe(base);
    });
  });

  describe('activity_status_changed', () => {
    it('updates user_offer_activity.status without disturbing other fields', () => {
      const base = responseWith([
        snapshotFixture('a', { title: 'Keep', user_offer_activity: { status: 'RETRY' } }),
      ]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'activity_status_changed',
          actor: { kind: 'partner', slug: 'demo' },
          offer_id: 'a',
          from: 'RETRY',
          to: 'IN_PROGRESS',
          reason: null,
        },
        { now: NOW },
      );
      const offer = next?.data.pending.find((o) => o.id === 'a');
      expect(offer?.title).toBe('Keep');
      expect(offer?.user_offer_activity.status).toBe('IN_PROGRESS');
    });
  });

  describe('partner_webhook_received', () => {
    it('leaves the response unchanged', () => {
      const base = responseWith([snapshotFixture('a')]);
      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'partner_webhook_received',
          actor: { kind: 'partner', slug: 'demo' },
          offer_id: 'a',
          event_name: 'attribution_verified',
          idempotency_key: 'k1',
        },
        { now: NOW },
      );
      expect(next).toBe(base);
    });
  });

  describe('event_milestone_completed', () => {
    it('marks the matching event as completed', () => {
      const snapshot = snapshotFixture('a', {
        events: [
          {
            id: 'e1',
            name: 'Sign up',
            payout: '1.00',
            is_completed: false,
            days_remaining: 7,
            is_expired: false,
            display_order: 1,
            is_side_quest: false,
          },
          {
            id: 'e2',
            name: 'First purchase',
            payout: '2.00',
            is_completed: false,
            days_remaining: 14,
            is_expired: false,
            display_order: 2,
            is_side_quest: false,
          },
        ],
      });
      const base = responseWith([snapshot]);

      const next = applyEvent(
        base,
        {
          seq: 2,
          at: NOW.toISOString(),
          kind: 'event_milestone_completed',
          actor: { kind: 'partner', slug: 'demo' },
          offer_id: 'a',
          event_id: 'e2',
          payout: '2.00',
        },
        { now: NOW },
      );
      const offer = next?.data.pending.find((o) => o.id === 'a');
      expect(offer?.events.find((e) => e.id === 'e1')?.is_completed).toBe(false);
      expect(offer?.events.find((e) => e.id === 'e2')?.is_completed).toBe(true);
      expect(offer?.events.find((e) => e.id === 'e2')?.completed_at).not.toBeNull();
    });
  });

  describe('response passthrough', () => {
    it('returns undefined when given undefined', () => {
      const next = applyEvent(undefined, {
        seq: 1,
        at: NOW.toISOString(),
        kind: 'offer_deleted',
        actor: { kind: 'system' },
        offer_id: 'a',
      });
      expect(next).toBeUndefined();
    });
  });
});
