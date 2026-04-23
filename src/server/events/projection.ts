import type { ActivityEvent, OfferSnapshot } from './types';

function cloneSnapshot(snapshot: OfferSnapshot): OfferSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as OfferSnapshot;
}

function applyEvent(
  current: OfferSnapshot | null,
  event: ActivityEvent,
): OfferSnapshot | null {
  switch (event.kind) {
    case 'offer_created':
      return cloneSnapshot(event.payload);
    case 'offer_updated':
      if (current === null) return null;
      return { ...current, ...event.patch };
    case 'offer_deleted':
      return null;
    case 'activity_status_changed':
      if (current === null) return null;
      return {
        ...current,
        user_offer_activity: { ...current.user_offer_activity, status: event.to },
      };
    case 'partner_webhook_received':
    case 'event_milestone_completed':
    case 'investigation_completed':
      return current;
  }
}

export function projectOfferFromEvents(
  events: readonly ActivityEvent[],
): OfferSnapshot | null {
  let snapshot: OfferSnapshot | null = null;
  for (const event of events) {
    snapshot = applyEvent(snapshot, event);
  }
  return snapshot;
}
