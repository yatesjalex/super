'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

const PARTNERS = [
  { slug: 'besitos', label: 'Besitos' },
  { slug: 'adgem', label: 'Adgem' },
  { slug: 'mychips', label: 'MyChips' },
] as const;

function PartnerChip({ label }: { label: string }) {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.5,
        borderRadius: 999,
        backgroundColor: (theme) => theme.palette.surface.card,
        border: (theme) => `1px solid ${theme.palette.divider}`,
        fontSize: 13,
        fontWeight: 500,
        color: 'text.primary',
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          backgroundColor: 'primary.light',
          color: 'primary.contrastText',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10,
          fontWeight: 700,
        }}
      >
        {label[0]}
      </Box>
      {label}
    </Box>
  );
}

export function PartnerShelf() {
  return (
    <Box
      component="section"
      aria-label="Partner offers"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        p: 2,
        borderRadius: 3,
        backgroundColor: (theme) => theme.palette.surface.muted,
        border: (theme) => `1px solid ${theme.palette.divider}`,
      }}
    >
      <Typography variant="body2" sx={{ color: 'text.primary', fontWeight: 600 }}>
        Started a partner offer?
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Rewards from these partners show up here once they sync.
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {PARTNERS.map((p) => (
          <PartnerChip key={p.slug} label={p.label} />
        ))}
      </Box>
    </Box>
  );
}
