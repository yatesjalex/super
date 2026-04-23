import { TRPCError } from '@trpc/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Context } from '../context';
import { __resetIdempotencyStore } from '../webhooks/idempotency';
import { appRouter } from './_app';
import { __resetActivityStore } from './deals';

function caller(scenario: Context['scenario'] = 'mixed') {
  return appRouter.createCaller({ scenario }).deals;
}

beforeEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

afterEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

describe('deals.createActivityOfferPlacement', () => {
  it('creates an entry visible in the chosen scenario', async () => {
    const result = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'New Demo Offer',
      partner_slug: 'demo',
      payout: '12.34',
    });

    expect(result.data.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.data.title).toBe('New Demo Offer');
    expect(result.data.partner_slug).toBe('demo');
    expect(result.data.payout).toBe('12.34');

    const list = await caller('tracking').getActivityOfferPlacements({ device_platform: 'web' });
    const ids = list.data.pending.map((entry) => entry.id);
    expect(ids).toContain(result.data.id);
  });

  it('puts the new entry in the requested bucket', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'in_progress',
      bucket: 'in_progress',
      title: 'Mid-progress Offer',
      partner_slug: 'demo',
      payout: '5.00',
    });

    const list = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    expect(list.data.in_progress.some((entry) => entry.id === created.data.id)).toBe(true);
    expect(list.data.pending.some((entry) => entry.id === created.data.id)).toBe(false);
    expect(list.data.completed.some((entry) => entry.id === created.data.id)).toBe(false);
  });

  it('rejects empty title', async () => {
    await expect(
      caller().createActivityOfferPlacement({
        device_platform: 'web',
        scenario: 'tracking',
        bucket: 'pending',
        title: '',
        partner_slug: 'demo',
        payout: '5.00',
      }),
    ).rejects.toThrow();
  });

  it('applies sensible defaults for optional fields', async () => {
    const result = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Defaults Offer',
      partner_slug: 'demo',
      payout: '1.00',
    });

    expect(result.data.icon_url).toBe('');
    expect(result.data.description).toBe('');
    expect(result.data.offer_status).toBe('new');
    expect(result.data.supported_platforms).toEqual([]);
    expect(result.data.categories).toEqual([]);
    expect(result.data.events).toEqual([]);
    expect(result.data.user_offer_activity.status).toBeNull();
    expect(result.data.user_offer_activity.created_at).not.toBeNull();
  });
});

describe('deals.updateActivityOfferPlacement', () => {
  it('updates fields on an existing entry from the seed fixture', async () => {
    const before = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    const target =
      before.data.pending[0] ?? before.data.in_progress[0] ?? before.data.completed[0];
    expect(target).toBeDefined();

    const result = await caller().updateActivityOfferPlacement({
      device_platform: 'web',
      id: target.id,
      patch: { title: 'Renamed Offer', payout: '99.99' },
    });

    expect(result.data.id).toBe(target.id);
    expect(result.data.title).toBe('Renamed Offer');
    expect(result.data.payout).toBe('99.99');
  });

  it('moves an entry between buckets when bucket is patched', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Bucket Mover',
      partner_slug: 'demo',
      payout: '1.00',
    });

    await caller().updateActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
      patch: { bucket: 'completed' },
    });

    const list = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    expect(list.data.completed.some((entry) => entry.id === created.data.id)).toBe(true);
    expect(list.data.pending.some((entry) => entry.id === created.data.id)).toBe(false);
  });

  it('throws NOT_FOUND when the id does not exist', async () => {
    await expect(
      caller().updateActivityOfferPlacement({
        device_platform: 'web',
        id: 'does-not-exist',
        patch: { title: 'nope' },
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Pick<TRPCError, 'code'>);
  });

  it('leaves other fields untouched when patch is partial', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Original',
      partner_slug: 'demo',
      payout: '5.00',
      offer_status: 'new',
    });

    const updated = await caller().updateActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
      patch: { title: 'Updated' },
    });

    expect(updated.data.title).toBe('Updated');
    expect(updated.data.partner_slug).toBe('demo');
    expect(updated.data.payout).toBe('5.00');
    expect(updated.data.offer_status).toBe('new');
  });
});

describe('deals.deleteActivityOfferPlacement', () => {
  it('removes an entry from the store', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'To Delete',
      partner_slug: 'demo',
      payout: '1.00',
    });

    const result = await caller().deleteActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
    });

    expect(result.data).toEqual({ id: created.data.id, deleted: true });

    const list = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    const allIds = [
      ...list.data.pending,
      ...list.data.in_progress,
      ...list.data.completed,
    ].map((entry) => entry.id);
    expect(allIds).not.toContain(created.data.id);
  });

  it('throws NOT_FOUND when the id does not exist', async () => {
    await expect(
      caller().deleteActivityOfferPlacement({
        device_platform: 'web',
        id: 'does-not-exist',
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Pick<TRPCError, 'code'>);
  });

  it('is idempotent in effect — second delete on the same id throws NOT_FOUND', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Twice Delete',
      partner_slug: 'demo',
      payout: '1.00',
    });

    await caller().deleteActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
    });

    await expect(
      caller().deleteActivityOfferPlacement({
        device_platform: 'web',
        id: created.data.id,
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Pick<TRPCError, 'code'>);
  });
});

describe('store reset between tests', () => {
  it('does not leak state from previous tests', async () => {
    const list = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    const allIds = [
      ...list.data.pending,
      ...list.data.in_progress,
      ...list.data.completed,
    ].map((entry) => entry.id);
    expect(allIds.every((id) => !id.startsWith('temp-'))).toBe(true);
  });
});

describe('deals.getActivityEvents', () => {
  it('returns one offer_created event per seeded fixture entry', async () => {
    const list = await caller('mixed').getActivityOfferPlacements({ device_platform: 'web' });
    const fixtureIds = [
      ...list.data.pending,
      ...list.data.in_progress,
      ...list.data.completed,
    ].map((entry) => entry.id);

    const result = await caller().getActivityEvents({ since_seq: 0 });
    const createdEvents = result.events.filter((event) => event.kind === 'offer_created');
    const createdIds = createdEvents.map((event) => event.offer_id);

    expect(createdIds.sort()).toEqual([...fixtureIds].sort());
    expect(result.latest_seq).toBe(result.events.length);
  });

  it('returns only events with seq > since_seq', async () => {
    const initial = await caller().getActivityEvents({ since_seq: 0 });
    const baseline = initial.latest_seq;

    await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'New Event Trigger',
      partner_slug: 'demo',
      payout: '5.00',
    });

    const delta = await caller().getActivityEvents({ since_seq: baseline });
    expect(delta.events).toHaveLength(1);
    expect(delta.events[0].kind).toBe('offer_created');
    expect(delta.latest_seq).toBe(baseline + 1);
  });

  it('appends offer_created when createActivityOfferPlacement is called', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Event Sourced',
      partner_slug: 'demo',
      payout: '1.00',
    });

    const result = await caller().getActivityEvents({ since_seq: 0 });
    const event = result.events.find(
      (e) => e.kind === 'offer_created' && e.offer_id === created.data.id,
    );
    expect(event).toBeDefined();
  });

  it('appends offer_updated when updateActivityOfferPlacement is called', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'Before',
      partner_slug: 'demo',
      payout: '1.00',
    });
    const beforeUpdate = await caller().getActivityEvents({ since_seq: 0 });

    await caller().updateActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
      patch: { title: 'After' },
    });

    const afterUpdate = await caller().getActivityEvents({ since_seq: beforeUpdate.latest_seq });
    expect(afterUpdate.events).toHaveLength(1);
    expect(afterUpdate.events[0].kind).toBe('offer_updated');
    expect(afterUpdate.events[0].offer_id).toBe(created.data.id);
  });

  it('appends offer_deleted when deleteActivityOfferPlacement is called', async () => {
    const created = await caller().createActivityOfferPlacement({
      device_platform: 'web',
      scenario: 'tracking',
      bucket: 'pending',
      title: 'To Delete',
      partner_slug: 'demo',
      payout: '1.00',
    });
    const beforeDelete = await caller().getActivityEvents({ since_seq: 0 });

    await caller().deleteActivityOfferPlacement({
      device_platform: 'web',
      id: created.data.id,
    });

    const afterDelete = await caller().getActivityEvents({ since_seq: beforeDelete.latest_seq });
    expect(afterDelete.events).toHaveLength(1);
    expect(afterDelete.events[0].kind).toBe('offer_deleted');
    expect(afterDelete.events[0].offer_id).toBe(created.data.id);
  });

  it('does not append an event for failed mutations', async () => {
    const before = await caller().getActivityEvents({ since_seq: 0 });

    await expect(
      caller().deleteActivityOfferPlacement({
        device_platform: 'web',
        id: 'does-not-exist',
      }),
    ).rejects.toThrow();

    const after = await caller().getActivityEvents({ since_seq: before.latest_seq });
    expect(after.events).toEqual([]);
  });
});

describe('deals.simulatePartnerWebhook', () => {
  const NEEDS_ATTENTION_OFFER = 'a7b3c1d4-2e5f-4a68-9d70-5c2e8f1b4a09';

  it('flips a RETRY offer to IN_PROGRESS on attribution_verified', async () => {
    const before = await caller('mixed').getActivityOfferPlacements({
      device_platform: 'web',
    });
    const retryCard = before.data.pending.find((o) => o.id === NEEDS_ATTENTION_OFFER);
    expect(retryCard?.user_offer_activity.status).toBe('RETRY');

    const result = await caller().simulatePartnerWebhook({
      partner_slug: 'adjoe',
      event_name: 'attribution_verified',
      offer_id: NEEDS_ATTENTION_OFFER,
      idempotency_key: 'wh_1',
    });
    expect(result.data.duplicate).toBe(false);
    expect(result.data.event_seq).toBeGreaterThan(0);

    const after = await caller('mixed').getActivityOfferPlacements({
      device_platform: 'web',
    });
    const movedCard = after.data.in_progress.find((o) => o.id === NEEDS_ATTENTION_OFFER);
    expect(movedCard?.user_offer_activity.status).toBe('IN_PROGRESS');
  });

  it('is idempotent — duplicate key returns duplicate=true with same seq', async () => {
    const first = await caller().simulatePartnerWebhook({
      partner_slug: 'adjoe',
      event_name: 'attribution_verified',
      offer_id: NEEDS_ATTENTION_OFFER,
      idempotency_key: 'wh_dup',
    });
    const second = await caller().simulatePartnerWebhook({
      partner_slug: 'adjoe',
      event_name: 'attribution_verified',
      offer_id: NEEDS_ATTENTION_OFFER,
      idempotency_key: 'wh_dup',
    });
    expect(second.data.duplicate).toBe(true);
    expect(second.data.event_seq).toBe(first.data.event_seq);
  });

  it('throws NOT_FOUND for an unknown offer_id', async () => {
    await expect(
      caller().simulatePartnerWebhook({
        partner_slug: 'adjoe',
        event_name: 'attribution_verified',
        offer_id: 'does-not-exist',
        idempotency_key: 'wh_nf',
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Pick<TRPCError, 'code'>);
  });

  it('throws BAD_REQUEST when milestone_completed lacks event_id', async () => {
    await expect(
      caller().simulatePartnerWebhook({
        partner_slug: 'gokart',
        event_name: 'milestone_completed',
        offer_id: 'c4e9f2a1-8b5d-4f7a-9c2e-1d3b6a8e0f42',
        idempotency_key: 'wh_mc_bad',
      }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    } satisfies Pick<TRPCError, 'code'>);
  });
});
