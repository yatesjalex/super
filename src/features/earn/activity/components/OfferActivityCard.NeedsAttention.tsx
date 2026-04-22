'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import { useTheme } from '@mui/material/styles';
import type { ActivityOffer } from '../lib/types';
import { RelativeTimestamp } from './RelativeTimestamp';

type Props = {
  offer: ActivityOffer;
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
};

export function OfferActivityCardNeedsAttention({
  offer,
  onSupportClick,
  onTryAgainClick,
}: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity.needs_attention;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="body1" sx={{ color: 'text.primary' }}>
        We didn&rsquo;t detect your activity yet. Try reopening the app, or get help.
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        <RelativeTimestamp iso={offer.started_at} prefix="Started" />
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Button
          variant="contained"
          size="small"
          onClick={() => onSupportClick?.(offer)}
          sx={{
            backgroundColor: tone.main,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: tone.onSoft },
          }}
        >
          Get support
        </Button>
        <Link
          href={offer.redirect_url}
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
          onClick={() => onTryAgainClick?.(offer)}
          sx={{
            fontSize: 14,
            fontWeight: 600,
            color: tone.onSoft,
          }}
        >
          Try again
        </Link>
      </Box>
    </Box>
  );
}
