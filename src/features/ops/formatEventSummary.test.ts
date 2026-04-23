import { describe, expect, it } from 'vitest';
import type { ActivityEvent } from '@/server/events/types';
import { formatActor, formatEventSummary } from './formatEventSummary';

describe('formatActor', () => {
  it('formats each actor kind distinctly', () => {
    expect(formatActor({ kind: 'user', id: 'u1' })).toBe('user:u1');
    expect(formatActor({ kind: 'partner', slug: 'gokart' })).toBe('partner:gokart');
    expect(formatActor({ kind: 'ops', id: 'ops-42' })).toBe('ops:ops-42');
    expect(formatActor({ kind: 'system' })).toBe('system');
  });
});

describe('formatEventSummary', () => {
  it('summarizes an offer_created event with the title', () => {
    const event = {
      seq: 1,
      kind: 'offer_created',
      at: '2026-04-22T00:00:00Z',
      actor: { kind: 'system' },
      offer_id: 'o-1',
      payload: { title: 'Sample Offer' },
    } as unknown as ActivityEvent;
    expect(formatEventSummary(event)).toBe('created "Sample Offer"');
  });

  it('summarizes a partner webhook with its event name', () => {
    const event: ActivityEvent = {
      seq: 2,
      kind: 'partner_webhook_received',
      at: '2026-04-22T00:00:00Z',
      actor: { kind: 'partner', slug: 'gokart' },
      offer_id: 'o-1',
      event_name: 'attribution_verified',
      idempotency_key: 'evt_abc',
    };
    expect(formatEventSummary(event)).toBe('webhook "attribution_verified"');
  });

  it('summarizes a status change with both sides', () => {
    const event: ActivityEvent = {
      seq: 3,
      kind: 'activity_status_changed',
      at: '2026-04-22T00:00:00Z',
      actor: { kind: 'system' },
      offer_id: 'o-1',
      from: 'RETRY',
      to: 'IN_PROGRESS',
      reason: null,
    };
    expect(formatEventSummary(event)).toBe('status RETRY -> IN_PROGRESS');
  });

  it('summarizes a milestone with payout when present', () => {
    const event: ActivityEvent = {
      seq: 4,
      kind: 'event_milestone_completed',
      at: '2026-04-22T00:00:00Z',
      actor: { kind: 'partner', slug: 'gokart' },
      offer_id: 'o-1',
      event_id: 'ev-1',
      payout: '$5.00',
    };
    expect(formatEventSummary(event)).toBe('milestone completed ($5.00)');
  });
});
