import type { ActivityEvent } from '@/server/events/types';

export type EventsTailSnapshot = readonly ActivityEvent[];

type Listener = () => void;

type EventsTailStore = {
  push: (event: ActivityEvent) => void;
  reset: () => void;
  getSnapshot: () => EventsTailSnapshot;
  subscribe: (listener: Listener) => () => void;
};

const DEFAULT_TAIL_SIZE = 20;

export function createEventsTailStore(size = DEFAULT_TAIL_SIZE): EventsTailStore {
  let tail: ActivityEvent[] = [];
  const listeners = new Set<Listener>();
  const seenSeqs = new Set<number>();

  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    push(event) {
      if (seenSeqs.has(event.seq)) return;
      seenSeqs.add(event.seq);
      tail = [event, ...tail].slice(0, size);
      if (seenSeqs.size > size * 4) {
        const keep = new Set(tail.map((e) => e.seq));
        for (const seq of seenSeqs) {
          if (!keep.has(seq)) seenSeqs.delete(seq);
        }
      }
      notify();
    },
    reset() {
      tail = [];
      seenSeqs.clear();
      notify();
    },
    getSnapshot() {
      return tail;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const eventsTailStore = createEventsTailStore();
