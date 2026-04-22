'use client';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import type { ActivityOffer } from '../lib/types';
import { GlassCard } from './GlassCard';
import { OfferTile } from './OfferTile';

function ArrowGlyph() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 12,
        height: 12,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </Box>
  );
}

type Props = {
  offer: ActivityOffer;
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
};

// v1 Single line — icon, title, reason (with orange dot), "Resolve →" link.
// The Resolve link opens the offer's redirect_url (same as the old Try-again
// link) so it honors the existing backend `redirect_url` contract.
export function OfferActivityCardNeedsAttention({
  offer,
  onSupportClick,
  onTryAgainClick,
}: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity.needs_attention;

  // We don't have a per-offer reason on the wire — see PR notes. Fall back to
  // the generic copy used across other surfaces.
  const reason = 'Activity not detected — try again or get help.';

  return (
    <GlassCard
      padding={18}
      onClick={onSupportClick ? () => onSupportClick(offer) : undefined}
      ariaLabel={`${offer.title} — needs attention`}
    >
      <Box sx={{ display: 'flex', gap: 1.75, alignItems: 'center' }}>
        <OfferTile id={offer.id} title={offer.title} size={44} rounded={12} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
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
          <Box
            sx={{
              fontSize: 13,
              color: 'text.secondary',
              mt: 0.5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <Box
              aria-hidden
              component="span"
              sx={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                backgroundColor: tone.main,
                flexShrink: 0,
              }}
            />
            <Box
              component="span"
              sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {reason}
            </Box>
          </Box>
        </Box>
        <Link
          href={offer.redirect_url}
          target="_blank"
          rel="noopener noreferrer"
          underline="none"
          onClick={(event: React.MouseEvent<HTMLAnchorElement>) => {
            event.stopPropagation();
            onTryAgainClick?.(offer);
          }}
          sx={{
            fontSize: 13,
            fontWeight: 600,
            color: tone.main,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            flexShrink: 0,
            cursor: 'pointer',
            '&:hover': { color: tone.onSoft },
          }}
        >
          Resolve <ArrowGlyph />
        </Link>
      </Box>
    </GlassCard>
  );
}
