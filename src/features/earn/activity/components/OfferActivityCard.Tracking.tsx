'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ActivityOffer } from '../lib/types';
import { RelativeTimestamp } from './RelativeTimestamp';

export function OfferActivityCardTracking({ offer }: { offer: ActivityOffer }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <Typography variant="body1" sx={{ color: 'text.primary' }}>
        We&rsquo;re verifying your activity. This can take up to 1 hour.
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        <RelativeTimestamp iso={offer.started_at} prefix="Started" />
      </Typography>
    </Box>
  );
}
