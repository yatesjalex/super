'use client';

import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';

type Props = {
  completed: number;
  total: number;
  earnedCents: number;
  totalCents: number;
};

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function MilestoneProgress({ completed, total, earnedCents, totalCents }: Props) {
  const theme = useTheme();
  const tone = theme.palette.activity.in_progress;
  const percent = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 1,
        }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {completed} / {total} missions · {formatUsd(earnedCents)} / {formatUsd(totalCents)} earned
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: tone.onSoft, fontWeight: 600 }}
          aria-hidden
        >
          {percent}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={percent}
        aria-label="Milestone progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        sx={{
          '& .MuiLinearProgress-bar': { backgroundColor: tone.main },
        }}
      />
    </Box>
  );
}
