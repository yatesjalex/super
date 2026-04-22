'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import type { ActivityStatus } from '../lib/deriveActivityStatus';
import type { ActivityOffer } from '../lib/types';

export type AdaSupportPayload = {
  offer: ActivityOffer;
  derivedStatus: ActivityStatus;
};

type Props = {
  open: boolean;
  payload: AdaSupportPayload | null;
  onClose: () => void;
  // Fired when the primary "Continue in chat" action is taken. Lets the parent
  // route the intent (e.g., open a "Coming soon" modal in the demo) instead of
  // just dismissing the dialog. Falls back to onClose when not provided.
  onContinue?: () => void;
};

export function AdaSupportMock({ open, payload, onClose, onContinue }: Props) {
  const handleContinue = onContinue ?? onClose;
  const serialized = payload
    ? JSON.stringify(
        {
          offerId: payload.offer.id,
          title: payload.offer.title,
          partner_slug: payload.offer.partner_slug,
          derived_status: payload.derivedStatus,
        },
        null,
        2,
      )
    : '';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="ada-support-mock-title"
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id="ada-support-mock-title" sx={{ pb: 1 }}>
        <Typography
          component="span"
          variant="overline"
          sx={{
            display: 'block',
            color: 'text.secondary',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
          }}
        >
          Ada support (demo stub)
        </Typography>
        <Typography component="span" variant="h3" sx={{ display: 'block', mt: 0.5 }}>
          How can we help?
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
          This is the context we&rsquo;d hand off to Ada in a real integration.
        </Typography>
        <Box
          component="pre"
          aria-label="Ada support payload"
          sx={(theme) => ({
            m: 0,
            p: 1.5,
            backgroundColor: theme.palette.surface.muted,
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 1.5,
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
            fontSize: 12,
            lineHeight: 1.5,
            overflowX: 'auto',
            color: 'text.primary',
            whiteSpace: 'pre',
          })}
        >
          {serialized}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleContinue} variant="contained">
          Continue in chat →
        </Button>
      </DialogActions>
    </Dialog>
  );
}
