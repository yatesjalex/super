import { describe, expect, it } from 'vitest';
import { signBody } from '@/server/webhooks/hmac';
import { signPartnerWebhook } from './signPartnerWebhook';

describe('signPartnerWebhook', () => {
  it('produces a sha256=<hex> signature', async () => {
    const sig = await signPartnerWebhook('hello', 'secret');
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
  });

  it('matches the server-side signBody output bit-for-bit', async () => {
    const body = JSON.stringify({
      partner_slug: 'adjoe',
      event_name: 'attribution_verified',
      offer_id: 'offer-abc',
      idempotency_key: 'evt_1',
    });
    const clientSig = await signPartnerWebhook(body, 'demo-partner-secret');
    const serverSig = signBody(body, 'demo-partner-secret');
    expect(clientSig).toBe(serverSig);
  });
});
