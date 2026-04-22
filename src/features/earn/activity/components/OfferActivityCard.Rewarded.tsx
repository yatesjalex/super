'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ActivityOffer } from '../lib/types';
import { RelativeTimestamp } from './RelativeTimestamp';

export function OfferActivityCardRewarded({ offer }: { offer: ActivityOffer }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Typography variant="body1" sx={{ color: 'text.primary', fontWeight: 500 }}>
        Earned ${offer.payout}
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {offer.last_completed_at ? (
          <RelativeTimestamp iso={offer.last_completed_at} prefix="Completed" />
        ) : (
          'Completed'
        )}
      </Typography>
    </Box>
  );
}
