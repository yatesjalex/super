'use client';

import { useMemo } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import { useOptimisticStore } from '@/lib/realtime/useOptimisticStore';
import type { OptimisticConflictDetail } from '@/lib/realtime/optimistic';

export type ConflictOfferLookup = ReadonlyMap<string, { title: string }>;

type Props = {
  offerLookup?: ConflictOfferLookup;
};

const FIELD_LABELS: Record<OptimisticConflictDetail['field'], string> = {
  user_offer_activity_status: 'Status',
  title: 'Title',
  payout: 'Payout',
  offer_status: 'Offer status',
  _deleted: 'Offer removed',
};

function formatValue(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function ConflictToast({ offerLookup }: Props) {
  const { conflicts, resolve } = useOptimisticStore();
  const active = conflicts[0] ?? null;

  const title = useMemo(() => {
    if (!active) return '';
    const lookup = offerLookup?.get(active.offer_id);
    return lookup?.title ?? 'this offer';
  }, [active, offerLookup]);

  if (!active) return null;

  const detail = active.details[0];
  const body =
    detail?.field === '_deleted'
      ? `Someone removed ${title} while your change was in flight.`
      : `${title} changed under you. ${FIELD_LABELS[detail.field] ?? detail.field}: you had ${formatValue(detail.local_value)}, theirs is ${formatValue(detail.remote_value)}.`;

  return (
    <Snackbar
      open
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      sx={{ maxWidth: 520 }}
      data-testid="conflict-toast"
    >
      <Alert
        severity="warning"
        variant="filled"
        role="alert"
        icon={false}
        sx={{
          alignItems: 'flex-start',
          width: '100%',
          boxShadow: 6,
          '& .MuiAlert-message': { flex: 1, minWidth: 0 },
        }}
        action={
          <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={() => resolve(active.mutation_id, 'use_remote')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Use theirs
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => resolve(active.mutation_id, 'keep_local')}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderColor: 'rgba(255,255,255,0.5)',
              }}
            >
              Keep my change
            </Button>
          </Box>
        }
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Conflicting update
        </Typography>
        <Typography variant="body2">{body}</Typography>
      </Alert>
    </Snackbar>
  );
}
