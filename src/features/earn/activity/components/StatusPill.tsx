'use client';

import { motion } from 'motion/react';
import { useTheme } from '@mui/material/styles';
import { STATUS_SPRING } from '@/lib/motion/constants';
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
    <motion.span
      role="status"
      layout
      initial={false}
      animate={{
        backgroundColor: tone.soft,
        color: tone.onSoft,
        borderColor: tone.border,
      }}
      transition={STATUS_SPRING}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        paddingInline: 10,
        paddingBlock: 3,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.4,
        borderStyle: 'solid',
        borderWidth: 1,
        whiteSpace: 'nowrap',
      }}
    >
      <motion.span
        aria-hidden
        animate={{ backgroundColor: tone.main }}
        transition={STATUS_SPRING}
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          display: 'inline-block',
        }}
      />
      {LABELS[status]}
    </motion.span>
  );
}
