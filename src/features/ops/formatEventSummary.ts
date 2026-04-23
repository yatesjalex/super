import type { ActivityEvent, Actor } from '@/server/events/types';

export function formatActor(actor: Actor): string {
  switch (actor.kind) {
    case 'user':
      return `user:${actor.id}`;
    case 'partner':
      return `partner:${actor.slug}`;
    case 'ops':
      return `ops:${actor.id}`;
    case 'system':
      return 'system';
  }
}

export function formatEventSummary(event: ActivityEvent): string {
  switch (event.kind) {
    case 'offer_created':
      return `created "${event.payload.title}"`;
    case 'offer_updated':
      return 'updated offer';
    case 'offer_deleted':
      return 'deleted offer';
    case 'activity_status_changed': {
      const from = event.from ?? 'null';
      const to = event.to ?? 'null';
      return `status ${from} -> ${to}`;
    }
    case 'partner_webhook_received':
      return `webhook "${event.event_name}"`;
    case 'event_milestone_completed':
      return `milestone completed${event.payout ? ` (${event.payout})` : ''}`;
    case 'investigation_completed':
      return 'investigation completed';
  }
}
