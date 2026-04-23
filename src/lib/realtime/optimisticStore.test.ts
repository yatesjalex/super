import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OptimisticStore,
  type OptimisticStoreEntryInput,
} from './optimisticStore';
import type { ActivityEvent } from '@/server/events/types';

const OFFER_ID = 'offer-1';
const NOW = new Date('2026-04-22T00:00:00.000Z');

function entryInput(
  overrides: Partial<OptimisticStoreEntryInput> = {},
): OptimisticStoreEntryInput {
  return {
    offer_id: OFFER_ID,
    patch: { user_offer_activity_status: 'IN_PROGRESS' },
    mutation_id: 'mut-1',
    ...overrides,
  };
}

function statusEvent(
  to: string,
  offer_id: string = OFFER_ID,
  seq = 10,
): ActivityEvent {
  return {
    seq,
    at: NOW.toISOString(),
    kind: 'activity_status_changed',
    actor: { kind: 'partner', slug: 'demo' },
    offer_id,
    from: 'RETRY',
    to,
    reason: null,
  };
}

describe('OptimisticStore', () => {
  let store: OptimisticStore;

  beforeEach(() => {
    store = new OptimisticStore();
  });

  it('tracks entries until removed', () => {
    store.add(entryInput());
    expect(store.getEntries()).toHaveLength(1);
    expect(store.getEntriesForOffer(OFFER_ID)).toHaveLength(1);
    store.remove('mut-1');
    expect(store.getEntries()).toHaveLength(0);
  });

  it('clears an entry when resolveEvent sees a matching event', () => {
    store.add(entryInput());
    const outcomes = store.resolveEvent(statusEvent('IN_PROGRESS'));
    expect(outcomes).toEqual([{ mutation_id: 'mut-1', resolution: 'match' }]);
    expect(store.getEntries()).toHaveLength(0);
  });

  it('records a conflict when resolveEvent sees a conflicting event', () => {
    store.add(entryInput());
    const outcomes = store.resolveEvent(statusEvent('COMPLETED'));
    expect(outcomes[0].resolution).toBe('conflict');
    expect(store.getEntries()).toHaveLength(1);
    const conflicts = store.getConflicts();
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].mutation_id).toBe('mut-1');
    expect(conflicts[0].details[0].field).toBe('user_offer_activity_status');
    expect(conflicts[0].remote_event.kind).toBe('activity_status_changed');
  });

  it('leaves unrelated entries alone', () => {
    store.add(entryInput());
    const outcomes = store.resolveEvent(statusEvent('IN_PROGRESS', 'another-offer'));
    expect(outcomes).toEqual([{ mutation_id: 'mut-1', resolution: 'unrelated' }]);
    expect(store.getConflicts()).toHaveLength(0);
    expect(store.getEntries()).toHaveLength(1);
  });

  it('notifies subscribers after add, resolveEvent, and remove', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.add(entryInput());
    store.resolveEvent(statusEvent('COMPLETED'));
    store.remove('mut-1');
    unsubscribe();
    store.add(entryInput({ mutation_id: 'mut-2' }));
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('exposes the retry callback that was registered with the entry', () => {
    const onRetry = vi.fn();
    store.add(entryInput(), { onRetry });
    const conflict = store.resolveEvent(statusEvent('COMPLETED'))[0];
    expect(conflict.resolution).toBe('conflict');
    const [record] = store.getConflicts();
    record.retry();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('resolveConflictKeepLocal re-fires retry and preserves the entry', () => {
    const onRetry = vi.fn();
    store.add(entryInput(), { onRetry });
    store.resolveEvent(statusEvent('COMPLETED'));
    store.resolveConflict('mut-1', 'keep_local');
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(store.getConflicts()).toHaveLength(0);
    expect(store.getEntries()).toHaveLength(1);
  });

  it('resolveConflictUseRemote drops the entry and clears the conflict', () => {
    store.add(entryInput());
    store.resolveEvent(statusEvent('COMPLETED'));
    store.resolveConflict('mut-1', 'use_remote');
    expect(store.getConflicts()).toHaveLength(0);
    expect(store.getEntries()).toHaveLength(0);
  });

  it('is a no-op when resolveConflict is called with an unknown mutation_id', () => {
    store.add(entryInput());
    store.resolveConflict('nope', 'use_remote');
    expect(store.getEntries()).toHaveLength(1);
  });

  it('freezes a conflict so later events (even matches) do not clear it', () => {
    store.add(entryInput());
    store.resolveEvent(statusEvent('COMPLETED')); // conflict
    const matchOutcomes = store.resolveEvent(statusEvent('IN_PROGRESS'));
    expect(matchOutcomes).toEqual([{ mutation_id: 'mut-1', resolution: 'unrelated' }]);
    expect(store.getConflicts()).toHaveLength(1);
    expect(store.getEntries()).toHaveLength(1);
  });
});
