import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __resetActivityStore, getOfferSnapshot } from '@/server/routers/deals';
import { signBody } from '@/server/webhooks/hmac';
import { __resetIdempotencyStore } from '@/server/webhooks/idempotency';
import { POST } from './route';

const NEEDS_ATTENTION_OFFER = 'a7b3c1d4-2e5f-4a68-9d70-5c2e8f1b4a09';

function makeRequest(
  body: unknown,
  options: { signature?: string | null } = {},
): NextRequest {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const headers = new Headers({ 'content-type': 'application/json' });
  if (options.signature === undefined) {
    headers.set('x-partner-signature', signBody(raw));
  } else if (options.signature !== null) {
    headers.set('x-partner-signature', options.signature);
  }
  return new NextRequest('http://localhost/api/webhooks/partner', {
    method: 'POST',
    body: raw,
    headers,
  });
}

beforeEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

afterEach(() => {
  __resetActivityStore();
  __resetIdempotencyStore();
});

describe('POST /api/webhooks/partner', () => {
  it('returns 401 when the signature is missing', async () => {
    const res = await POST(
      makeRequest(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_verified',
          offer_id: NEEDS_ATTENTION_OFFER,
          idempotency_key: 'k1',
        },
        { signature: null },
      ),
    );
    expect(res.status).toBe(401);
  });

  it('returns 401 when the signature is wrong', async () => {
    const res = await POST(
      makeRequest(
        {
          partner_slug: 'adjoe',
          event_name: 'attribution_verified',
          offer_id: NEEDS_ATTENTION_OFFER,
          idempotency_key: 'k1',
        },
        { signature: 'sha256=deadbeef' },
      ),
    );
    expect(res.status).toBe(401);
  });

  it('returns 400 when the payload is missing required fields', async () => {
    const res = await POST(makeRequest({ partner_slug: 'adjoe' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when the event_name is unknown', async () => {
    const res = await POST(
      makeRequest({
        partner_slug: 'adjoe',
        event_name: 'mystery_event',
        offer_id: NEEDS_ATTENTION_OFFER,
        idempotency_key: 'k1',
      }),
    );
    expect(res.status).toBe(400);
  });

  it('returns 404 when the offer_id is unknown', async () => {
    const res = await POST(
      makeRequest({
        partner_slug: 'adjoe',
        event_name: 'attribution_verified',
        offer_id: 'does-not-exist',
        idempotency_key: 'k1',
      }),
    );
    expect(res.status).toBe(404);
  });

  it('returns 202 and an event_seq for a valid signed webhook', async () => {
    const res = await POST(
      makeRequest({
        partner_slug: 'adjoe',
        event_name: 'attribution_verified',
        offer_id: NEEDS_ATTENTION_OFFER,
        idempotency_key: 'k_accept',
      }),
    );
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(typeof body.event_seq).toBe('number');
    expect(body.duplicate).toBe(false);

    const after = getOfferSnapshot(NEEDS_ATTENTION_OFFER);
    expect(after?.user_offer_activity.status).toBe('IN_PROGRESS');
  });

  it('returns 200 with duplicate=true on repeated idempotency_key', async () => {
    const body = {
      partner_slug: 'adjoe',
      event_name: 'attribution_verified' as const,
      offer_id: NEEDS_ATTENTION_OFFER,
      idempotency_key: 'k_same',
    };
    const first = await POST(makeRequest(body));
    expect(first.status).toBe(202);
    const firstBody = await first.json();

    const second = await POST(makeRequest(body));
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.duplicate).toBe(true);
    expect(secondBody.event_seq).toBe(firstBody.event_seq);
  });
});
