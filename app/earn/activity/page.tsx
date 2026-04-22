'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { trpc } from '@/lib/trpc';
import { OfferActivityCard } from '@/features/earn/activity/components/OfferActivityCard';
import {
  deriveActivityStatus,
  type ActivityBucket,
  type ActivityStatus,
} from '@/features/earn/activity/lib/deriveActivityStatus';
import type { ActivityOffer } from '@/features/earn/activity/lib/types';

type PositionedOffer = {
  offer: ActivityOffer;
  bucket: ActivityBucket;
  status: ActivityStatus;
};

const STATUS_PRIORITY: Record<ActivityStatus, number> = {
  needs_attention: 0,
  in_progress: 1,
  tracking: 2,
  rewarded: 3,
};

function flatten(
  data: {
    data: {
      pending: ActivityOffer[];
      in_progress: ActivityOffer[];
      completed: ActivityOffer[];
    };
  },
): PositionedOffer[] {
  const all: PositionedOffer[] = [];
  (['pending', 'in_progress', 'completed'] as const).forEach((bucket) => {
    for (const offer of data.data[bucket]) {
      all.push({
        offer,
        bucket,
        status: deriveActivityStatus({
          bucket,
          userOfferActivity: offer.user_offer_activity,
        }),
      });
    }
  });
  return all.sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]);
}

export default function MyActivityPage() {
  const query = trpc.deals.getActivityOfferPlacements.useQuery({
    device_platform: 'web',
  });

  return (
    <Box
      component="main"
      sx={{
        maxWidth: 720,
        mx: 'auto',
        px: { xs: 2, sm: 3 },
        py: { xs: 3, sm: 5 },
      }}
    >
      <Box sx={{ mb: 3 }}>
        <Typography variant="h1" component="h1" sx={{ fontWeight: 700 }}>
          My Activity
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          Track what Super has verified, what&rsquo;s in progress, and what needs a hand.
        </Typography>
      </Box>

      {query.isLoading && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Loading activity…
        </Typography>
      )}

      {query.isError && (
        <Typography variant="body2" sx={{ color: 'error.main' }}>
          Something went wrong loading your activity.
        </Typography>
      )}

      {query.data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {flatten(query.data).map(({ offer, status }) => (
            <OfferActivityCard key={offer.id} offer={offer} status={status} />
          ))}
        </Box>
      )}
    </Box>
  );
}
