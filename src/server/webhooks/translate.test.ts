import { describe, expect, it } from 'vitest';
import type { OfferSnapshot } from '../events/types';
import {
  PARTNER_EVENT_NAMES,
  TranslationError,
  translatePartnerWebhook,
} from './translate';

function makeSnapshot(overrides: Partial<OfferSnapshot> = {}): OfferSnapshot {
  return {
    id: 'offer-abc',
    scenario_key: 'needs_attention',
    _bucket: 'pending',
    _createdAtMinutesAgo: 185,
    _startedAtMinutesAgo: 185,
    _lastCompletedAtMinutesAgo: null,
    _eventCompletedAtMinutesAgo: [],
    title: 'Uber Eats',
    icon_url: '',
    images: { default: null, medium: null, large: null },
    assets: { images: {}, video_url: null, screenshots: [] },
    description: '',
    secondary_description: '',
    additional_information: '',
    detailed_highlights: null,
    supported_platforms: [],
    offer_status: 'pending',
    payout: '18.00',
    requirements: '',
    redirect_url: '',
    categories: [],
    events: [
      {
        id: 'evt-1',
        name: 'Place first order',
        payout: '5.00',
        is_completed: false,
        days_remaining: 7,
        is_expired: false,
        display_order: 0,
        is_side_quest: false,
      },
      {
        id: 'evt-2',
        name: 'Place third order',
        payout: '13.00',
        is_completed: false,
        days_remaining: 14,
        is_expired: false,
        display_order: 1,
        is_side_quest: false,
      },
    ],
    support_url: null,
    partner_slug: 'adjoe',
    metric_value: null,
    payout_boost_factor: null,
    featured_copy: null,
    user_offer_activity: { status: 'RETRY' },
    offer_progress_state: null,
    ...overrides,
  };
}

describe('translatePartnerWebhook', () => {
  it('exports all four canonical event names', () => {
    expect(PARTNER_EVENT_NAMES).toEqual([
      'attribution_verified',
      'milestone_completed',
      'attribution_failed',
      'reward_paid',
    ]);
  });

  it('always emits a partner_webhook_received audit event with partner actor', () => {
    const { audit } = translatePartnerWebhook(
      {
        partner_slug: 'adjoe',
        event_name: 'attribution_verified',
        offer_id: 'offer-abc',
        idempotency_key: 'evt_ab12',
      },
      { snapshot: makeSnapshot() },
    );
    expect(audit.kind).toBe('partner_webhook_received');
    expect(audit.actor).toEqual({ kind: 'partner', slug: 'adjoe' });
    if (audit.kind === 'partner_webhook_received') {
      expect(audit.event_name).toBe('attribution_verified');
      expect(audit.idempotency_key).toBe('evt_ab12');
    }
  });

  describe('attribution_verified', () => {
    it('emits offer_updated patching status to IN_PROGRESS and moving to in_progress bucket', () => {
      const snapshot = makeSnapshot({ _bucket: 'pending' });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_verified',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      expect(update).toBeDefined();
      if (update?.kind === 'offer_updated') {
        expect(update.patch.user_offer_activity).toEqual({ status: 'IN_PROGRESS' });
        expect(update.patch._bucket).toBe('in_progress');
      }
    });

    it('emits activity_status_changed with from=current status and to=IN_PROGRESS', () => {
      const snapshot = makeSnapshot({
        user_offer_activity: { status: 'RETRY' },
      });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_verified',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const change = effects.find((e) => e.kind === 'activity_status_changed');
      expect(change).toBeDefined();
      if (change?.kind === 'activity_status_changed') {
        expect(change.from).toBe('RETRY');
        expect(change.to).toBe('IN_PROGRESS');
        expect(change.reason).toBe('attribution_verified');
      }
    });

    it('does not re-patch _bucket when already in_progress', () => {
      const snapshot = makeSnapshot({ _bucket: 'in_progress' });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_verified',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      if (update?.kind === 'offer_updated') {
        expect(update.patch._bucket).toBeUndefined();
      }
    });
  });

  describe('attribution_failed', () => {
    it('emits offer_updated + activity_status_changed to RETRY', () => {
      const snapshot = makeSnapshot({
        user_offer_activity: { status: 'IN_PROGRESS' },
      });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_failed',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      const change = effects.find((e) => e.kind === 'activity_status_changed');
      if (update?.kind === 'offer_updated') {
        expect(update.patch.user_offer_activity).toEqual({ status: 'RETRY' });
      }
      if (change?.kind === 'activity_status_changed') {
        expect(change.to).toBe('RETRY');
        expect(change.reason).toBe('attribution_failed');
      }
    });

    it('moves the offer back to the pending bucket when firing from in_progress', () => {
      const snapshot = makeSnapshot({
        _bucket: 'in_progress',
        user_offer_activity: { status: 'IN_PROGRESS' },
      });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_failed',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      if (update?.kind === 'offer_updated') {
        expect(update.patch._bucket).toBe('pending');
      }
    });

    it('does not re-patch _bucket when already pending', () => {
      const snapshot = makeSnapshot({ _bucket: 'pending' });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_failed',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      if (update?.kind === 'offer_updated') {
        expect(update.patch._bucket).toBeUndefined();
      }
    });
  });

  describe('reward_paid', () => {
    it('emits offer_updated moving to completed bucket with status COMPLETED', () => {
      const snapshot = makeSnapshot({ _bucket: 'in_progress' });
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'adjoe',
          event_name: 'reward_paid',
          offer_id: 'offer-abc',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      if (update?.kind === 'offer_updated') {
        expect(update.patch._bucket).toBe('completed');
        expect(update.patch.user_offer_activity).toEqual({ status: 'COMPLETED' });
      }
    });
  });

  describe('milestone_completed', () => {
    it('throws MISSING_EVENT_ID when event_id is absent', () => {
      expect(() =>
        translatePartnerWebhook(
          {
            partner_slug: 'gokart',
            event_name: 'milestone_completed',
            offer_id: 'offer-abc',
            idempotency_key: 'k1',
          },
          { snapshot: makeSnapshot() },
        ),
      ).toThrow(TranslationError);
    });

    it('throws UNKNOWN_EVENT_ID when event_id does not match any snapshot event', () => {
      try {
        translatePartnerWebhook(
          {
            partner_slug: 'gokart',
            event_name: 'milestone_completed',
            offer_id: 'offer-abc',
            event_id: 'ghost',
            idempotency_key: 'k1',
          },
          { snapshot: makeSnapshot() },
        );
        expect.fail('expected to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(TranslationError);
        expect((err as TranslationError).code).toBe('UNKNOWN_EVENT_ID');
      }
    });

    it('emits offer_updated with events[] patched and event_milestone_completed', () => {
      const snapshot = makeSnapshot();
      const { effects } = translatePartnerWebhook(
        {
          partner_slug: 'gokart',
          event_name: 'milestone_completed',
          offer_id: 'offer-abc',
          event_id: 'evt-1',
          idempotency_key: 'k1',
        },
        { snapshot },
      );
      const update = effects.find((e) => e.kind === 'offer_updated');
      const milestone = effects.find((e) => e.kind === 'event_milestone_completed');
      if (update?.kind === 'offer_updated') {
        expect(update.patch.events).toBeDefined();
        const patchedEvents = update.patch.events!;
        expect(patchedEvents.find((e) => e.id === 'evt-1')?.is_completed).toBe(true);
        expect(patchedEvents.find((e) => e.id === 'evt-2')?.is_completed).toBe(false);
      }
      if (milestone?.kind === 'event_milestone_completed') {
        expect(milestone.event_id).toBe('evt-1');
        expect(milestone.payout).toBe('5.00');
      }
    });
  });
});
