'use client';

import { Children, useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';

type Props = {
  children: React.ReactNode;
  itemMinWidth?: number;
  gap?: number;
};

function ArrowGlyph({ direction }: { direction: 'left' | 'right' }) {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      {direction === 'right' ? (
        <>
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </>
      ) : (
        <>
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </>
      )}
    </Box>
  );
}

export function ScrollRail({ children, itemMinWidth = 280, gap = 14 }: Props) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 2);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    update();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update]);

  const step = useCallback(
    (dir: -1 | 1) => {
      const el = scrollRef.current;
      if (!el) return;
      const first = el.querySelector<HTMLElement>('[data-rail-item]');
      const width = first ? first.getBoundingClientRect().width + gap : el.clientWidth * 0.8;
      el.scrollBy({ left: dir * width, behavior: 'smooth' });
    },
    [gap],
  );

  const buttonSx = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 40,
    height: 40,
    borderRadius: '50%',
    backgroundColor: (theme: { palette: { surface: { card: string } } }) =>
      theme.palette.surface.card,
    border: (theme: { palette: { divider: string } }) =>
      `1px solid ${theme.palette.divider}`,
    color: 'text.primary',
    boxShadow: '0 4px 12px rgba(16,24,40,0.12), 0 1px 3px rgba(16,24,40,0.08)',
    zIndex: 2,
    '&:hover': {
      backgroundColor: (theme: { palette: { surface: { card: string } } }) =>
        theme.palette.surface.card,
      boxShadow: '0 6px 16px rgba(16,24,40,0.16), 0 2px 4px rgba(16,24,40,0.10)',
    },
    '&.Mui-disabled': { color: 'text.primary' },
  } as const;

  const childArray = Children.toArray(children);

  return (
    <Box sx={{ position: 'relative' }}>
      <Box
        ref={scrollRef}
        sx={{
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: `minmax(${itemMinWidth}px, 1fr)`,
          gap: `${gap}px`,
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          scrollBehavior: 'smooth',
          pb: 0.5,
          // Hide the scrollbar — arrows are the affordance.
          '&::-webkit-scrollbar': { display: 'none' },
          scrollbarWidth: 'none',
        }}
      >
        {childArray.map((child, i) => (
          <Box key={i} data-rail-item sx={{ scrollSnapAlign: 'start', minWidth: 0 }}>
            {child}
          </Box>
        ))}
      </Box>
      {canLeft && (
        <IconButton
          aria-label="Scroll left"
          onClick={() => step(-1)}
          sx={{ ...buttonSx, left: -14 }}
        >
          <ArrowGlyph direction="left" />
        </IconButton>
      )}
      {canRight && (
        <IconButton
          aria-label="Scroll right"
          onClick={() => step(1)}
          sx={{ ...buttonSx, right: -14 }}
        >
          <ArrowGlyph direction="right" />
        </IconButton>
      )}
    </Box>
  );
}
