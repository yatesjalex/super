'use client';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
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
  onInvestigateClick?: (offer: ActivityOffer) => void;
};

// Single-line layout: icon, title, reason (with orange dot), "Resolve →" button.
// Resolve fires onTryAgainClick so the page can route the action (demo routes
// it to the Coming Soon modal since offer.redirect_url doesn't resolve here).
export function OfferActivityCardNeedsAttention({
  offer,
  onSupportClick,
  onTryAgainClick,
  onInvestigateClick,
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
          {onInvestigateClick && (
            <ButtonBase
              onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
                event.stopPropagation();
                onInvestigateClick(offer);
              }}
              disableRipple
              sx={{
                mt: 0.75,
                fontSize: 12,
                fontWeight: 500,
                color: 'text.secondary',
                textDecoration: 'underline',
                textUnderlineOffset: 2,
                cursor: 'pointer',
                borderRadius: 4,
                px: 0,
                py: 0,
                transition: 'color 120ms',
                '&:hover': { color: 'text.primary' },
                '&:focus-visible': {
                  outline: `2px solid ${tone.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              Why is this stuck?
            </ButtonBase>
          )}
        </Box>
        <ButtonBase
          onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            onTryAgainClick?.(offer);
          }}
          disableRipple
          sx={{
            fontSize: 13,
            fontWeight: 600,
            color: tone.main,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            flexShrink: 0,
            cursor: 'pointer',
            borderRadius: 999,
            px: 0.75,
            py: 0.25,
            transition: 'color 120ms',
            '&:hover': { color: tone.onSoft },
            '&:focus-visible': {
              outline: `2px solid ${tone.main}`,
              outlineOffset: 2,
            },
          }}
        >
          Resolve <ArrowGlyph />
        </ButtonBase>
      </Box>
    </GlassCard>
  );
}
