import { onAppend } from './log';
import type { ActivityEvent } from './types';

type Handler = (event: ActivityEvent) => void;

const target: EventTarget = new EventTarget();
const EVENT_NAME = 'activity-event';

let wired = false;

function ensureWired(): void {
  if (wired) return;
  wired = true;
  onAppend((event) => {
    broadcast(event);
  });
}

export function broadcast(event: ActivityEvent): void {
  target.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: event }));
}

export function subscribe(handler: Handler): () => void {
  ensureWired();
  const wrapped = (e: Event) => handler((e as CustomEvent<ActivityEvent>).detail);
  target.addEventListener(EVENT_NAME, wrapped);
  return () => {
    target.removeEventListener(EVENT_NAME, wrapped);
  };
}
