export const PROCEDURE_LABELS = [
  'deals.getActivityOfferPlacements',
  'deals.createActivityOfferPlacement',
  'deals.updateActivityOfferPlacement',
  'deals.deleteActivityOfferPlacement',
  'deals.investigateOffer',
  'deals.getActivityEvents',
  'deals.simulatePartnerWebhook',
] as const;

export type ProcedureLabel = (typeof PROCEDURE_LABELS)[number];

export type LatencySummary = {
  n: number;
  p50: number;
  p95: number;
  p99: number;
  last: number | null;
  max: number;
};

export type LatencySnapshot = Record<string, LatencySummary>;

const MAX_SAMPLES_PER_PROCEDURE = 200;

export function summarize(samples: readonly number[]): LatencySummary {
  const n = samples.length;
  if (n === 0) {
    return { n: 0, p50: 0, p95: 0, p99: 0, last: null, max: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const last = samples[samples.length - 1];
  return {
    n,
    p50: percentile(sorted, 0.5),
    p95: percentile(sorted, 0.95),
    p99: percentile(sorted, 0.99),
    last,
    max: sorted[sorted.length - 1],
  };
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const rank = p * (sorted.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sorted[lo];
  const weight = rank - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

type Listener = () => void;

type LatencyStore = {
  record: (procedure: string, ms: number) => void;
  reset: () => void;
  getSnapshot: () => LatencySnapshot;
  subscribe: (listener: Listener) => () => void;
};

export function createLatencyStore(
  maxSamples = MAX_SAMPLES_PER_PROCEDURE,
): LatencyStore {
  const samplesByProcedure = new Map<string, number[]>();
  let snapshot: LatencySnapshot = {};
  const listeners = new Set<Listener>();

  const rebuildSnapshot = () => {
    const next: LatencySnapshot = {};
    for (const [procedure, samples] of samplesByProcedure) {
      next[procedure] = summarize(samples);
    }
    snapshot = next;
  };

  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    record(procedure, ms) {
      if (!Number.isFinite(ms) || ms < 0) return;
      const existing = samplesByProcedure.get(procedure);
      if (existing) {
        existing.push(ms);
        if (existing.length > maxSamples) existing.shift();
      } else {
        samplesByProcedure.set(procedure, [ms]);
      }
      rebuildSnapshot();
      notify();
    },
    reset() {
      samplesByProcedure.clear();
      rebuildSnapshot();
      notify();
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

export const latencyStore = createLatencyStore();
