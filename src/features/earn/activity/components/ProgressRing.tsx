'use client';

import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';

type Props = {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trigger?: number;
  duration?: number;
};

export function ProgressRing({
  percent,
  size = 130,
  strokeWidth = 10,
  trigger = 0,
  duration = 1100,
}: Props) {
  const radius = (size - strokeWidth - 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const [animated, setAnimated] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const target = Math.max(0, Math.min(100, percent));

    const tick = (now: number) => {
      // Clamp both ends: jsdom's requestAnimationFrame timestamp and the
      // `performance.now()` captured above can come from slightly different
      // clock origins, so the first frame can land with `now < start` under
      // CI jitter. Without the lower clamp, cubic easing on a negative `t`
      // renders wildly negative percentages before the animation settles.
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimated(target * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [trigger, percent, duration]);

  const offset = circumference * (1 - animated / 100);

  return (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
      }}
      aria-hidden
    >
      <Box
        component="svg"
        width={size}
        height={size}
        sx={{ display: 'block' }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#FFFFFF"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Box>
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#FFFFFF',
          fontFamily: 'var(--font-poppins), system-ui, sans-serif',
        }}
      >
        <Box sx={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1 }}>
          {Math.round(animated)}%
        </Box>
        <Box
          sx={{
            fontSize: 10,
            opacity: 0.85,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            mt: 0.25,
          }}
        >
          Earned
        </Box>
      </Box>
    </Box>
  );
}
