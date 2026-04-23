'use client';

import { useEffect, useRef } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  CONNECTION_PULSE_MIN_GAP_MS,
  CONNECTION_PULSE_MS,
} from '@/lib/motion/constants';
import type { SubscriptionStatus } from '@/lib/realtime/useActivitySubscription';
import { RelativeTimestamp } from './RelativeTimestamp';

type Props = {
  status: SubscriptionStatus;
  lastEventAt: number | null;
  eventsReceived?: number;
};

type PillStyle = {
  label: string;
  dotColor: string;
  textColor: string;
  background: string;
  flashColor: string;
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
        flashColor: '#16a34a',
        pulse: true,
      };
    case 'reconnecting':
    case 'connecting':
      return {
        label: status === 'connecting' ? 'Connecting\u2026' : 'Reconnecting\u2026',
        dotColor: '#d97706',
        textColor: '#92400e',
        background: 'rgba(217, 119, 6, 0.12)',
        flashColor: '#d97706',
        pulse: false,
      };
    case 'offline':
      return {
        label: 'Offline',
        dotColor: '#64748b',
        textColor: '#475569',
        background: 'rgba(100, 116, 139, 0.12)',
        flashColor: '#64748b',
        pulse: false,
      };
  }
}

export function ConnectionPill({ status, lastEventAt, eventsReceived = 0 }: Props) {
  const pill = styleFor(status);
  const showLastEvent = status !== 'open' && lastEventAt !== null;
  const pulseControls = useAnimationControls();
  const lastPulseAtRef = useRef(0);
  const lastCountRef = useRef(eventsReceived);

  useEffect(() => {
    if (eventsReceived === lastCountRef.current) return;
    lastCountRef.current = eventsReceived;
    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastPulseAtRef.current < CONNECTION_PULSE_MIN_GAP_MS) return;
    lastPulseAtRef.current = now;
    void pulseControls.start({
      opacity: [0, 0.22, 0],
      transition: { duration: CONNECTION_PULSE_MS / 1000, ease: 'easeOut' },
    });
  }, [eventsReceived, pulseControls]);

  return (
    <Box
      role="status"
      aria-live="polite"
      aria-label={`Realtime connection: ${pill.label}`}
      sx={{
        position: 'relative',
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
        overflow: 'hidden',
      }}
    >
      <motion.span
        aria-hidden
        initial={{ opacity: 0 }}
        animate={pulseControls}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 999,
          backgroundColor: pill.flashColor,
          pointerEvents: 'none',
        }}
      />
      <Box
        component="span"
        aria-hidden
        sx={{
          position: 'relative',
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
      <Typography
        component="span"
        variant="caption"
        sx={{ position: 'relative', color: 'inherit', fontWeight: 600 }}
      >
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
