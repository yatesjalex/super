'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { OfferActivityCard } from './OfferActivityCard';
import { ScrollRail } from './ScrollRail';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import type { ActivityStatus } from '../lib/deriveActivityStatus';
import type { ActivityOffer } from '../lib/types';

type Props = {
  title: string;
  offers: PositionedOffer[];
  accentStatus: ActivityStatus;
  itemMinWidth?: number;
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
  onInvestigateClick?: (offer: ActivityOffer) => void;
  onCardClick?: (offer: ActivityOffer) => void;
};

export function ActivitySection({
  title,
  offers,
  accentStatus,
  itemMinWidth,
  onSupportClick,
  onTryAgainClick,
  onInvestigateClick,
  onCardClick,
}: Props) {
  const theme = useTheme();
  if (offers.length === 0) return null;
  const accent = theme.palette.activity[accentStatus].main;

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box
          aria-hidden
          sx={{ width: 3, height: 20, borderRadius: 1, backgroundColor: accent }}
        />
        <Typography
          component="h2"
          sx={{
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: 'text.primary',
          }}
        >
          {title}
        </Typography>
        <Box
          component="span"
          sx={{
            fontSize: 12,
            color: 'text.secondary',
            px: 1,
            py: 0.25,
            borderRadius: 999,
            backgroundColor: (t) => t.palette.surface.muted,
            fontWeight: 600,
          }}
        >
          {offers.length}
        </Box>
      </Box>
      <ScrollRail itemMinWidth={itemMinWidth ?? 360}>
        {offers.map(({ offer, status }) => (
          <OfferActivityCard
            key={offer.id}
            offer={offer}
            status={status}
            onSupportClick={onSupportClick}
            onTryAgainClick={onTryAgainClick}
            onInvestigateClick={onInvestigateClick}
            onCardClick={onCardClick}
          />
        ))}
      </ScrollRail>
    </Box>
  );
}
