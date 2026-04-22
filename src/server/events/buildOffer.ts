import type { Bucket, OfferSnapshot } from './types';

export type WireOfferEvent = {
  id: string;
  name: string;
  payout: string | null;
  is_completed: boolean;
  days_remaining: number | null;
  completed_at: string | null;
  is_expired: boolean;
  display_order: number;
  is_side_quest: boolean;
};

export type WireOffer = {
  id: string;
  title: string;
  icon_url: string;
  images: { default: string | null; medium: string | null; large: string | null };
  assets: { images: Record<string, unknown>; video_url: string | null; screenshots: unknown[] };
  description: string;
  secondary_description: string;
  additional_information: string;
  detailed_highlights: unknown;
  supported_platforms: string[];
  offer_status: string;
  payout: string;
  requirements: string;
  redirect_url: string;
  categories: string[];
  events: WireOfferEvent[];
  last_completed_at: string | null;
  started_at: string | null;
  support_url: string | null;
  partner_slug: string;
  metric_value: unknown;
  payout_boost_factor: unknown;
  featured_copy: unknown;
  user_offer_activity: { status: string | null; created_at: string | null };
  offer_progress_state: unknown;
};

function minutesAgo(minutes: number | null, now: Date): string | null {
  if (minutes == null) return null;
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

export function buildOffer(snapshot: OfferSnapshot, now: Date): WireOffer {
  const {
    scenario_key: _scenarioKey,
    _bucket,
    _createdAtMinutesAgo,
    _startedAtMinutesAgo,
    _lastCompletedAtMinutesAgo,
    _eventCompletedAtMinutesAgo,
    events,
    user_offer_activity,
    ...rest
  } = snapshot;
  void _scenarioKey;
  void _bucket;

  return {
    ...rest,
    events: events.map((event, idx) => ({
      ...event,
      completed_at: event.is_completed
        ? minutesAgo(_eventCompletedAtMinutesAgo[idx] ?? _lastCompletedAtMinutesAgo, now)
        : null,
    })),
    last_completed_at: minutesAgo(_lastCompletedAtMinutesAgo, now),
    started_at: minutesAgo(_startedAtMinutesAgo, now),
    user_offer_activity: {
      status: user_offer_activity.status,
      created_at: minutesAgo(_createdAtMinutesAgo, now),
    },
  };
}

export function bucketForSnapshot(snapshot: OfferSnapshot): Bucket {
  return snapshot._bucket;
}
