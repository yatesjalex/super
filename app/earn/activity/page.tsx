'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { ActivitySection } from '@/features/earn/activity/components/ActivitySection';
import {
  AdaSupportMock,
  type AdaSupportPayload,
} from '@/features/earn/activity/components/AdaSupportMock';
import { MyActivityPageHeader } from '@/features/earn/activity/components/MyActivityPageHeader';
import { PartnerShelf } from '@/features/earn/activity/components/PartnerShelf';
import { useActivityOfferPlacements } from '@/features/earn/activity/hooks/useActivityOfferPlacements';
import { useRefreshActivity } from '@/features/earn/activity/hooks/useRefreshActivity';
import type { ActivityStatus } from '@/features/earn/activity/lib/deriveActivityStatus';
import type { ActivityOffer } from '@/features/earn/activity/lib/types';
import { track } from '@/lib/analytics';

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
  const { tracking, inProgress, rewarded, needsAttention, isLoading, isError, lastSyncedAt } =
    useActivityOfferPlacements();
  const { refresh, isRefreshing } = useRefreshActivity();

  const [adaPayload, setAdaPayload] = useState<AdaSupportPayload | null>(null);

  const totalCount =
    needsAttention.length + inProgress.length + tracking.length + rewarded.length;
  const hasEverLoaded = lastSyncedAt !== null;
  const isEmpty = hasEverLoaded && totalCount === 0;

  const firedViewedRef = useRef(false);
  useEffect(() => {
    if (!hasEverLoaded || firedViewedRef.current) return;
    firedViewedRef.current = true;
    track('my_activity_viewed', {
      needs_attention_count: needsAttention.length,
      in_progress_count: inProgress.length,
      tracking_count: tracking.length,
      rewarded_count: rewarded.length,
    });
  }, [
    hasEverLoaded,
    needsAttention.length,
    inProgress.length,
    tracking.length,
    rewarded.length,
  ]);

  const handleRefresh = useCallback(() => {
    track('my_activity_refresh_clicked');
    refresh();
  }, [refresh]);

  const handleSupportClick = useCallback(
    (offer: ActivityOffer, derivedStatus: ActivityStatus) => {
      track('my_activity_support_clicked', {
        offer_id: offer.id,
        derived_status: derivedStatus,
      });
      setAdaPayload({ offer, derivedStatus });
    },
    [],
  );

  const handleTryAgainClick = useCallback((offer: ActivityOffer) => {
    track('my_activity_try_again_clicked', { offer_id: offer.id });
  }, []);

  const handleCardClick = useCallback(
    (offer: ActivityOffer, derivedStatus: ActivityStatus) => {
      track('my_activity_card_clicked', {
        offer_id: offer.id,
        derived_status: derivedStatus,
      });
    },
    [],
  );

  const closeAda = useCallback(() => setAdaPayload(null), []);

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
      <MyActivityPageHeader
        lastSyncedAt={lastSyncedAt}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      {isError && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={handleRefresh}>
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
          <ActivitySection
            title="Needs Attention"
            offers={needsAttention}
            onSupportClick={(offer) => handleSupportClick(offer, 'needs_attention')}
            onTryAgainClick={handleTryAgainClick}
            onCardClick={(offer) => handleCardClick(offer, 'needs_attention')}
          />
          <ActivitySection
            title="In Progress"
            offers={inProgress}
            onCardClick={(offer) => handleCardClick(offer, 'in_progress')}
          />
          <ActivitySection
            title="Tracking"
            offers={tracking}
            onCardClick={(offer) => handleCardClick(offer, 'tracking')}
          />
          <ActivitySection
            title="Rewarded"
            offers={rewarded}
            onCardClick={(offer) => handleCardClick(offer, 'rewarded')}
          />
          <PartnerShelf />
        </Box>
      )}

      <AdaSupportMock
        open={adaPayload !== null}
        payload={adaPayload}
        onClose={closeAda}
      />
    </Box>
  );
}
