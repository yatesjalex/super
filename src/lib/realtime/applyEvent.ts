import { buildOffer, type WireOffer } from '@/server/events/buildOffer';
import type { ActivityEvent, Bucket, OfferPatch, ScenarioKey } from '@/server/events/types';

export type BucketedOffers = {
  pending: WireOffer[];
  in_progress: WireOffer[];
  completed: WireOffer[];
};

export type ActivityResponse = {
  data: BucketedOffers;
};

const BUCKETS: readonly Bucket[] = ['pending', 'in_progress', 'completed'];

function findBucketForId(
  data: BucketedOffers,
  offerId: string,
): { bucket: Bucket; index: number } | null {
  for (const bucket of BUCKETS) {
    const index = data[bucket].findIndex((offer) => offer.id === offerId);
    if (index !== -1) return { bucket, index };
  }
  return null;
}

function getOfferById(data: BucketedOffers, offerId: string): WireOffer | null {
  const location = findBucketForId(data, offerId);
  if (!location) return null;
  return data[location.bucket][location.index];
}

function withoutOffer(data: BucketedOffers, offerId: string): BucketedOffers {
  return {
    pending: data.pending.filter((offer) => offer.id !== offerId),
    in_progress: data.in_progress.filter((offer) => offer.id !== offerId),
    completed: data.completed.filter((offer) => offer.id !== offerId),
  };
}

function addToBucket(
  data: BucketedOffers,
  bucket: Bucket,
  offer: WireOffer,
): BucketedOffers {
  return {
    ...data,
    [bucket]: [...data[bucket], offer],
  };
}

function replaceInBucket(
  data: BucketedOffers,
  bucket: Bucket,
  index: number,
  offer: WireOffer,
): BucketedOffers {
  const next = [...data[bucket]];
  next[index] = offer;
  return { ...data, [bucket]: next };
}

function minutesAgo(minutes: number | null, now: Date): string | null {
  if (minutes == null) return null;
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

function applyOfferPatch(current: WireOffer, patch: OfferPatch, now: Date): WireOffer {
  const next: WireOffer = { ...current };

  if (patch.title !== undefined) next.title = patch.title;
  if (patch.icon_url !== undefined) next.icon_url = patch.icon_url;
  if (patch.description !== undefined) next.description = patch.description;
  if (patch.secondary_description !== undefined)
    next.secondary_description = patch.secondary_description;
  if (patch.additional_information !== undefined)
    next.additional_information = patch.additional_information;
  if (patch.offer_status !== undefined) next.offer_status = patch.offer_status;
  if (patch.payout !== undefined) next.payout = patch.payout;
  if (patch.requirements !== undefined) next.requirements = patch.requirements;
  if (patch.redirect_url !== undefined) next.redirect_url = patch.redirect_url;
  if (patch.supported_platforms !== undefined)
    next.supported_platforms = patch.supported_platforms;
  if (patch.categories !== undefined) next.categories = patch.categories;
  if (patch.partner_slug !== undefined) next.partner_slug = patch.partner_slug;

  if (patch.user_offer_activity !== undefined) {
    next.user_offer_activity = {
      ...next.user_offer_activity,
      status: patch.user_offer_activity.status ?? null,
    };
  }

  if (patch._createdAtMinutesAgo !== undefined) {
    next.user_offer_activity = {
      ...next.user_offer_activity,
      created_at: minutesAgo(patch._createdAtMinutesAgo, now),
    };
  }

  if (patch._startedAtMinutesAgo !== undefined) {
    next.started_at = minutesAgo(patch._startedAtMinutesAgo, now);
  }

  if (patch._lastCompletedAtMinutesAgo !== undefined) {
    next.last_completed_at = minutesAgo(patch._lastCompletedAtMinutesAgo, now);
  }

  return next;
}

export function isScenarioAllowed(
  scenarioKey: ScenarioKey,
  allowedScenarios: readonly ScenarioKey[] | null,
): boolean {
  if (allowedScenarios === null) return true;
  return allowedScenarios.includes(scenarioKey);
}

export type ApplyEventOptions = {
  now?: Date;
  allowedScenarios?: readonly ScenarioKey[] | null;
};

export function applyEvent(
  response: ActivityResponse | undefined,
  event: ActivityEvent,
  options: ApplyEventOptions = {},
): ActivityResponse | undefined {
  if (!response) return response;
  const now = options.now ?? new Date();
  const allowedScenarios = options.allowedScenarios ?? null;
  const data = response.data;

  switch (event.kind) {
    case 'offer_created': {
      if (!isScenarioAllowed(event.payload.scenario_key, allowedScenarios)) {
        return response;
      }
      if (getOfferById(data, event.offer_id)) {
        return response;
      }
      const wire = buildOffer(event.payload, now);
      const bucket = event.payload._bucket;
      return { data: addToBucket(data, bucket, wire) };
    }

    case 'offer_deleted': {
      if (!findBucketForId(data, event.offer_id)) return response;
      return { data: withoutOffer(data, event.offer_id) };
    }

    case 'offer_updated': {
      const location = findBucketForId(data, event.offer_id);
      if (!location) return response;
      const current = data[location.bucket][location.index];
      const updated = applyOfferPatch(current, event.patch, now);
      const targetBucket = event.patch._bucket ?? location.bucket;
      if (targetBucket === location.bucket) {
        return { data: replaceInBucket(data, location.bucket, location.index, updated) };
      }
      const removed = withoutOffer(data, event.offer_id);
      return { data: addToBucket(removed, targetBucket, updated) };
    }

    case 'activity_status_changed': {
      const location = findBucketForId(data, event.offer_id);
      if (!location) return response;
      const current = data[location.bucket][location.index];
      const updated: WireOffer = {
        ...current,
        user_offer_activity: {
          ...current.user_offer_activity,
          status: event.to,
        },
      };
      return { data: replaceInBucket(data, location.bucket, location.index, updated) };
    }

    case 'event_milestone_completed': {
      const location = findBucketForId(data, event.offer_id);
      if (!location) return response;
      const current = data[location.bucket][location.index];
      const nowIso = now.toISOString();
      const updated: WireOffer = {
        ...current,
        events: current.events.map((ev) =>
          ev.id === event.event_id
            ? { ...ev, is_completed: true, completed_at: ev.completed_at ?? nowIso }
            : ev,
        ),
      };
      return { data: replaceInBucket(data, location.bucket, location.index, updated) };
    }

    case 'partner_webhook_received':
      return response;
  }
}
