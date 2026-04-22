'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { SubscriptionStatus } from '@/lib/realtime/useActivitySubscription';
import { RelativeTimestamp } from './RelativeTimestamp';

type Props = {
  status: SubscriptionStatus;
  lastEventAt: number | null;
};

type PillStyle = {
  label: string;
  dotColor: string;
  textColor: string;
  background: string;
  pulse: boolean;
};

function styleFor(status: SubscriptionStatus): PillStyle {
  switch (status) {
    case 'open':
      return {
        label: 'Live',
        dotColor: '#16a34a',
        textColor: '#166534',
        background: 'rgba(22, 163, 74, 0.12)',
        pulse: true,
      };
    case 'reconnecting':
    case 'connecting':
      return {
        label: status === 'connecting' ? 'Connecting\u2026' : 'Reconnecting\u2026',
        dotColor: '#d97706',
        textColor: '#92400e',
        background: 'rgba(217, 119, 6, 0.12)',
        pulse: false,
      };
    case 'offline':
      return {
        label: 'Offline',
        dotColor: '#64748b',
        textColor: '#475569',
        background: 'rgba(100, 116, 139, 0.12)',
        pulse: false,
      };
  }
}

export function ConnectionPill({ status, lastEventAt }: Props) {
  const pill = styleFor(status);
  const showLastEvent = status !== 'open' && lastEventAt !== null;

  return (
    <Box
      role="status"
      aria-live="polite"
      aria-label={`Realtime connection: ${pill.label}`}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.5,
        borderRadius: 999,
        backgroundColor: pill.background,
        color: pill.textColor,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.2,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          backgroundColor: pill.dotColor,
          boxShadow: pill.pulse ? `0 0 0 0 ${pill.dotColor}66` : 'none',
          animation: pill.pulse
            ? 'super-activity-connection-pulse 1.8s ease-out infinite'
            : 'none',
          '@keyframes super-activity-connection-pulse': {
            '0%': { boxShadow: `0 0 0 0 ${pill.dotColor}66` },
            '70%': { boxShadow: `0 0 0 6px ${pill.dotColor}00` },
            '100%': { boxShadow: `0 0 0 0 ${pill.dotColor}00` },
          },
        }}
      />
      <Typography component="span" variant="caption" sx={{ color: 'inherit', fontWeight: 600 }}>
        {pill.label}
        {showLastEvent && lastEventAt !== null ? (
          <>
            {' \u00b7 '}
            <RelativeTimestamp iso={new Date(lastEventAt).toISOString()} prefix="last event" />
          </>
        ) : null}
      </Typography>
    </Box>
  );
}
