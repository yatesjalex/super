'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { SubscriptionStatus } from '@/lib/realtime/useActivitySubscription';
import { ConnectionPill } from './ConnectionPill';
import { RelativeTimestamp } from './RelativeTimestamp';

type Props = {
  lastSyncedAt: Date | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  connectionStatus?: SubscriptionStatus;
  lastEventAt?: number | null;
  eventsReceived?: number;
};

function RefreshGlyph({ spinning }: { spinning: boolean }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden
      sx={{
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        animation: spinning ? 'my-activity-spin 900ms linear infinite' : 'none',
        '@keyframes my-activity-spin': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      }}
    >
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
      <path d="M3 21v-5h5" />
    </Box>
  );
}

export function MyActivityPageHeader({
  lastSyncedAt,
  onRefresh,
  isRefreshing = false,
  connectionStatus,
  lastEventAt = null,
  eventsReceived = 0,
}: Props) {
  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 2,
        mb: 2,
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h1" component="h1">
            My Activity
          </Typography>
          {connectionStatus && (
            <ConnectionPill
              status={connectionStatus}
              lastEventAt={lastEventAt}
              eventsReceived={eventsReceived}
            />
          )}
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }} aria-live="polite">
          {isRefreshing ? (
            'Checking for updates\u2026'
          ) : (
            <>
              <RelativeTimestamp
                iso={lastSyncedAt ? lastSyncedAt.toISOString() : null}
                prefix="Last updated"
              />
              {' · Rewards pay out as partners confirm your activity'}
            </>
          )}
        </Typography>
      </Box>
      <Button
        onClick={onRefresh}
        disabled={!onRefresh || isRefreshing}
        size="small"
        startIcon={<RefreshGlyph spinning={isRefreshing} />}
        sx={{
          backgroundColor: (theme) => theme.palette.surface.card,
          border: (theme) => `1px solid ${theme.palette.divider}`,
          color: 'text.primary',
          '&:hover': {
            backgroundColor: (theme) => theme.palette.surface.muted,
          },
        }}
      >
        Refresh
      </Button>
    </Box>
  );
}
