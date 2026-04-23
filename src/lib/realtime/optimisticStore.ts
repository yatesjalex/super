import type { ActivityEvent } from '@/server/events/types';
import {
  createOptimisticEntry,
  resolveOptimisticAgainstEvent,
  type CreateOptimisticEntryInput,
  type OptimisticConflictDetail,
  type OptimisticEntry,
} from './optimistic';

export type OptimisticStoreEntryInput = CreateOptimisticEntryInput;

export type OptimisticStoreEntryOptions = {
  onRetry?: () => void;
};

export type OptimisticConflictRecord = {
  mutation_id: string;
  offer_id: string;
  details: OptimisticConflictDetail[];
  remote_event: ActivityEvent;
  detected_at: number;
  retry: () => void;
};

export type ResolveOutcome = {
  mutation_id: string;
  resolution: 'match' | 'conflict' | 'unrelated';
};

export type ConflictResolution = 'keep_local' | 'use_remote';

type StoredEntry = OptimisticEntry & { onRetry?: () => void };

export class OptimisticStore {
  private entries = new Map<string, StoredEntry>();
  private conflicts = new Map<string, OptimisticConflictRecord>();
  private listeners = new Set<() => void>();
  private entriesSnapshot: OptimisticEntry[] = [];
  private conflictsSnapshot: OptimisticConflictRecord[] = [];

  add(input: OptimisticStoreEntryInput, options: OptimisticStoreEntryOptions = {}): OptimisticEntry {
    const entry = createOptimisticEntry(input);
    this.entries.set(entry.mutation_id, { ...entry, onRetry: options.onRetry });
    this.notify();
    return entry;
  }

  remove(mutation_id: string): void {
    const existed = this.entries.delete(mutation_id) || this.conflicts.delete(mutation_id);
    if (existed) this.notify();
  }

  resolveEvent(event: ActivityEvent): ResolveOutcome[] {
    const outcomes: ResolveOutcome[] = [];
    let changed = false;
    for (const entry of Array.from(this.entries.values())) {
      // Conflicts are frozen — later events don't silently clear or overwrite
      // them. The user stays in control; the toast only goes away on explicit
      // resolution (keep_local / use_remote).
      if (this.conflicts.has(entry.mutation_id)) {
        outcomes.push({ mutation_id: entry.mutation_id, resolution: 'unrelated' });
        continue;
      }
      const resolution = resolveOptimisticAgainstEvent(entry, event);
      outcomes.push({ mutation_id: entry.mutation_id, resolution: resolution.kind });
      if (resolution.kind === 'match') {
        this.entries.delete(entry.mutation_id);
        changed = true;
      } else if (resolution.kind === 'conflict') {
        this.conflicts.set(entry.mutation_id, {
          mutation_id: entry.mutation_id,
          offer_id: entry.offer_id,
          details: resolution.details,
          remote_event: event,
          detected_at: Date.now(),
          retry: () => entry.onRetry?.(),
        });
        changed = true;
      }
    }
    if (changed) this.notify();
    return outcomes;
  }

  resolveConflict(mutation_id: string, choice: ConflictResolution): void {
    const entry = this.entries.get(mutation_id);
    const conflict = this.conflicts.get(mutation_id);
    if (!entry && !conflict) return;

    this.conflicts.delete(mutation_id);
    if (choice === 'keep_local') {
      const retry = entry?.onRetry ?? conflict?.retry;
      retry?.();
    } else {
      this.entries.delete(mutation_id);
    }
    this.notify();
  }

  getEntries(): OptimisticEntry[] {
    return this.entriesSnapshot;
  }

  getEntriesForOffer(offer_id: string): OptimisticEntry[] {
    return this.entriesSnapshot.filter((entry) => entry.offer_id === offer_id);
  }

  getConflicts(): OptimisticConflictRecord[] {
    return this.conflictsSnapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  reset(): void {
    this.entries.clear();
    this.conflicts.clear();
    this.refreshSnapshots();
    this.notify();
  }

  private notify(): void {
    this.refreshSnapshots();
    for (const listener of this.listeners) listener();
  }

  private refreshSnapshots(): void {
    this.entriesSnapshot = Array.from(this.entries.values(), (entry) => ({
      mutation_id: entry.mutation_id,
      offer_id: entry.offer_id,
      patch: entry.patch,
      created_at: entry.created_at,
    }));
    this.conflictsSnapshot = Array.from(this.conflicts.values());
  }
}

let singleton: OptimisticStore | null = null;

export function getOptimisticStore(): OptimisticStore {
  if (!singleton) {
    singleton = new OptimisticStore();
  }
  return singleton;
}

export function __resetOptimisticStore(): void {
  singleton = new OptimisticStore();
}
