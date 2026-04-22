'use client';

import { useMemo } from 'react';
import { trpc } from '@/lib/trpc';
import {
  deriveActivityStatus,
  type ActivityBucket,
  type ActivityStatus,
} from '../lib/deriveActivityStatus';
import type { ActivityOffer } from '../lib/types';

export type PositionedOffer = {
  offer: ActivityOffer;
  bucket: ActivityBucket;
  status: ActivityStatus;
};

export type UseActivityOfferPlacementsResult = {
  tracking: PositionedOffer[];
  inProgress: PositionedOffer[];
  rewarded: PositionedOffer[];
  needsAttention: PositionedOffer[];
  isLoading: boolean;
  isError: boolean;
  lastSyncedAt: Date | null;
  refetch: () => void;
};

const SERVER_BUCKETS: readonly ActivityBucket[] = ['pending', 'in_progress', 'completed'];

export function useActivityOfferPlacements(): UseActivityOfferPlacementsResult {
  const query = trpc.deals.getActivityOfferPlacements.useQuery(
    { device_platform: 'web' },
    { staleTime: 30_000, refetchOnWindowFocus: true },
  );

  const grouped = useMemo(() => {
    const buckets: Record<ActivityStatus, PositionedOffer[]> = {
      needs_attention: [],
      in_progress: [],
      tracking: [],
      rewarded: [],
    };
    if (!query.data) return buckets;

    for (const bucket of SERVER_BUCKETS) {
      for (const offer of query.data.data[bucket]) {
        const status = deriveActivityStatus({
          bucket,
          userOfferActivity: offer.user_offer_activity,
        });
        buckets[status].push({ offer, bucket, status });
      }
    }
    return buckets;
  }, [query.data]);

  return {
    tracking: grouped.tracking,
    inProgress: grouped.in_progress,
    rewarded: grouped.rewarded,
    needsAttention: grouped.needs_attention,
    isLoading: query.isLoading,
    isError: query.isError,
    lastSyncedAt: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null,
    refetch: () => {
      query.refetch();
    },
  };
}
