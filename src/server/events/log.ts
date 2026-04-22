import type { ActivityEvent, ActivityEventInput } from './types';

let events: ActivityEvent[] = [];
let seq = 0;

export function appendEvent(input: ActivityEventInput): ActivityEvent {
  seq += 1;
  const at = input.at ?? new Date().toISOString();
  const event = { ...input, seq, at } as ActivityEvent;
  events.push(event);
  return event;
}

export function getAllEvents(): readonly ActivityEvent[] {
  return events;
}

export function getEventsSince(sinceSeq: number): ActivityEvent[] {
  return events.filter((event) => event.seq > sinceSeq);
}

export function getEventsForOffer(offerId: string): ActivityEvent[] {
  return events.filter((event) => event.offer_id === offerId);
}

export function getLatestSeq(): number {
  return seq;
}

export function __resetActivityEventLog(): void {
  events = [];
  seq = 0;
}
