import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';

export type ActivityTotals = {
  lifetimeEarned: number;
  pendingRewards: number;
  potentialEarnings: number;
  activeCount: number;
  rewardedCount: number;
  needsAttentionCount: number;
  earnedPercent: number;
};

function toDollars(amount: string | null | undefined): number {
  if (!amount) return 0;
  const parsed = Number.parseFloat(amount);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function sumCompletedEventPayouts(offers: PositionedOffer[]): number {
  let total = 0;
  for (const { offer } of offers) {
    for (const event of offer.events) {
      if (event.is_completed) total += toDollars(event.payout);
    }
  }
  return total;
}

function sumRemainingEventPayouts(offers: PositionedOffer[]): number {
  let total = 0;
  for (const { offer } of offers) {
    for (const event of offer.events) {
      if (!event.is_completed && !event.is_expired) total += toDollars(event.payout);
    }
  }
  return total;
}

function sumOfferPayouts(offers: PositionedOffer[]): number {
  let total = 0;
  for (const { offer } of offers) total += toDollars(offer.payout);
  return total;
}

export function deriveActivityTotals(args: {
  inProgress: PositionedOffer[];
  tracking: PositionedOffer[];
  rewarded: PositionedOffer[];
  needsAttention: PositionedOffer[];
}): ActivityTotals {
  const { inProgress, tracking, rewarded, needsAttention } = args;

  const rewardedPayout = sumOfferPayouts(rewarded);
  const inProgressEarned = sumCompletedEventPayouts(inProgress);

  const lifetimeEarned = rewardedPayout + inProgressEarned;
  const pendingRewards = inProgressEarned;
  const potentialEarnings =
    sumRemainingEventPayouts(inProgress) + sumOfferPayouts(tracking);

  const activeCount = inProgress.length + tracking.length;
  const denom = pendingRewards + potentialEarnings;
  const earnedPercent = denom > 0 ? Math.round((pendingRewards / denom) * 100) : 0;

  return {
    lifetimeEarned,
    pendingRewards,
    potentialEarnings,
    activeCount,
    rewardedCount: rewarded.length,
    needsAttentionCount: needsAttention.length,
    earnedPercent,
  };
}
