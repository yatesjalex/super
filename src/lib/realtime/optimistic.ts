import type { WireOffer } from '@/server/events/buildOffer';
import type { ActivityEvent, Bucket, OfferPatch } from '@/server/events/types';
import type { ActivityResponse } from './applyEvent';

export type OptimisticFieldKey =
  | 'user_offer_activity_status'
  | 'title'
  | 'payout'
  | 'offer_status';

export const OPTIMISTIC_FIELD_KEYS: readonly OptimisticFieldKey[] = [
  'user_offer_activity_status',
  'title',
  'payout',
  'offer_status',
];

export type OptimisticPatch = {
  user_offer_activity_status?: string | null;
  title?: string;
  payout?: string;
  offer_status?: string;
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
  const { patch } = entry;
  if (Object.keys(patch).length === 0) return offer;

  const next: WireOffer = { ...offer };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.payout !== undefined) next.payout = patch.payout;
  if (patch.offer_status !== undefined) next.offer_status = patch.offer_status;
  if (patch.user_offer_activity_status !== undefined) {
    next.user_offer_activity = {
      ...offer.user_offer_activity,
      status: patch.user_offer_activity_status,
    };
  }
  return next;
}

type EventPatchView = Partial<Record<OptimisticFieldKey, unknown>>;

function eventPatchView(event: ActivityEvent): EventPatchView | null {
  switch (event.kind) {
    case 'offer_updated': {
      const patch = event.patch as OfferPatch;
      const view: EventPatchView = {};
      if (patch.title !== undefined) view.title = patch.title;
      if (patch.payout !== undefined) view.payout = patch.payout;
      if (patch.offer_status !== undefined) view.offer_status = patch.offer_status;
      if (patch.user_offer_activity !== undefined) {
        view.user_offer_activity_status = patch.user_offer_activity.status ?? null;
      }
      return Object.keys(view).length > 0 ? view : null;
    }
    case 'activity_status_changed':
      return { user_offer_activity_status: event.to };
    default:
      return null;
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

  const view = eventPatchView(event);
  if (!view) return { kind: 'unrelated' };

  const details: OptimisticConflictDetail[] = [];
  let overlapping = 0;

  for (const key of OPTIMISTIC_FIELD_KEYS) {
    const localRaw = entry.patch[key];
    if (localRaw === undefined) continue;
    if (!(key in view)) continue;
    overlapping += 1;
    const remote = view[key];
    if (localRaw !== remote) {
      details.push({ field: key, local_value: localRaw, remote_value: remote });
    }
  }

  if (overlapping === 0) return { kind: 'unrelated' };
  if (details.length === 0) return { kind: 'match' };
  return { kind: 'conflict', details };
}
