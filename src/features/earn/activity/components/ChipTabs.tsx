'use client';

import Box from '@mui/material/Box';

type ChipId = 'for_you' | 'activity' | 'offers';

type Props = {
  active: ChipId;
  onChange?: (id: ChipId) => void;
};

const ITEMS: ReadonlyArray<{ id: ChipId; label: string }> = [
  { id: 'for_you', label: 'For you' },
  { id: 'activity', label: 'My Activity' },
  { id: 'offers', label: 'Offers' },
];

function ChipIcon({ id }: { id: ChipId }) {
  const common = {
    width: 14,
    height: 14,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    viewBox: '0 0 24 24',
  };
  if (id === 'for_you') {
    return (
      <Box component="svg" aria-hidden {...common}>
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />
      </Box>
    );
  }
  if (id === 'activity') {
    return (
      <Box component="svg" aria-hidden {...common}>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </Box>
    );
  }
  return (
    <Box component="svg" aria-hidden {...common}>
      <polyline points="20 12 20 22 4 22 4 12" />
      <rect x="2" y="7" width="20" height="5" />
      <line x1="12" y1="22" x2="12" y2="7" />
      <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
      <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
    </Box>
  );
}

export function ChipTabs({ active, onChange }: Props) {
  return (
    <Box role="tablist" sx={{ display: 'flex', gap: 1, mb: 3 }}>
      {ITEMS.map((item) => {
        const isActive = item.id === active;
        return (
          <Box
            key={item.id}
            component="button"
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(item.id)}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 2.25,
              py: 1.25,
              borderRadius: 999,
              border: (theme) =>
                `1px solid ${isActive ? theme.palette.text.primary : theme.palette.divider}`,
              backgroundColor: (theme) =>
                isActive ? theme.palette.text.primary : theme.palette.surface.card,
              color: (theme) =>
                isActive ? theme.palette.background.paper : theme.palette.text.primary,
              fontSize: 14,
              fontWeight: 600,
              fontFamily: 'inherit',
              cursor: 'pointer',
              transition: 'background-color 120ms, color 120ms, border-color 120ms',
            }}
          >
            <ChipIcon id={item.id} />
            {item.label}
          </Box>
        );
      })}
    </Box>
  );
}
