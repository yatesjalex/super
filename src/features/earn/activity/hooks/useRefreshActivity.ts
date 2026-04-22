'use client';

import { useCallback, useRef, useState } from 'react';
import { trpc } from '@/lib/trpc';

const THROTTLE_MS = 10_000;

export type UseRefreshActivityResult = {
  refresh: () => void;
  isRefreshing: boolean;
};

export function useRefreshActivity(): UseRefreshActivityResult {
  const utils = trpc.useUtils();
  const lastRefreshAt = useRef<number>(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(() => {
    const now = Date.now();
    if (now - lastRefreshAt.current < THROTTLE_MS) return;
    lastRefreshAt.current = now;
    setIsRefreshing(true);
    utils.deals.getActivityOfferPlacements
      .invalidate()
      .finally(() => setIsRefreshing(false));
  }, [utils]);

  return { refresh, isRefreshing };
}
