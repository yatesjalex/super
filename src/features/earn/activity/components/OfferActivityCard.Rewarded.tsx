'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import type { ActivityOffer } from '../lib/types';
import { formatRelative } from '../lib/formatRelative';
import { GlassCard } from './GlassCard';
import { OfferTile } from './OfferTile';

type Props = {
  offer: ActivityOffer;
  onClick?: (offer: ActivityOffer) => void;
};

// v2 Stacked — pink status dot + "PAID" over title, inline "+$X · X ago" meta.
export function OfferActivityCardRewarded({ offer, onClick }: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity.rewarded;
  const paidLabel = formatRelative(offer.last_completed_at);

  return (
    <GlassCard
      padding={18}
      soft
      onClick={onClick ? () => onClick(offer) : undefined}
      ariaLabel={`${offer.title} — rewarded`}
    >
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        <OfferTile id={offer.id} title={offer.title} size={52} rounded={14} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              mb: 0.75,
            }}
          >
            <Box
              role="status"
              aria-label="Paid"
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: tone.main,
                boxShadow: `0 0 8px ${tone.main}`,
              }}
            />
            <Typography
              component="span"
              sx={{
                fontSize: 11,
                fontWeight: 600,
                color: tone.onSoft,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Paid
            </Typography>
          </Box>
          <Typography
            sx={{
              fontWeight: 600,
              fontSize: 15,
              color: 'text.primary',
              letterSpacing: '-0.01em',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {offer.title}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>
            <Box component="span" sx={{ color: tone.main, fontWeight: 700 }}>
              +${offer.payout}
            </Box>
            {paidLabel ? ` · ${paidLabel}` : ''}
          </Typography>
        </Box>
      </Box>
    </GlassCard>
  );
}
