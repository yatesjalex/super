'use client';

import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { tileColorForId } from '../lib/tileColor';
import type { ActivityOffer } from '../lib/types';
import { GlassCard } from './GlassCard';
import { OfferTile } from './OfferTile';
import { StatusPill } from './StatusPill';

function toCents(amount: string | null | undefined): number {
  if (!amount) return 0;
  const parsed = Number.parseFloat(amount);
  return Number.isNaN(parsed) ? 0 : Math.round(parsed * 100);
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

type Props = {
  offer: ActivityOffer;
  onClick?: (offer: ActivityOffer) => void;
};

export function OfferActivityCardInProgress({ offer, onClick }: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity.in_progress;
  const tile = tileColorForId(offer.id);

  const total = offer.events.length;
  const completed = offer.events.filter((e) => e.is_completed).length;
  const earnedCents = offer.events
    .filter((e) => e.is_completed)
    .reduce((sum, e) => sum + toCents(e.payout), 0);
  const totalCents = toCents(offer.payout);
  const percent = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));
  const category = offer.categories[0] ?? 'Offer';

  return (
    <GlassCard
      padding={0}
      onClick={onClick ? () => onClick(offer) : undefined}
      overflowHidden
      ariaLabel={`${offer.title} — in progress`}
    >
      <Box
        sx={{
          height: 110,
          background: `linear-gradient(135deg, ${tile.bg} 0%, ${theme.palette.brand.purple} 100%)`,
          position: 'relative',
          display: 'flex',
          alignItems: 'flex-end',
          p: 1.5,
        }}
      >
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 10px)',
          }}
        />
        <Box sx={{ position: 'absolute', top: 12, left: 12 }}>
          <OfferTile id={offer.id} title={offer.title} size={40} rounded={10} />
        </Box>
        <Box
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            backgroundColor: 'rgba(0,0,0,0.55)',
            color: '#FFFFFF',
            px: 1.25,
            py: 0.5,
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          ${offer.payout}
        </Box>
      </Box>
      <Box sx={{ p: 1.75 }}>
        <Box sx={{ mb: 0.75 }}>
          <StatusPill status="in_progress" />
        </Box>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: 14,
            mb: 0.5,
            lineHeight: 1.3,
            color: 'text.primary',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {offer.title}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1.25 }}>
          {category}
        </Typography>
        <LinearProgress
          variant="determinate"
          value={percent}
          aria-label="Milestone progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          sx={{
            mb: 0.75,
            '& .MuiLinearProgress-bar': { backgroundColor: tone.main },
          }}
        />
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            color: 'text.secondary',
          }}
        >
          <span>
            {completed}/{total} missions · {formatUsd(earnedCents)}
            {totalCents > 0 ? ` / ${formatUsd(totalCents)}` : ''}
          </span>
          <Box component="span" sx={{ color: tone.onSoft, fontWeight: 700 }}>
            {percent}%
          </Box>
        </Box>
      </Box>
    </GlassCard>
  );
}
