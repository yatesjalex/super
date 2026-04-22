import { describe, expect, it } from 'vitest';
import { deriveActivityStatus } from './deriveActivityStatus';

const NOW = new Date('2026-04-21T12:00:00.000Z');
const MINUTES = (n: number) => new Date(NOW.getTime() - n * 60_000).toISOString();

describe('deriveActivityStatus', () => {
  it('maps the completed bucket to rewarded', () => {
    expect(
      deriveActivityStatus({
        bucket: 'completed',
        userOfferActivity: { status: 'REWARDED', created_at: MINUTES(43_200) },
        now: NOW,
      }),
    ).toBe('rewarded');
  });

  it('maps the in_progress bucket to in_progress', () => {
    expect(
      deriveActivityStatus({
        bucket: 'in_progress',
        userOfferActivity: { status: 'IN_PROGRESS', created_at: MINUTES(2_920) },
        now: NOW,
      }),
    ).toBe('in_progress');
  });

  it('routes pending + RETRY to needs_attention regardless of recency', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'RETRY', created_at: MINUTES(2) },
        now: NOW,
      }),
    ).toBe('needs_attention');
  });

  it('routes pending + created_at > 1h ago to needs_attention', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'INITIATED', created_at: MINUTES(61) },
        now: NOW,
      }),
    ).toBe('needs_attention');
  });

  it('routes pending within the 1h verification window to tracking', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'INITIATED', created_at: MINUTES(5) },
        now: NOW,
      }),
    ).toBe('tracking');
  });

  it('treats exactly 1h old as still tracking (> is strict)', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'INITIATED', created_at: MINUTES(60) },
        now: NOW,
      }),
    ).toBe('tracking');
  });

  it('falls back to tracking when status and created_at are both null', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: null, created_at: null },
        now: NOW,
      }),
    ).toBe('tracking');
  });

  it('passes through unknown enum values without throwing (fresh → tracking)', () => {
    expect(() =>
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'SOME_FUTURE_ENUM', created_at: MINUTES(10) },
        now: NOW,
      }),
    ).not.toThrow();
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'SOME_FUTURE_ENUM', created_at: MINUTES(10) },
        now: NOW,
      }),
    ).toBe('tracking');
  });

  it('passes through unknown enum values without throwing (old → needs_attention)', () => {
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'SOME_FUTURE_ENUM', created_at: MINUTES(180) },
        now: NOW,
      }),
    ).toBe('needs_attention');
  });

  it('does not throw on malformed created_at strings', () => {
    expect(() =>
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'INITIATED', created_at: 'not-a-date' },
        now: NOW,
      }),
    ).not.toThrow();
    expect(
      deriveActivityStatus({
        bucket: 'pending',
        userOfferActivity: { status: 'INITIATED', created_at: 'not-a-date' },
        now: NOW,
      }),
    ).toBe('tracking');
  });
});
