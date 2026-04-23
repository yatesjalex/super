import type { WireOffer } from '@/server/events/buildOffer';
import type { ActivityEvent, Bucket, OfferPatch } from '@/server/events/types';
import type { ActivityResponse } from './applyEvent';

export type OptimisticFieldKey = 'user_offer_activity_status';

export const OPTIMISTIC_FIELD_KEYS: readonly OptimisticFieldKey[] = [
  'user_offer_activity_status',
];

export type OptimisticPatch = {
  user_offer_activity_status?: string | null;
};

export type OptimisticEntry = {
  mutation_id: string;
  offer_id: string;
  patch: OptimisticPatch;
  created_at: number;
};

export type OptimisticConflictDetail = {
  field: OptimisticFieldKey | '_deleted';
  local_value: unknown;
  remote_value: unknown;
};

export type OptimisticResolution =
  | { kind: 'unrelated' }
  | { kind: 'match' }
  | { kind: 'conflict'; details: OptimisticConflictDetail[] };

export type CreateOptimisticEntryInput = {
  offer_id: string;
  patch: OptimisticPatch;
  mutation_id?: string;
  created_at?: number;
};

function newMutationId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `mut-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export function createOptimisticEntry(
  input: CreateOptimisticEntryInput,
): OptimisticEntry {
  return {
    mutation_id: input.mutation_id ?? newMutationId(),
    offer_id: input.offer_id,
    patch: { ...input.patch },
    created_at: input.created_at ?? Date.now(),
  };
}

const BUCKETS: readonly Bucket[] = ['pending', 'in_progress', 'completed'];

export function applyOptimisticEntriesToResponse(
  response: ActivityResponse,
  entries: readonly OptimisticEntry[],
): ActivityResponse {
  if (entries.length === 0) return response;
  const byOffer = new Map<string, OptimisticEntry>();
  for (const entry of entries) byOffer.set(entry.offer_id, entry);

  let changed = false;
  const nextData = { ...response.data };
  for (const bucket of BUCKETS) {
    const offers = response.data[bucket];
    let bucketChanged = false;
    const patched = offers.map((offer) => {
      const entry = byOffer.get(offer.id);
      if (!entry) return offer;
      const next = applyOptimisticToOffer(offer, entry);
      if (next !== offer) bucketChanged = true;
      return next;
    });
    if (bucketChanged) {
      nextData[bucket] = patched;
      changed = true;
    }
  }

  return changed ? { data: nextData } : response;
}

export function applyOptimisticToOffer(
  offer: WireOffer,
  entry: OptimisticEntry,
): WireOffer {
  if (entry.patch.user_offer_activity_status === undefined) return offer;
  return {
    ...offer,
    user_offer_activity: {
      ...offer.user_offer_activity,
      status: entry.patch.user_offer_activity_status,
    },
  };
}

function remoteStatusFor(event: ActivityEvent): string | null | undefined {
  switch (event.kind) {
    case 'offer_updated': {
      const userActivity = (event.patch as OfferPatch).user_offer_activity;
      if (userActivity === undefined) return undefined;
      return userActivity.status ?? null;
    }
    case 'activity_status_changed':
      return event.to;
    default:
      return undefined;
  }
}

export function resolveOptimisticAgainstEvent(
  entry: OptimisticEntry,
  event: ActivityEvent,
): OptimisticResolution {
  if (event.offer_id !== entry.offer_id) return { kind: 'unrelated' };

  if (event.kind === 'offer_deleted') {
    return {
      kind: 'conflict',
      details: [{ field: '_deleted', local_value: entry.patch, remote_value: null }],
    };
  }

  const localStatus = entry.patch.user_offer_activity_status;
  if (localStatus === undefined) return { kind: 'unrelated' };

  const remoteStatus = remoteStatusFor(event);
  if (remoteStatus === undefined) return { kind: 'unrelated' };

  if (localStatus === remoteStatus) return { kind: 'match' };
  return {
    kind: 'conflict',
    details: [
      {
        field: 'user_offer_activity_status',
        local_value: localStatus,
        remote_value: remoteStatus,
      },
    ],
  };
}
