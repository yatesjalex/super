import { onAppend } from './log';
import type { ActivityEvent } from './types';

type Handler = (event: ActivityEvent) => void;

type BroadcasterState = {
  target: EventTarget;
  wired: boolean;
};

const EVENT_NAME = 'activity-event';
const GLOBAL_KEY = Symbol.for('super.activity.events.broadcaster');

type GlobalWithBroadcaster = typeof globalThis & { [GLOBAL_KEY]?: BroadcasterState };

function getState(): BroadcasterState {
  const g = globalThis as GlobalWithBroadcaster;
  let existing = g[GLOBAL_KEY];
  if (!existing) {
    existing = { target: new EventTarget(), wired: false };
    g[GLOBAL_KEY] = existing;
  }
  return existing;
}

function ensureWired(): void {
  const state = getState();
  if (state.wired) return;
  state.wired = true;
  onAppend((event) => {
    broadcast(event);
  });
}

export function broadcast(event: ActivityEvent): void {
  getState().target.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: event }));
}

export function subscribe(handler: Handler): () => void {
  ensureWired();
  const { target } = getState();
  const wrapped = (e: Event) => handler((e as CustomEvent<ActivityEvent>).detail);
  target.addEventListener(EVENT_NAME, wrapped);
  return () => {
    target.removeEventListener(EVENT_NAME, wrapped);
  };
}
