'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

type Props = {
  count: number;
  onReview?: () => void;
};

function AlertGlyph() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12" y2="17" />
    </Box>
  );
}

function ArrowGlyph() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 12,
        height: 12,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </Box>
  );
}

export function NeedsAttentionStrip({ count, onReview }: Props) {
  if (count <= 0) return null;
  return (
    <Box
      role="alert"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        p: '14px 18px',
        borderRadius: 2,
        mb: 2.5,
        backgroundColor: (theme) => theme.palette.activity.needs_attention.soft,
        border: (theme) => `1px solid ${theme.palette.activity.needs_attention.border}`,
      }}
    >
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: '10px',
          backgroundColor: (theme) => theme.palette.activity.needs_attention.main,
          color: '#FFFFFF',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <AlertGlyph />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: 14,
            color: (theme) => theme.palette.activity.needs_attention.onSoft,
          }}
        >
          {count} {count === 1 ? 'offer needs' : 'offers need'} your attention
        </Typography>
        <Typography
          sx={{
            fontSize: 13,
            color: (theme) => theme.palette.activity.needs_attention.onSoft,
            opacity: 0.9,
          }}
        >
          We didn&rsquo;t detect activity yet — reopen the app or get help.
        </Typography>
      </Box>
      <Button
        size="small"
        onClick={onReview}
        disabled={!onReview}
        sx={{
          backgroundColor: 'transparent',
          border: (theme) => `1px solid ${theme.palette.activity.needs_attention.border}`,
          color: (theme) => theme.palette.activity.needs_attention.onSoft,
          '&:hover': {
            backgroundColor: 'rgba(232,93,34,0.08)',
          },
        }}
        endIcon={<ArrowGlyph />}
      >
        Review
      </Button>
    </Box>
  );
}
