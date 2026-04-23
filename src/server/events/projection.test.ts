import { describe, expect, it } from 'vitest';
import { projectOfferFromEvents } from './projection';
import type { ActivityEvent, OfferSnapshot } from './types';

const baseSnapshot: OfferSnapshot = {
  id: 'offer-1',
  scenario_key: 'tracking',
  _bucket: 'pending',
  _createdAtMinutesAgo: 5,
  _startedAtMinutesAgo: 5,
  _lastCompletedAtMinutesAgo: null,
  _eventCompletedAtMinutesAgo: [],
  title: 'Original Title',
  icon_url: '',
  images: { default: null, medium: null, large: null },
  assets: { images: {}, video_url: null, screenshots: [] },
  description: '',
  secondary_description: '',
  additional_information: '',
  detailed_highlights: null,
  supported_platforms: [],
  offer_status: 'new',
  payout: '5.00',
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
};

const createdEvent: ActivityEvent = {
  seq: 1,
  kind: 'offer_created',
  at: '2026-04-22T12:00:00.000Z',
  actor: { kind: 'system' },
  offer_id: 'offer-1',
  payload: baseSnapshot,
};

describe('projectOfferFromEvents', () => {
  it('returns null for an empty event stream', () => {
    expect(projectOfferFromEvents([])).toBeNull();
  });

  it('returns the payload snapshot for a single offer_created event', () => {
    expect(projectOfferFromEvents([createdEvent])).toEqual(baseSnapshot);
  });

  it('applies an offer_updated patch over the created payload', () => {
    const updated: ActivityEvent = {
      seq: 2,
      kind: 'offer_updated',
      at: '2026-04-22T12:05:00.000Z',
      actor: { kind: 'user', id: 'demo-user' },
      offer_id: 'offer-1',
      patch: { title: 'Renamed', payout: '99.99' },
    };
    const snapshot = projectOfferFromEvents([createdEvent, updated]);
    expect(snapshot?.title).toBe('Renamed');
    expect(snapshot?.payout).toBe('99.99');
    expect(snapshot?.partner_slug).toBe('demo');
  });

  it('applies multiple updates in order', () => {
    const first: ActivityEvent = {
      seq: 2,
      kind: 'offer_updated',
      at: '2026-04-22T12:05:00.000Z',
      actor: { kind: 'system' },
      offer_id: 'offer-1',
      patch: { title: 'First Edit' },
    };
    const second: ActivityEvent = {
      seq: 3,
      kind: 'offer_updated',
      at: '2026-04-22T12:06:00.000Z',
      actor: { kind: 'system' },
      offer_id: 'offer-1',
      patch: { title: 'Second Edit', _bucket: 'completed' },
    };
    const snapshot = projectOfferFromEvents([createdEvent, first, second]);
    expect(snapshot?.title).toBe('Second Edit');
    expect(snapshot?._bucket).toBe('completed');
  });

  it('returns null after offer_deleted', () => {
    const deleted: ActivityEvent = {
      seq: 2,
      kind: 'offer_deleted',
      at: '2026-04-22T12:10:00.000Z',
      actor: { kind: 'user', id: 'demo-user' },
      offer_id: 'offer-1',
    };
    expect(projectOfferFromEvents([createdEvent, deleted])).toBeNull();
  });

  it('returns null when only a deletion is seen (no prior created)', () => {
    const deleted: ActivityEvent = {
      seq: 1,
      kind: 'offer_deleted',
      at: '2026-04-22T12:10:00.000Z',
      actor: { kind: 'user', id: 'demo-user' },
      offer_id: 'offer-1',
    };
    expect(projectOfferFromEvents([deleted])).toBeNull();
  });

  it('ignores updates applied before a create (defensive)', () => {
    const orphanUpdate: ActivityEvent = {
      seq: 0,
      kind: 'offer_updated',
      at: '2026-04-22T11:59:00.000Z',
      actor: { kind: 'system' },
      offer_id: 'offer-1',
      patch: { title: 'Ghost' },
    };
    const snapshot = projectOfferFromEvents([orphanUpdate, createdEvent]);
    expect(snapshot).toEqual(baseSnapshot);
  });

  it('re-creates after deletion when a new offer_created event arrives', () => {
    const deleted: ActivityEvent = {
      seq: 2,
      kind: 'offer_deleted',
      at: '2026-04-22T12:10:00.000Z',
      actor: { kind: 'user', id: 'demo-user' },
      offer_id: 'offer-1',
    };
    const recreated: ActivityEvent = {
      seq: 3,
      kind: 'offer_created',
      at: '2026-04-22T12:11:00.000Z',
      actor: { kind: 'user', id: 'demo-user' },
      offer_id: 'offer-1',
      payload: { ...baseSnapshot, title: 'Reborn' },
    };
    const snapshot = projectOfferFromEvents([createdEvent, deleted, recreated]);
    expect(snapshot?.title).toBe('Reborn');
  });

  it('applies activity_status_changed to user_offer_activity.status', () => {
    const statusChange: ActivityEvent = {
      seq: 2,
      kind: 'activity_status_changed',
      at: '2026-04-22T12:07:00.000Z',
      actor: { kind: 'partner', slug: 'gokart' },
      offer_id: 'offer-1',
      from: null,
      to: 'IN_PROGRESS',
      reason: 'attribution_verified',
    };
    const snapshot = projectOfferFromEvents([createdEvent, statusChange]);
    expect(snapshot?.user_offer_activity.status).toBe('IN_PROGRESS');
  });

  it('is pure — does not mutate the input payload', () => {
    const snapshot = projectOfferFromEvents([createdEvent]);
    snapshot!.title = 'Mutated';
    expect(createdEvent.payload.title).toBe('Original Title');
  });

  it('ignores investigation_completed events (audit-only)', () => {
    const investigation: ActivityEvent = {
      seq: 2,
      kind: 'investigation_completed',
      at: '2026-04-22T12:15:00.000Z',
      actor: { kind: 'system' },
      offer_id: 'offer-1',
      at_seq: 1,
      summary: 'The offer is stuck because of `ios_attribution_lag_24h`.',
      recommendation: {
        label: 'Re-check attribution',
        action: 'recheck_attribution',
        partner_event: 'attribution_verified',
      },
      tool_calls: [],
    };
    const snapshot = projectOfferFromEvents([createdEvent, investigation]);
    expect(snapshot).toEqual(baseSnapshot);
  });
});
