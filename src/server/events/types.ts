export type Bucket = 'pending' | 'in_progress' | 'completed';
export type ScenarioKey = 'tracking' | 'needs_attention' | 'in_progress' | 'rewarded';

export type Actor =
  | { kind: 'user'; id: string }
  | { kind: 'partner'; slug: string }
  | { kind: 'ops'; id: string }
  | { kind: 'system' };

export type OfferSnapshotEvent = {
  id: string;
  name: string;
  payout: string | null;
  is_completed: boolean;
  days_remaining: number | null;
  is_expired: boolean;
  display_order: number;
  is_side_quest: boolean;
};

export type OfferSnapshot = {
  id: string;
  scenario_key: ScenarioKey;
  _bucket: Bucket;
  _createdAtMinutesAgo: number | null;
  _startedAtMinutesAgo: number | null;
  _lastCompletedAtMinutesAgo: number | null;
  _eventCompletedAtMinutesAgo: (number | null)[];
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
  events: OfferSnapshotEvent[];
  support_url: string | null;
  partner_slug: string;
  metric_value: unknown;
  payout_boost_factor: unknown;
  featured_copy: unknown;
  user_offer_activity: { status: string | null };
  offer_progress_state: unknown;
};

export type OfferPatch = Partial<Omit<OfferSnapshot, 'id' | 'scenario_key'>>;

export type ActivityEvent =
  | {
      seq: number;
      kind: 'offer_created';
      at: string;
      actor: Actor;
      offer_id: string;
      payload: OfferSnapshot;
    }
  | {
      seq: number;
      kind: 'offer_updated';
      at: string;
      actor: Actor;
      offer_id: string;
      patch: OfferPatch;
    }
  | {
      seq: number;
      kind: 'offer_deleted';
      at: string;
      actor: Actor;
      offer_id: string;
    }
  | {
      seq: number;
      kind: 'activity_status_changed';
      at: string;
      actor: Actor;
      offer_id: string;
      from: string | null;
      to: string | null;
      reason: string | null;
    }
  | {
      seq: number;
      kind: 'partner_webhook_received';
      at: string;
      actor: Actor;
      offer_id: string;
      event_name: string;
      idempotency_key: string;
    }
  | {
      seq: number;
      kind: 'event_milestone_completed';
      at: string;
      actor: Actor;
      offer_id: string;
      event_id: string;
      payout: string | null;
    }
  | {
      seq: number;
      kind: 'investigation_completed';
      at: string;
      actor: Actor;
      offer_id: string;
      at_seq: number;
      summary: string;
      recommendation: InvestigationRecommendation | null;
      tool_calls: InvestigationToolCall[];
    };

export type InvestigationRecommendation = {
  label: string;
  action: 'recheck_attribution' | 'contact_support' | 'wait';
  partner_event?: 'attribution_verified' | 'attribution_failed';
};

export type InvestigationToolCall = {
  id: string;
  name: string;
  input: Record<string, unknown>;
  output: unknown;
};

export type ActivityEventKind = ActivityEvent['kind'];

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type ActivityEventInput = DistributiveOmit<ActivityEvent, 'seq' | 'at'> & {
  at?: string;
};
