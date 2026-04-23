'use client';

import LinearProgress from '@mui/material/LinearProgress';
import { useReducedMotion } from 'motion/react';
import { PROGRESS_TWEEN_MS } from '@/lib/motion/constants';

type Props = {
  percent: number;
  color: string;
  ariaLabel?: string;
};

export function MilestoneProgress({
  percent,
  color,
  ariaLabel = 'Milestone progress',
}: Props) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const duration = reduced ? 0 : PROGRESS_TWEEN_MS;

  return (
    <LinearProgress
      variant="determinate"
      value={clamped}
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      sx={{
        '& .MuiLinearProgress-bar': {
          backgroundColor: color,
          // MUI's default bar transition is `transform .4s linear`; we swap to
          // ease-out to sell the "just happened" beat called for in v2 Phase 4.
          transition: `transform ${duration}ms cubic-bezier(0, 0, 0.2, 1)`,
        },
      }}
    />
  );
}
