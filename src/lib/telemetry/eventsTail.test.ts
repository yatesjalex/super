import { describe, expect, it } from 'vitest';
import type { ActivityEvent } from '@/server/events/types';
import { createEventsTailStore } from './eventsTail';

function mockEvent(seq: number): ActivityEvent {
  return {
    seq,
    kind: 'offer_deleted',
    at: new Date(seq * 1000).toISOString(),
    actor: { kind: 'system' },
    offer_id: `offer-${seq}`,
  };
}

describe('createEventsTailStore', () => {
  it('keeps the most recent events in reverse order (newest first)', () => {
    const store = createEventsTailStore(5);
    for (const seq of [1, 2, 3]) store.push(mockEvent(seq));
    const tail = store.getSnapshot();
    expect(tail.map((e) => e.seq)).toEqual([3, 2, 1]);
  });

  it('caps at the configured size', () => {
    const store = createEventsTailStore(3);
    for (const seq of [1, 2, 3, 4, 5]) store.push(mockEvent(seq));
    const tail = store.getSnapshot();
    expect(tail).toHaveLength(3);
    expect(tail.map((e) => e.seq)).toEqual([5, 4, 3]);
  });

  it('drops events with a duplicate seq', () => {
    const store = createEventsTailStore(10);
    store.push(mockEvent(1));
    store.push(mockEvent(2));
    store.push(mockEvent(1));
    expect(store.getSnapshot().map((e) => e.seq)).toEqual([2, 1]);
  });

  it('notifies subscribers on push and reset', () => {
    const store = createEventsTailStore();
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.push(mockEvent(1));
    store.reset();
    unsubscribe();
    store.push(mockEvent(2));
    expect(calls).toBe(2);
  });
});
