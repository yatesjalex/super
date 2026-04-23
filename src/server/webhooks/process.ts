import { appendEvent } from '../events/log';
import { getOfferSnapshot, reprojectOffer } from '../routers/deals';
import type { ActivityEvent } from '../events/types';
import {
  checkIdempotency,
  compositeKey,
  markIdempotent,
} from './idempotency';
import {
  TranslationError,
  translatePartnerWebhook,
  type PartnerWebhookPayload,
} from './translate';

export type ProcessResult =
  | { kind: 'ok'; event_seq: number; audit_at: string; events: ActivityEvent[] }
  | { kind: 'duplicate'; event_seq: number }
  | { kind: 'offer_not_found' }
  | { kind: 'invalid'; reason: string };

export function processPartnerWebhook(payload: PartnerWebhookPayload): ProcessResult {
  const key = compositeKey(payload.partner_slug, payload.idempotency_key);
  const seen = checkIdempotency(key);
  if (seen) {
    return { kind: 'duplicate', event_seq: seen.seq };
  }

  const snapshot = getOfferSnapshot(payload.offer_id);
  if (!snapshot) {
    return { kind: 'offer_not_found' };
  }

  let translated;
  try {
    translated = translatePartnerWebhook(payload, { snapshot });
  } catch (err) {
    if (err instanceof TranslationError) {
      return { kind: 'invalid', reason: err.message };
    }
    throw err;
  }

  const appended: ActivityEvent[] = [];
  const auditEvent = appendEvent(translated.audit);
  appended.push(auditEvent);
  for (const effect of translated.effects) {
    appended.push(appendEvent(effect));
  }
  reprojectOffer(payload.offer_id);

  markIdempotent(key, { seq: auditEvent.seq, at: auditEvent.at });

  return {
    kind: 'ok',
    event_seq: auditEvent.seq,
    audit_at: auditEvent.at,
    events: appended,
  };
}
