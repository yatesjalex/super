'use client';

import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import CardActionArea from '@mui/material/CardActionArea';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import type { ActivityStatus } from '../lib/deriveActivityStatus';
import type { ActivityOffer } from '../lib/types';
import { OfferActivityCardInProgress } from './OfferActivityCard.InProgress';
import { OfferActivityCardNeedsAttention } from './OfferActivityCard.NeedsAttention';
import { OfferActivityCardRewarded } from './OfferActivityCard.Rewarded';
import { OfferActivityCardTracking } from './OfferActivityCard.Tracking';
import { StatusPill } from './StatusPill';

type Props = {
  offer: ActivityOffer;
  status: ActivityStatus;
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
  onCardClick?: (offer: ActivityOffer) => void;
};

function initial(title: string): string {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed[0]!.toUpperCase() : '?';
}

export function OfferActivityCard({
  offer,
  status,
  onSupportClick,
  onTryAgainClick,
  onCardClick,
}: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity[status];
  const isClickable = status === 'in_progress' || status === 'rewarded';
  const isMuted = status === 'rewarded';

  const shell = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        p: 2.25,
        width: '100%',
        backgroundColor: isMuted ? theme.palette.surface.muted : theme.palette.surface.card,
        borderRadius: 3,
        border: `1px solid ${theme.palette.divider}`,
        boxShadow: isMuted ? 'none' : '0 1px 2px rgba(16, 24, 40, 0.04)',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
        textAlign: 'left',
        '&:hover': isClickable
          ? {
              borderColor: tone.border,
              boxShadow: '0 4px 12px rgba(16, 24, 40, 0.08)',
            }
          : undefined,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Avatar
          src={offer.icon_url}
          alt=""
          variant="rounded"
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            bgcolor: tone.soft,
            color: tone.onSoft,
            fontWeight: 700,
            fontSize: 18,
          }}
        >
          {initial(offer.title)}
        </Avatar>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, minWidth: 0, flex: 1 }}>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 600,
              color: 'text.primary',
              lineHeight: 1.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {offer.title}
          </Typography>
          {offer.partner_slug && (
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                textTransform: 'capitalize',
              }}
            >
              via {offer.partner_slug}
            </Typography>
          )}
        </Box>
        <Box sx={{ flexShrink: 0 }}>
          <StatusPill status={status} />
        </Box>
      </Box>
      <Box sx={{ height: 1, backgroundColor: theme.palette.divider }} />
      {status === 'tracking' && <OfferActivityCardTracking offer={offer} />}
      {status === 'in_progress' && <OfferActivityCardInProgress offer={offer} />}
      {status === 'rewarded' && <OfferActivityCardRewarded offer={offer} />}
      {status === 'needs_attention' && (
        <OfferActivityCardNeedsAttention
          offer={offer}
          onSupportClick={onSupportClick}
          onTryAgainClick={onTryAgainClick}
        />
      )}
    </Box>
  );

  if (isClickable) {
    return (
      <CardActionArea
        onClick={() => onCardClick?.(offer)}
        component="div"
        sx={{ borderRadius: 3, display: 'block' }}
      >
        {shell}
      </CardActionArea>
    );
  }

  return shell;
}
