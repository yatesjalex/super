import { describe, expect, it } from 'vitest';
import { createLatencyStore, summarize } from './histogram';

describe('summarize', () => {
  it('returns zeros for an empty sample array', () => {
    expect(summarize([])).toEqual({ n: 0, p50: 0, p95: 0, p99: 0, last: null, max: 0 });
  });

  it('returns the single value for a one-element array', () => {
    expect(summarize([42])).toEqual({ n: 1, p50: 42, p95: 42, p99: 42, last: 42, max: 42 });
  });

  it('computes p50, p95, and p99 across a range of samples', () => {
    const samples = Array.from({ length: 100 }, (_, i) => i + 1);
    const result = summarize(samples);
    expect(result.n).toBe(100);
    expect(result.p50).toBeCloseTo(50.5, 5);
    expect(result.p95).toBeCloseTo(95.05, 5);
    expect(result.p99).toBeCloseTo(99.01, 5);
    expect(result.max).toBe(100);
    expect(result.last).toBe(100);
  });

  it('is stable under unsorted input (does not mutate)', () => {
    const input = [5, 2, 9, 1, 7];
    const copy = [...input];
    const result = summarize(input);
    expect(input).toEqual(copy);
    expect(result.p50).toBe(5);
    expect(result.max).toBe(9);
  });
});

describe('createLatencyStore', () => {
  it('records samples and produces a snapshot per procedure', () => {
    const store = createLatencyStore();
    store.record('proc.a', 10);
    store.record('proc.a', 20);
    store.record('proc.b', 100);

    const snap = store.getSnapshot();
    expect(Object.keys(snap).sort()).toEqual(['proc.a', 'proc.b']);
    expect(snap['proc.a'].n).toBe(2);
    expect(snap['proc.a'].last).toBe(20);
    expect(snap['proc.b'].n).toBe(1);
    expect(snap['proc.b'].p95).toBe(100);
  });

  it('caps samples per procedure to the configured window', () => {
    const store = createLatencyStore(3);
    store.record('p', 1);
    store.record('p', 2);
    store.record('p', 3);
    store.record('p', 4);
    const snap = store.getSnapshot();
    expect(snap.p.n).toBe(3);
    expect(snap.p.last).toBe(4);
    expect(snap.p.max).toBe(4);
  });

  it('ignores invalid samples silently', () => {
    const store = createLatencyStore();
    store.record('p', Number.NaN);
    store.record('p', -5);
    store.record('p', Infinity);
    expect(store.getSnapshot()).toEqual({});
  });

  it('notifies subscribers on record and reset', () => {
    const store = createLatencyStore();
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.record('p', 10);
    store.record('p', 20);
    store.reset();
    unsubscribe();
    store.record('p', 30);
    expect(calls).toBe(3);
  });

  it('reset empties the snapshot', () => {
    const store = createLatencyStore();
    store.record('p', 10);
    store.reset();
    expect(store.getSnapshot()).toEqual({});
  });
});
