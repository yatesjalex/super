'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';

type Props = {
  open: boolean;
  feature: string | null;
  onClose: () => void;
};

function BoltGlyph() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 32 32"
      sx={{
        width: 28,
        height: 28,
        fill: '#FFFFFF',
        filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.15))',
      }}
    >
      <path d="M18 3 L8 17 L14 17 L13 29 L24 13 L17 13 Z" />
    </Box>
  );
}

export function ComingSoonModal({ open, feature, onClose }: Props) {
  const label = feature ?? 'This';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="coming-soon-title"
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          overflow: 'hidden',
          boxShadow:
            '0 24px 64px -16px rgba(236,30,121,0.35), 0 12px 32px rgba(124,58,237,0.2)',
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          px: 3,
          pt: 3.5,
          pb: 3,
          color: '#FFFFFF',
          textAlign: 'center',
          overflow: 'hidden',
          background: (theme) =>
            `radial-gradient(circle at 85% 20%, #F472B6 0%, ${theme.palette.brand.magenta} 55%, ${theme.palette.brand.magentaDark} 100%)`,
        }}
      >
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            right: -40,
            top: -40,
            width: 160,
            height: 160,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.2)',
          }}
        />
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            right: -80,
            top: -80,
            width: 220,
            height: 220,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        />
        <Box
          sx={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            borderRadius: '50%',
            backgroundColor: 'rgba(255,255,255,0.18)',
            border: '1px solid rgba(255,255,255,0.3)',
            mb: 1.5,
          }}
        >
          <BoltGlyph />
        </Box>
        <Typography
          id="coming-soon-title"
          component="h2"
          sx={{
            position: 'relative',
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            lineHeight: 1.15,
          }}
        >
          Coming in v2
        </Typography>
        <Typography
          sx={{
            position: 'relative',
            fontSize: 14,
            mt: 1,
            opacity: 0.92,
            lineHeight: 1.5,
          }}
        >
          <Box component="strong" sx={{ fontWeight: 700 }}>
            {label}
          </Box>{' '}
          isn&rsquo;t wired up in this demo yet. We&rsquo;ll ship it in the next
          iteration.
        </Typography>
      </Box>
      <Box sx={{ p: 2.25, display: 'flex', justifyContent: 'center' }}>
        <Button
          onClick={onClose}
          variant="contained"
          fullWidth
          sx={{
            py: 1.25,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          Got it
        </Button>
      </Box>
    </Dialog>
  );
}
