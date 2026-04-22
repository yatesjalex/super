'use client';

import { useCallback, type KeyboardEvent } from 'react';
import Box from '@mui/material/Box';

type Props = {
  children: React.ReactNode;
  soft?: boolean;
  padding?: number | string;
  onClick?: () => void;
  ariaLabel?: string;
  overflowHidden?: boolean;
};

// Glass Lite card wrapper — used for every section card. The interactive
// variant uses a div with role="button" + keyboard handling rather than a
// native <button> so nested <a> links (e.g. Resolve) remain valid HTML.
export function GlassCard({
  children,
  soft = false,
  padding = 18,
  onClick,
  ariaLabel,
  overflowHidden = false,
}: Props) {
  const interactive = typeof onClick === 'function';

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!interactive) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick?.();
      }
    },
    [interactive, onClick],
  );

  return (
    <Box
      onClick={onClick}
      onKeyDown={interactive ? handleKeyDown : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      sx={{
        display: 'block',
        textAlign: 'left',
        width: '100%',
        p: typeof padding === 'number' ? `${padding}px` : padding,
        borderRadius: '20px',
        border: (theme) => `1px solid ${theme.palette.glass.cardBorder}`,
        background: (theme) =>
          soft ? theme.palette.glass.cardBgSoft : theme.palette.glass.cardBg,
        boxShadow: (theme) =>
          soft
            ? '0 1px 0 rgba(255,255,255,0.9) inset, 0 8px 20px -8px rgba(236,30,121,0.10)'
            : theme.palette.glass.cardShadow,
        backdropFilter: 'blur(18px) saturate(1.25)',
        WebkitBackdropFilter: 'blur(18px) saturate(1.25)',
        transition:
          'transform 200ms cubic-bezier(.2,.8,.2,1), box-shadow 200ms, background 200ms',
        cursor: interactive ? 'pointer' : 'default',
        overflow: overflowHidden ? 'hidden' : 'visible',
        '&:hover': interactive
          ? {
              transform: 'translateY(-3px)',
              boxShadow: (theme) => theme.palette.glass.cardShadowHover,
            }
          : undefined,
        '&:focus-visible': interactive
          ? {
              outline: (theme) => `2px solid ${theme.palette.brand.magenta}`,
              outlineOffset: 2,
            }
          : undefined,
      }}
    >
      {children}
    </Box>
  );
}
