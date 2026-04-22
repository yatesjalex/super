'use client';

import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { RelativeTimestamp } from './RelativeTimestamp';

type Props = {
  lastSyncedAt: Date | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
};

function RefreshGlyph({ spinning }: { spinning: boolean }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden
      sx={{
        width: 20,
        height: 20,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        animation: spinning ? 'my-activity-spin 900ms linear infinite' : 'none',
        '@keyframes my-activity-spin': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      }}
    >
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
      <path d="M3 21v-5h5" />
    </Box>
  );
}

export function MyActivityPageHeader({ lastSyncedAt, onRefresh, isRefreshing = false }: Props) {
  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        mb: 3,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Typography variant="h1" component="h1">
          My Activity
        </Typography>
        <IconButton
          aria-label="Refresh activity"
          onClick={onRefresh}
          disabled={!onRefresh || isRefreshing}
          size="medium"
          sx={{
            border: (theme) => `1px solid ${theme.palette.divider}`,
            borderRadius: 2,
          }}
        >
          <RefreshGlyph spinning={isRefreshing} />
        </IconButton>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }} aria-live="polite">
        {isRefreshing ? (
          'Checking for updates…'
        ) : (
          <RelativeTimestamp
            iso={lastSyncedAt ? lastSyncedAt.toISOString() : null}
            prefix="Last updated"
          />
        )}
      </Typography>
    </Box>
  );
}
