'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useAdminMode } from '@/features/earn/activity/admin/useAdminMode';
import { ActivitySection } from '@/features/earn/activity/components/ActivitySection';
import type { AdaSupportPayload } from '@/features/earn/activity/components/AdaSupportMock';
import { ChipTabs } from '@/features/earn/activity/components/ChipTabs';
import { ConflictToast } from '@/features/earn/activity/components/ConflictToast';

// Dialog surfaces are hidden on first paint (open=false), so they don't need
// to be in the initial JS bundle. next/dynamic splits each into its own chunk
// that loads the first time the user opens it.
const AdaSupportMock = dynamic(
  () =>
    import('@/features/earn/activity/components/AdaSupportMock').then((m) => ({
      default: m.AdaSupportMock,
    })),
  { ssr: false },
);
const ComingSoonModal = dynamic(
  () =>
    import('@/features/earn/activity/components/ComingSoonModal').then((m) => ({
      default: m.ComingSoonModal,
    })),
  { ssr: false },
);
const InvestigationDrawer = dynamic(
  () =>
    import('@/features/earn/activity/components/InvestigationDrawer').then((m) => ({
      default: m.InvestigationDrawer,
    })),
  { ssr: false },
);
const PartnerSimulator = dynamic(
  () =>
    import('@/features/earn/activity/admin/PartnerSimulator').then((m) => ({
      default: m.PartnerSimulator,
    })),
  { ssr: false },
);
// Ops console is a debug surface; split it out of the initial bundle so it
// doesn't block interactive on the main thread.
const LiveOpsConsole = dynamic(
  () =>
    import('@/features/ops/LiveOpsConsole').then((m) => ({
      default: m.LiveOpsConsole,
    })),
  { ssr: false },
);
import { MyActivityPageHeader } from '@/features/earn/activity/components/MyActivityPageHeader';
import { NeedsAttentionStrip } from '@/features/earn/activity/components/NeedsAttentionStrip';
import { PinkHero } from '@/features/earn/activity/components/PinkHero';
import { useActivityOfferPlacements } from '@/features/earn/activity/hooks/useActivityOfferPlacements';
import { useRefreshActivity } from '@/features/earn/activity/hooks/useRefreshActivity';
import type { ActivityStatus } from '@/features/earn/activity/lib/deriveActivityStatus';
import { deriveActivityTotals } from '@/features/earn/activity/lib/deriveActivityTotals';
import type { ActivityOffer } from '@/features/earn/activity/lib/types';
import { track } from '@/lib/analytics';
import { getOptimisticStore } from '@/lib/realtime/optimisticStore';
import { useActivitySubscription } from '@/lib/realtime/useActivitySubscription';
import { useApplyServerEvents } from '@/lib/realtime/useApplyServerEvents';
import { useEventPolling } from '@/lib/realtime/useEventPolling';
import type { ActivityEvent } from '@/server/events/types';
import { trpc } from '@/lib/trpc';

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
          height={96}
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

export default function MyActivityClient() {
  const { tracking, inProgress, rewarded, needsAttention, isLoading, isError, lastSyncedAt } =
    useActivityOfferPlacements();
  const { refresh, isRefreshing } = useRefreshActivity();
  const subscription = useActivitySubscription();
  useEventPolling();
  const adminMode = useAdminMode();

  const allOffers = useMemo(
    () => [...needsAttention, ...inProgress, ...tracking, ...rewarded],
    [needsAttention, inProgress, tracking, rewarded],
  );

  const offerLookup = useMemo(() => {
    const map = new Map<string, { title: string }>();
    for (const positioned of allOffers) {
      map.set(positioned.offer.id, { title: positioned.offer.title });
    }
    return map;
  }, [allOffers]);

  const [adaPayload, setAdaPayload] = useState<AdaSupportPayload | null>(null);
  const [tab, setTab] = useState<'for_you' | 'activity' | 'offers'>('activity');
  const [comingSoonFeature, setComingSoonFeature] = useState<string | null>(null);
  const [investigationOffer, setInvestigationOffer] = useState<ActivityOffer | null>(null);

  const applyServerEvents = useApplyServerEvents();
  const simulatePartnerWebhook = trpc.deals.simulatePartnerWebhook.useMutation({
    // Apply the events the server just appended directly to the cache. On
    // Vercel the webhook Lambda, SSE Lambda, and tRPC Lambda can be different
    // instances, so relying on SSE/polling to echo back is unreliable — the
    // response-carried events are the authoritative path.
    onSuccess: ({ data }) => applyServerEvents(data.events as ActivityEvent[]),
    // Close the drawer only once the server has processed the webhook. Without
    // this the drawer slams shut while the mutation is mid-flight and the
    // card visibly morphs a beat later — the user can miss cause-and-effect.
    onSettled: () => setInvestigationOffer(null),
  });

  const openComingSoon = useCallback((feature: string) => {
    setComingSoonFeature(feature);
    track('my_activity_coming_soon_opened', { feature });
  }, []);
  const closeComingSoon = useCallback(() => setComingSoonFeature(null), []);

  const totals = useMemo(
    () => deriveActivityTotals({ inProgress, tracking, rewarded, needsAttention }),
    [inProgress, tracking, rewarded, needsAttention],
  );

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

  useEffect(() => {
    // DCE'd in production builds: Next.js inlines process.env.NODE_ENV at
    // build time, so this whole block and the getOptimisticStore import it
    // references compile out of the prod bundle.
    if (process.env.NODE_ENV === 'production') return;
    if (!adminMode) return;
    if (typeof window === 'undefined') return;
    const bridge = window as typeof window & {
      __superTestHooks?: { getOptimisticStore: typeof getOptimisticStore };
    };
    bridge.__superTestHooks = { getOptimisticStore };
    return () => {
      delete bridge.__superTestHooks;
    };
  }, [adminMode]);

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

  const handleTryAgainClick = useCallback(
    (offer: ActivityOffer) => {
      track('my_activity_try_again_clicked', { offer_id: offer.id });
      openComingSoon('Resolve flow');
    },
    [openComingSoon],
  );

  const handleInvestigateClick = useCallback((offer: ActivityOffer) => {
    track('my_activity_investigate_clicked', { offer_id: offer.id });
    setInvestigationOffer(offer);
  }, []);

  const handleInvestigationClose = useCallback(() => {
    setInvestigationOffer(null);
  }, []);

  const handleInvestigationRecommendedAction = useCallback(
    (offer: ActivityOffer, action: 'recheck_attribution' | 'contact_support') => {
      track('my_activity_investigation_action_clicked', {
        offer_id: offer.id,
        action,
      });
      if (action === 'recheck_attribution') {
        // Drawer stays open until onSettled fires (see mutation config); the
        // disabled button + spinner gives visible feedback in the meantime.
        const fire = () => {
          simulatePartnerWebhook.mutate({
            partner_slug: offer.partner_slug,
            event_name: 'attribution_verified',
            offer_id: offer.id,
            idempotency_key: `investigation-${offer.id}-${Date.now()}`,
          });
        };
        getOptimisticStore().add(
          {
            offer_id: offer.id,
            patch: { user_offer_activity_status: 'IN_PROGRESS' },
          },
          { onRetry: fire },
        );
        fire();
      } else {
        openComingSoon('Contact support');
        setInvestigationOffer(null);
      }
    },
    [simulatePartnerWebhook, openComingSoon],
  );

  const handleCardClick = useCallback(
    (offer: ActivityOffer, derivedStatus: ActivityStatus) => {
      track('my_activity_card_clicked', {
        offer_id: offer.id,
        derived_status: derivedStatus,
      });
      const label =
        derivedStatus === 'in_progress'
          ? 'Offer details'
          : derivedStatus === 'tracking'
            ? 'Tracking details'
            : 'Reward details';
      openComingSoon(label);
    },
    [openComingSoon],
  );

  const handleRedeemClick = useCallback(() => {
    track('my_activity_redeem_clicked');
    openComingSoon('Redeem rewards');
  }, [openComingSoon]);

  const handleHistoryClick = useCallback(() => {
    track('my_activity_history_clicked');
    openComingSoon('Rewards history');
  }, [openComingSoon]);

  const handleNaReviewClick = useCallback(() => {
    track('my_activity_needs_attention_review_clicked');
    const firstOffer = needsAttention[0];
    if (firstOffer) {
      setAdaPayload({ offer: firstOffer.offer, derivedStatus: 'needs_attention' });
    }
  }, [needsAttention]);

  const handleChipChange = useCallback(
    (id: 'for_you' | 'activity' | 'offers') => {
      track('my_activity_chip_tab_clicked', { tab: id });
      if (id === 'activity') {
        setTab(id);
        return;
      }
      openComingSoon(id === 'for_you' ? 'For you' : 'Offers');
    },
    [openComingSoon],
  );

  const closeAda = useCallback(() => setAdaPayload(null), []);

  const handleAdaContinue = useCallback(() => {
    track('my_activity_ada_continue_clicked');
    setAdaPayload(null);
    openComingSoon('Chat support');
  }, [openComingSoon]);

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100vh',
        background: (theme) => theme.palette.glass.pageBg,
      }}
    >
      <Box
        sx={{
          maxWidth: 960,
          mx: 'auto',
          px: { xs: 2, sm: 3, md: 4 },
          py: { xs: 3, sm: 5 },
        }}
      >
        <ChipTabs active={tab} onChange={handleChipChange} />

        <PinkHero
          totals={totals}
          onRedeemClick={handleRedeemClick}
          onHistoryClick={handleHistoryClick}
        />

        <MyActivityPageHeader
          lastSyncedAt={lastSyncedAt}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
          connectionStatus={subscription.status}
          lastEventAt={subscription.lastEventAt}
          eventsReceived={subscription.eventsReceived}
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

        {subscription.status === 'offline' && (
          <Box
            role="status"
            aria-live="polite"
            sx={{
              mb: 3,
              px: 2,
              py: 1.25,
              borderRadius: 2,
              backgroundColor: 'rgba(100, 116, 139, 0.08)',
              border: '1px solid rgba(100, 116, 139, 0.18)',
              color: '#475569',
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            Working offline \u2014 changes will sync when you reconnect.
          </Box>
        )}

        {needsAttention.length > 0 && (
          <NeedsAttentionStrip
            count={needsAttention.length}
            onReview={handleNaReviewClick}
          />
        )}

        {isLoading && <LoadingState />}

        {!isLoading && isEmpty && <EmptyState />}

        {!isLoading && !isEmpty && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
            <ActivitySection
              title="Continue earning"
              offers={inProgress}
              accentStatus="in_progress"
              itemMinWidth={280}
              onCardClick={(offer) => handleCardClick(offer, 'in_progress')}
            />
            <ActivitySection
              title="Tracking"
              offers={tracking}
              accentStatus="tracking"
              itemMinWidth={360}
              onCardClick={(offer) => handleCardClick(offer, 'tracking')}
            />
            <ActivitySection
              title="Needs attention"
              offers={needsAttention}
              accentStatus="needs_attention"
              itemMinWidth={360}
              onSupportClick={(offer) => handleSupportClick(offer, 'needs_attention')}
              onTryAgainClick={handleTryAgainClick}
              onInvestigateClick={handleInvestigateClick}
            />
            <ActivitySection
              title="Rewarded"
              offers={rewarded}
              accentStatus="rewarded"
              itemMinWidth={360}
              onCardClick={(offer) => handleCardClick(offer, 'rewarded')}
            />
          </Box>
        )}

        <AdaSupportMock
          open={adaPayload !== null}
          payload={adaPayload}
          onClose={closeAda}
          onContinue={handleAdaContinue}
        />

        <ComingSoonModal
          open={comingSoonFeature !== null}
          feature={comingSoonFeature}
          onClose={closeComingSoon}
        />

        <InvestigationDrawer
          offer={investigationOffer}
          open={investigationOffer !== null}
          onClose={handleInvestigationClose}
          onRecommendedAction={handleInvestigationRecommendedAction}
          recommendedActionPending={simulatePartnerWebhook.isPending}
        />

        <ConflictToast offerLookup={offerLookup} />
      </Box>

      {adminMode && <PartnerSimulator offers={allOffers} />}

      <LiveOpsConsole subscription={subscription} />
    </Box>
  );
}
