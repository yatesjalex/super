'use client';

import { useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import { formatRelative } from '../lib/formatRelative';

const TICK_MS = 30_000;

const listeners = new Set<() => void>();
let intervalId: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (intervalId === null) {
    intervalId = setInterval(() => {
      for (const l of listeners) l();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}

function getSnapshot(): number {
  return Math.floor(Date.now() / TICK_MS);
}

function getServerSnapshot(): number {
  return 0;
}

type Props = {
  iso: string | null | undefined;
  prefix?: string;
  className?: string;
};

export function RelativeTimestamp({ iso, prefix, className }: Props) {
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const label = formatRelative(iso);

  return (
    <Box component="span" className={className}>
      {prefix ? `${prefix} ${label}` : label}
    </Box>
  );
}
