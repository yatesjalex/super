import { describe, expect, it } from 'vitest';
import { makeEvent, makeOffer } from '@/test/makeOffer';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import { deriveActivityTotals } from './deriveActivityTotals';

function position(
  offer: ReturnType<typeof makeOffer>,
  bucket: PositionedOffer['bucket'],
  status: PositionedOffer['status'],
): PositionedOffer {
  return { offer, bucket, status };
}

describe('deriveActivityTotals', () => {
  it('returns all zeros when every bucket is empty', () => {
    const t = deriveActivityTotals({
      inProgress: [],
      tracking: [],
      rewarded: [],
      needsAttention: [],
    });
    expect(t).toEqual({
      lifetimeEarned: 0,
      pendingRewards: 0,
      potentialEarnings: 0,
      activeCount: 0,
      rewardedCount: 0,
      needsAttentionCount: 0,
      earnedPercent: 0,
    });
  });

  it('sums completed-event payouts for pendingRewards and remaining-event payouts for potential', () => {
    const events = [
      makeEvent({ id: 'a', payout: '2.00', is_completed: true }),
      makeEvent({ id: 'b', payout: '3.00', is_completed: true }),
      makeEvent({ id: 'c', payout: '5.00', is_completed: false }),
      makeEvent({ id: 'd', payout: '7.00', is_completed: false, is_expired: true }),
    ];
    const inProgress = [
      position(makeOffer({ id: 'ip-1', payout: '20.00', events }), 'in_progress', 'in_progress'),
    ];
    const tracking = [
      position(makeOffer({ id: 'tr-1', payout: '40.00' }), 'pending', 'tracking'),
    ];
    const rewarded = [
      position(makeOffer({ id: 'rw-1', payout: '15.00' }), 'completed', 'rewarded'),
      position(makeOffer({ id: 'rw-2', payout: '10.00' }), 'completed', 'rewarded'),
    ];

    const t = deriveActivityTotals({ inProgress, tracking, rewarded, needsAttention: [] });

    expect(t.pendingRewards).toBeCloseTo(5.0, 5);
    expect(t.potentialEarnings).toBeCloseTo(45.0, 5);
    expect(t.lifetimeEarned).toBeCloseTo(30.0, 5);
    expect(t.activeCount).toBe(2);
    expect(t.rewardedCount).toBe(2);
  });

  it('computes earnedPercent as pending / (pending + potential)', () => {
    const events = [
      makeEvent({ id: 'a', payout: '30.00', is_completed: true }),
      makeEvent({ id: 'b', payout: '70.00', is_completed: false }),
    ];
    const inProgress = [
      position(makeOffer({ payout: '100.00', events }), 'in_progress', 'in_progress'),
    ];
    const t = deriveActivityTotals({
      inProgress,
      tracking: [],
      rewarded: [],
      needsAttention: [],
    });
    expect(t.earnedPercent).toBe(30);
  });
});
