'use client';

import Link from 'next/link';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { ActivitySection } from '@/features/earn/activity/components/ActivitySection';
import { MyActivityPageHeader } from '@/features/earn/activity/components/MyActivityPageHeader';
import { PartnerShelf } from '@/features/earn/activity/components/PartnerShelf';
import { useActivityOfferPlacements } from '@/features/earn/activity/hooks/useActivityOfferPlacements';

function LoadingState() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography
        variant="overline"
        sx={{
          color: 'text.secondary',
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        Loading activity
      </Typography>
      {[0, 1, 2].map((i) => (
        <Skeleton
          key={i}
          variant="rectangular"
          height={132}
          sx={{ borderRadius: 3 }}
          animation="wave"
        />
      ))}
    </Box>
  );
}

function EmptyState() {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.5,
        textAlign: 'center',
        py: 8,
      }}
    >
      <Typography variant="h3" component="p" sx={{ color: 'text.primary' }}>
        Nothing here yet.
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 360 }}>
        Start a Super Earn offer and it&rsquo;ll show up here the moment we see activity.
      </Typography>
      <Button component={Link} href="/earn" variant="contained" sx={{ mt: 1 }}>
        Browse Earn offers
      </Button>
    </Box>
  );
}

export default function MyActivityPage() {
  const { tracking, inProgress, rewarded, needsAttention, isLoading, isError, lastSyncedAt, refetch } =
    useActivityOfferPlacements();

  const totalCount =
    needsAttention.length + inProgress.length + tracking.length + rewarded.length;
  const hasEverLoaded = lastSyncedAt !== null;
  const isEmpty = hasEverLoaded && totalCount === 0;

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
      <MyActivityPageHeader lastSyncedAt={lastSyncedAt} onRefresh={refetch} />

      {isError && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={refetch}>
              Retry
            </Button>
          }
          sx={{ mb: 3 }}
        >
          {hasEverLoaded
            ? 'We couldn\u2019t refresh just now. Showing the last synced view.'
            : 'We couldn\u2019t load your activity. Try again in a moment.'}
        </Alert>
      )}

      {isLoading && <LoadingState />}

      {!isLoading && isEmpty && <EmptyState />}

      {!isLoading && !isEmpty && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <ActivitySection title="Needs Attention" offers={needsAttention} />
          <ActivitySection title="In Progress" offers={inProgress} />
          <ActivitySection title="Tracking" offers={tracking} />
          <ActivitySection title="Rewarded" offers={rewarded} />
          <PartnerShelf />
        </Box>
      )}
    </Box>
  );
}
