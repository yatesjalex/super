'use client';

import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';

type Props = {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  trigger?: number;
};

export function AnimatedNumber({
  value,
  duration = 900,
  decimals = 0,
  prefix = '',
  suffix = '',
  trigger = 0,
}: Props) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const target = Number.isFinite(value) ? value : 0;

    // Sample the clock inside the tick instead of trusting the RAF-provided
    // `now`. jsdom's RAF timestamp can come from a different clock origin
    // than `performance.now()`, so mixing the two yields either negative
    // easing (renders wild negatives) or a delta that never grows (stuck at
    // 0). Reading `performance.now()` each tick guarantees a monotonic,
    // same-origin delta.
    const tick = () => {
      const now = performance.now();
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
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
  }, [trigger, value, duration]);

  const text =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <Box component="span">
      {prefix}
      {text}
      {suffix}
    </Box>
  );
}
