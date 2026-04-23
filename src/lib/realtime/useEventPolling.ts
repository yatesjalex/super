'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getQueryKey } from '@trpc/react-query';
import { eventsTailStore } from '@/lib/telemetry/eventsTail';
import { trpc } from '@/lib/trpc';
import type { ActivityEvent } from '@/server/events/types';
import { applyEvent, type ActivityResponse } from './applyEvent';

const DEFAULT_INTERVAL_MS = 2_000;

type Options = {
  enabled?: boolean;
  intervalMs?: number;
};

/**
 * Polling fallback that complements the SSE subscription.
 *
 * On Vercel, the in-memory event log + broadcaster live in a per-instance
 * Node.js process. A webhook POST and the held-open SSE GET can land on
 * different instances, so events appended on one instance never reach the
 * SSE on another. This hook polls `deals.getActivityEvents({ since_seq })`
 * at a steady cadence so the eventual-consistency gap closes.
 *
 * `applyEvent` is idempotent and `eventsTailStore.push` dedupes on seq, so
 * running SSE and polling together is safe; whichever arrives first wins.
 */
export function useEventPolling({ enabled = true, intervalMs = DEFAULT_INTERVAL_MS }: Options = {}) {
  const queryClient = useQueryClient();
  const [sinceSeq, setSinceSeq] = useState(0);

  const query = trpc.deals.getActivityEvents.useQuery(
    { since_seq: sinceSeq },
    {
      enabled,
      refetchInterval: enabled ? intervalMs : false,
      refetchIntervalInBackground: false,
      refetchOnWindowFocus: true,
      retry: false,
      staleTime: 0,
    },
  );

  useEffect(() => {
    if (!query.data) return;
    const { events, latest_seq } = query.data;
    if (events.length > 0) {
      const placementsKey = getQueryKey(
        trpc.deals.getActivityOfferPlacements,
        { device_platform: 'web' },
        'query',
      );
      for (const event of events as ActivityEvent[]) {
        queryClient.setQueriesData<ActivityResponse>({ queryKey: placementsKey }, (current) =>
          current ? applyEvent(current, event) : current,
        );
        eventsTailStore.push(event);
      }
    }
    setSinceSeq((prev) => (latest_seq > prev ? latest_seq : prev));
  }, [query.data, queryClient]);
}
