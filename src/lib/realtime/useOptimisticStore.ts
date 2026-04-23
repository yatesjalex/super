'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  getOptimisticStore,
  type ConflictResolution,
  type OptimisticConflictRecord,
  type OptimisticStoreEntryInput,
  type OptimisticStoreEntryOptions,
} from './optimisticStore';
import type { OptimisticEntry } from './optimistic';

export type UseOptimisticStoreResult = {
  entries: OptimisticEntry[];
  conflicts: OptimisticConflictRecord[];
  add: (
    input: OptimisticStoreEntryInput,
    options?: OptimisticStoreEntryOptions,
  ) => OptimisticEntry;
  remove: (mutation_id: string) => void;
  resolve: (mutation_id: string, choice: ConflictResolution) => void;
};

const EMPTY_ENTRIES: readonly OptimisticEntry[] = [];
const EMPTY_CONFLICTS: readonly OptimisticConflictRecord[] = [];

export function useOptimisticStore(): UseOptimisticStoreResult {
  const store = getOptimisticStore();

  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(listener),
    [store],
  );

  const entries = useSyncExternalStore(
    subscribe,
    () => store.getEntries(),
    () => EMPTY_ENTRIES as OptimisticEntry[],
  );
  const conflicts = useSyncExternalStore(
    subscribe,
    () => store.getConflicts(),
    () => EMPTY_CONFLICTS as OptimisticConflictRecord[],
  );

  const add = useCallback(
    (input: OptimisticStoreEntryInput, options?: OptimisticStoreEntryOptions) =>
      store.add(input, options),
    [store],
  );
  const remove = useCallback((mutation_id: string) => store.remove(mutation_id), [store]);
  const resolve = useCallback(
    (mutation_id: string, choice: ConflictResolution) =>
      store.resolveConflict(mutation_id, choice),
    [store],
  );

  return { entries, conflicts, add, remove, resolve };
}
