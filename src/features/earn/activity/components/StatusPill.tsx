'use client';

import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import type { ActivityStatus } from '../lib/deriveActivityStatus';

const LABELS: Record<ActivityStatus, string> = {
  tracking: 'Tracking',
  in_progress: 'In progress',
  rewarded: 'Rewarded',
  needs_attention: 'Needs attention',
};

export function StatusPill({ status }: { status: ActivityStatus }) {
  const theme = useTheme();
  const tone = theme.palette.activity[status];

  return (
    <Box
      component="span"
      role="status"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.375,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.4,
        color: tone.onSoft,
        backgroundColor: tone.soft,
        border: `1px solid ${tone.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: tone.main,
        }}
      />
      {LABELS[status]}
    </Box>
  );
}
