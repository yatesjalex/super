'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { OfferActivityCard } from './OfferActivityCard';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import type { ActivityOffer } from '../lib/types';

type Props = {
  title: string;
  offers: PositionedOffer[];
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
  onCardClick?: (offer: ActivityOffer) => void;
};

export function ActivitySection({
  title,
  offers,
  onSupportClick,
  onTryAgainClick,
  onCardClick,
}: Props) {
  if (offers.length === 0) return null;

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography
        variant="overline"
        component="h2"
        sx={{
          color: 'text.secondary',
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          mb: 0,
        }}
      >
        {title}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {offers.map(({ offer, status }) => (
          <OfferActivityCard
            key={offer.id}
            offer={offer}
            status={status}
            onSupportClick={onSupportClick}
            onTryAgainClick={onTryAgainClick}
            onCardClick={onCardClick}
          />
        ))}
      </Box>
    </Box>
  );
}
