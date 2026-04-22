'use client';

import Box from '@mui/material/Box';
import { tileColorForId, tileLetterForTitle } from '../lib/tileColor';

type Props = {
  id: string;
  title: string;
  size?: number;
  rounded?: number;
};

export function OfferTile({ id, title, size = 48, rounded = 12 }: Props) {
  const { bg, fg } = tileColorForId(id);
  const letter = tileLetterForTitle(title);
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: `${rounded}px`,
        backgroundColor: bg,
        color: fg,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-poppins), system-ui, sans-serif',
        fontWeight: 800,
        fontSize: size * 0.45,
        flexShrink: 0,
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.04)',
      }}
    >
      {letter}
    </Box>
  );
}
