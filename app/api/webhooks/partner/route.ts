import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifySignature } from '@/server/webhooks/hmac';
import { processPartnerWebhook } from '@/server/webhooks/process';
import { PARTNER_EVENT_NAMES } from '@/server/webhooks/translate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const payloadSchema = z.object({
  partner_slug: z.string().min(1),
  event_name: z.enum(PARTNER_EVENT_NAMES),
  offer_id: z.string().min(1),
  event_id: z.string().min(1).optional(),
  idempotency_key: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-partner-signature');

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json(
      { error: 'invalid_signature' },
      { status: 401 },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const validation = payloadSchema.safeParse(parsed);
  if (!validation.success) {
    return NextResponse.json(
      { error: 'invalid_payload', details: validation.error.flatten() },
      { status: 400 },
    );
  }

  const result = processPartnerWebhook(validation.data);

  switch (result.kind) {
    case 'ok':
      return NextResponse.json(
        { event_seq: result.event_seq, duplicate: false, events: result.events },
        { status: 202 },
      );
    case 'duplicate':
      return NextResponse.json(
        { event_seq: result.event_seq, duplicate: true, events: [] },
        { status: 200 },
      );
    case 'offer_not_found':
      return NextResponse.json({ error: 'offer_not_found' }, { status: 404 });
    case 'invalid':
      return NextResponse.json(
        { error: 'invalid_event', reason: result.reason },
        { status: 400 },
      );
  }
}
