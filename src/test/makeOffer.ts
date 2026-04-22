import type { ActivityOffer, ActivityEvent } from '@/features/earn/activity/lib/types';

type EventOverrides = Partial<ActivityEvent>;

export function makeEvent(overrides: EventOverrides = {}): ActivityEvent {
  return {
    id: 'evt-1',
    name: 'Install and Open',
    payout: null,
    is_completed: false,
    days_remaining: null,
    completed_at: null,
    is_expired: false,
    display_order: 1,
    is_side_quest: false,
    ...overrides,
  };
}

export function makeOffer(overrides: Partial<ActivityOffer> = {}): ActivityOffer {
  return {
    id: 'offer-1',
    title: 'Ball Sort Puzzle',
    icon_url: 'https://cdn.example.com/icon.png',
    images: { default: null, medium: null, large: null },
    assets: { images: {}, video_url: null, screenshots: [] },
    description: '',
    secondary_description: '',
    additional_information: '',
    detailed_highlights: null,
    supported_platforms: ['Android'],
    offer_status: 'pending',
    payout: '127.88',
    requirements: '',
    redirect_url: 'https://redirect.example.com/ballsort',
    categories: ['Puzzle'],
    events: [],
    last_completed_at: null,
    started_at: null,
    support_url: null,
    partner_slug: 'gokart',
    metric_value: null,
    payout_boost_factor: null,
    featured_copy: null,
    user_offer_activity: { status: null, created_at: null },
    offer_progress_state: null,
    ...overrides,
  };
}
