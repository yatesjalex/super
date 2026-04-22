'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import type { ActivityEvent, ActivityOffer } from '../lib/types';
import { MilestoneProgress } from './MilestoneProgress';
import { RelativeTimestamp } from './RelativeTimestamp';

function toCents(amount: string | null | undefined): number {
  if (!amount) return 0;
  const parsed = Number.parseFloat(amount);
  if (Number.isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

function pickNextEvent(events: ActivityEvent[]): ActivityEvent | null {
  const incomplete = events.filter((e) => !e.is_completed && !e.is_expired);
  if (incomplete.length === 0) return null;
  return incomplete.reduce((lowest, e) =>
    e.display_order < lowest.display_order ? e : lowest,
  );
}

export function OfferActivityCardInProgress({ offer }: { offer: ActivityOffer }) {
  const theme = useTheme();
  const tone = theme.palette.activity.in_progress;

  const completed = offer.events.filter((e) => e.is_completed).length;
  const total = offer.events.length;
  const earnedCents = offer.events
    .filter((e) => e.is_completed)
    .reduce((sum, e) => sum + toCents(e.payout), 0);
  const totalCents = toCents(offer.payout);
  const nextEvent = pickNextEvent(offer.events);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <MilestoneProgress
        completed={completed}
        total={total}
        earnedCents={earnedCents}
        totalCents={totalCents}
      />
      {nextEvent && (
        <Box
          sx={{
            borderRadius: 2,
            px: 1.5,
            py: 1,
            backgroundColor: tone.soft,
            border: `1px solid ${tone.border}`,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: tone.onSoft,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            Up next
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.primary', fontWeight: 500 }}>
            {nextEvent.name}
            {nextEvent.payout ? ` · $${nextEvent.payout}` : ''}
          </Typography>
        </Box>
      )}
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        <RelativeTimestamp iso={offer.started_at} prefix="Started" />
        {offer.last_completed_at ? (
          <>
            {' · '}
            <RelativeTimestamp iso={offer.last_completed_at} prefix="Last progress" />
          </>
        ) : null}
      </Typography>
    </Box>
  );
}
