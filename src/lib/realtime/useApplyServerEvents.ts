'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getQueryKey } from '@trpc/react-query';
import { eventsTailStore } from '@/lib/telemetry/eventsTail';
import { trpc } from '@/lib/trpc';
import type { ActivityEvent } from '@/server/events/types';
import { applyEvent, type ActivityResponse } from './applyEvent';

/**
 * Returns a function that applies a server-returned event list to the React
 * Query cache and the events-tail store — the same path SSE and polling use.
 *
 * The webhook POST response ships the events it just appended. Applying them
 * client-side immediately sidesteps Vercel's cross-instance gap (webhook,
 * SSE, and tRPC can land on different Lambda instances). Safe to combine
 * with SSE/polling: applyEvent is idempotent and the tail dedupes on seq.
 */
export function useApplyServerEvents() {
  const queryClient = useQueryClient();

  return useCallback(
    (events: readonly ActivityEvent[]) => {
      if (events.length === 0) return;
      const placementsKey = getQueryKey(
        trpc.deals.getActivityOfferPlacements,
        { device_platform: 'web' },
        'query',
      );
      for (const event of events) {
        queryClient.setQueriesData<ActivityResponse>({ queryKey: placementsKey }, (current) =>
          current ? applyEvent(current, event) : current,
        );
        eventsTailStore.push(event);
      }
    },
    [queryClient],
  );
}
