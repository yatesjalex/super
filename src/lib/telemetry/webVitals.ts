'use client';

import type { Metric } from 'web-vitals';

export type VitalName = 'LCP' | 'INP' | 'CLS';

export type VitalSample = {
  name: VitalName;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  at: number;
};

export type VitalsSnapshot = Partial<Record<VitalName, VitalSample>>;

type Listener = () => void;

type VitalsStore = {
  record: (metric: Metric) => void;
  getSnapshot: () => VitalsSnapshot;
  subscribe: (listener: Listener) => () => void;
};

const TRACKED: ReadonlySet<VitalName> = new Set(['LCP', 'INP', 'CLS']);

export function createVitalsStore(): VitalsStore {
  let snapshot: VitalsSnapshot = {};
  const listeners = new Set<Listener>();

  return {
    record(metric) {
      if (!TRACKED.has(metric.name as VitalName)) return;
      snapshot = {
        ...snapshot,
        [metric.name]: {
          name: metric.name as VitalName,
          value: metric.value,
          rating: metric.rating,
          at: Date.now(),
        },
      };
      for (const listener of listeners) listener();
    },
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const vitalsStore = createVitalsStore();

let observersStarted = false;

export async function startVitalsObservers(): Promise<void> {
  if (observersStarted) return;
  if (typeof window === 'undefined') return;
  observersStarted = true;
  const { onLCP, onINP, onCLS } = await import('web-vitals');
  const report = (metric: Metric) => vitalsStore.record(metric);
  onLCP(report);
  onINP(report);
  onCLS(report);
}

export function formatVitalValue(name: VitalName, value: number): string {
  if (name === 'CLS') return value.toFixed(3);
  return `${Math.round(value)} ms`;
}

export function colorForRating(rating: VitalSample['rating']): string {
  switch (rating) {
    case 'good':
      return '#16a34a';
    case 'needs-improvement':
      return '#d97706';
    case 'poor':
      return '#dc2626';
  }
}
