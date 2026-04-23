'use client';

import { useCallback } from 'react';
import Link from 'next/link';
import Button from '@mui/material/Button';
import { trpc } from '@/lib/trpc';

// Prefetch the activity payload when the user reveals intent (hover/focus) so
// the query cache is warm by the time the navigation completes. The route
// chunk is already prefetched by next/link in production.
export function OpenMyActivityButton() {
  const utils = trpc.useUtils();

  const prefetch = useCallback(() => {
    void utils.deals.getActivityOfferPlacements.prefetch({ device_platform: 'web' });
  }, [utils]);

  return (
    <Button
      component={Link}
      href="/earn/activity"
      variant="contained"
      size="large"
      onMouseEnter={prefetch}
      onFocus={prefetch}
      onTouchStart={prefetch}
    >
      Open My Activity
    </Button>
  );
}
