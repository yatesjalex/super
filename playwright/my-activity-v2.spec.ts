import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

// Fixture IDs pinned from src/server/fixtures/scenarios.json. These must stay
// in sync with the seeded needs_attention entries. If the fixture moves, this
// import should become a JSON read rather than a hardcoded id.
const UBER_EATS_OFFER_ID = 'a7b3c1d4-2e5f-4a68-9d70-5c2e8f1b4a09';
const UBER_EATS_PARTNER_SLUG = 'adjoe';
const DEMO_PARTNER_SECRET = 'demo-partner-secret';

type PartnerWebhookPayload = {
  partner_slug: string;
  event_name:
    | 'attribution_verified'
    | 'attribution_failed'
    | 'reward_paid'
    | 'milestone_completed';
  offer_id: string;
  idempotency_key: string;
  event_id?: string;
};

function signBody(body: string): string {
  const digest = createHmac('sha256', DEMO_PARTNER_SECRET).update(body).digest('hex');
  return `sha256=${digest}`;
}

async function firePartnerWebhook(
  baseURL: string,
  payload: PartnerWebhookPayload,
): Promise<{ status: number; body: unknown }> {
  const rawBody = JSON.stringify(payload);
  const response = await fetch(`${baseURL}/api/webhooks/partner`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-partner-signature': signBody(rawBody),
    },
    body: rawBody,
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

// Parse a single SSE frame (already delimited by a blank line) into its parts.
function parseFrame(raw: string): { event: string | null; id: string | null; data: string } {
  let event: string | null = null;
  let id: string | null = null;
  const dataLines: string[] = [];
  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('id:')) id = line.slice(3).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }
  return { event, id, data: dataLines.join('\n') };
}

// Open an SSE connection, yield each parsed frame, and stop when `until` returns
// true or the deadline elapses. Returns the full list of frames read so callers
// can assert over the sequence.
async function readSseUntil(
  baseURL: string,
  options: { lastEventId?: number; until: (frame: ReturnType<typeof parseFrame>) => boolean; deadlineMs: number },
): Promise<Array<ReturnType<typeof parseFrame>>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.deadlineMs);

  const headers: Record<string, string> = { accept: 'text/event-stream' };
  if (options.lastEventId !== undefined) {
    headers['last-event-id'] = String(options.lastEventId);
  }

  const response = await fetch(`${baseURL}/api/events/activity`, {
    headers,
    signal: controller.signal,
  });

  const reader = response.body?.getReader();
  if (!reader) throw new Error('SSE body has no reader');
  const decoder = new TextDecoder();

  const frames: Array<ReturnType<typeof parseFrame>> = [];
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const raw = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
        if (!raw.trim() || raw.trim().startsWith(':')) continue; // heartbeat / retry directive
        const frame = parseFrame(raw);
        frames.push(frame);
        if (options.until(frame)) {
          controller.abort();
          return frames;
        }
      }
    }
  } catch (err) {
    if ((err as Error).name !== 'AbortError') throw err;
  } finally {
    clearTimeout(timeout);
    try {
      await reader.cancel();
    } catch {
      // stream already closed
    }
  }

  return frames;
}

test.describe('My Activity v2 — live platform', () => {
  test('SSE: partner webhook moves a Needs attention card to Continue earning without a reload', async ({
    page,
    baseURL,
  }) => {
    await page.goto('/earn/activity?scenario=needs-attention');

    // Mark the page so we can detect a full document reload. If the page reloads,
    // this flag disappears.
    await page.evaluate(() => {
      (window as unknown as { __noReload: boolean }).__noReload = true;
    });

    await expect(
      page.getByRole('heading', { level: 2, name: 'Needs attention' }),
    ).toBeVisible();

    const needsAttentionSection = page.locator('section').filter({
      has: page.getByRole('heading', { level: 2, name: 'Needs attention' }),
    });
    await expect(needsAttentionSection.getByText('Uber Eats')).toBeVisible();

    // Wait until the SSE leader tab is connected so the event round-trips
    // before we assert the cache mutation.
    await expect(page.getByRole('status', { name: /Realtime connection: Live/ })).toBeVisible({
      timeout: 10_000,
    });

    const { status } = await firePartnerWebhook(baseURL!, {
      partner_slug: UBER_EATS_PARTNER_SLUG,
      event_name: 'attribution_verified',
      offer_id: UBER_EATS_OFFER_ID,
      idempotency_key: `pw-sse-${Date.now()}`,
    });
    expect(status).toBe(202);

    // Card leaves Needs attention and Continue earning shows up with it.
    await expect(needsAttentionSection.getByText('Uber Eats')).toHaveCount(0, {
      timeout: 2_000,
    });
    const continueEarningSection = page.locator('section').filter({
      has: page.getByRole('heading', { level: 2, name: 'Continue earning' }),
    });
    await expect(continueEarningSection.getByText('Uber Eats')).toBeVisible({
      timeout: 2_000,
    });

    // Still the same document — no full reload occurred.
    const stillSameDoc = await page.evaluate(
      () => (window as unknown as { __noReload?: boolean }).__noReload === true,
    );
    expect(stillSameDoc).toBe(true);
  });

  // Uses Hulu+ Live TV (the second Needs attention fixture entry) so this spec
  // stays order-independent — the SSE spec above transitions Uber Eats out of
  // the needs_attention bucket on the shared dev server.
  test('Investigation drawer streams partner-status tool call and surfaces the seeded issue in demoMode', async ({
    page,
  }) => {
    await page.goto('/earn/activity?scenario=needs-attention');

    const huluCard = page.locator('[aria-label="Hulu+ Live TV — needs attention"]');
    await expect(huluCard).toBeVisible();

    await huluCard.getByRole('button', { name: 'Why is this stuck?' }).click();

    const drawer = page.getByRole('dialog', { name: 'Investigation' });
    await expect(drawer).toBeVisible();

    // The progress ticker renders friendly labels for each tool call as they
    // stream. queryPartnerStatus → "Checking partner attribution".
    await expect(drawer.getByText('Checking partner attribution')).toBeVisible({
      timeout: 10_000,
    });
    await expect(drawer.getByText('Reading the event log')).toBeVisible();

    // The demoMode script names the seeded issue id so the agent's reasoning
    // is grounded. We render that token inside a <code> element.
    await expect(drawer.getByText('ios_attribution_lag_24h')).toBeVisible({
      timeout: 10_000,
    });

    // Recommendation footer drives the next-step action button. The seeded
    // issue id assertion above already proves we're on the scripted demo
    // path, so no separate banner check is needed.
    await expect(drawer.getByRole('button', { name: 'Re-check attribution' })).toBeVisible();
  });

  test('SSE resume: missed events replay via Last-Event-ID after reconnect', async ({
    baseURL,
  }) => {
    // 1. Establish an initial subscription, read the snapshot, then disconnect.
    const initialFrames = await readSseUntil(baseURL!, {
      until: (frame) => frame.event === 'snapshot',
      deadlineMs: 5_000,
    });
    const snapshotFrame = initialFrames.find((f) => f.event === 'snapshot');
    expect(snapshotFrame).toBeDefined();
    const snapshot = JSON.parse(snapshotFrame!.data) as { latest_seq: number };
    const lastSeenSeq = snapshot.latest_seq;

    // 2. Fire a partner webhook while disconnected. This grows the event log
    //    and bumps the latest_seq.
    const idempotencyKey = `pw-resume-${Date.now()}`;
    const { status } = await firePartnerWebhook(baseURL!, {
      partner_slug: UBER_EATS_PARTNER_SLUG,
      event_name: 'attribution_verified',
      offer_id: UBER_EATS_OFFER_ID,
      idempotency_key: idempotencyKey,
    });
    expect([200, 202]).toContain(status);

    // 3. Reconnect with Last-Event-ID: <lastSeenSeq>. The server replays
    //    every event with seq > lastSeenSeq before going live.
    const replayFrames = await readSseUntil(baseURL!, {
      lastEventId: lastSeenSeq,
      until: (frame) => {
        if (frame.event !== 'activity') return false;
        const id = frame.id ? Number.parseInt(frame.id, 10) : NaN;
        return Number.isFinite(id) && id > lastSeenSeq;
      },
      deadlineMs: 5_000,
    });

    const activityFrames = replayFrames.filter((f) => f.event === 'activity');
    expect(activityFrames.length).toBeGreaterThan(0);

    // Every replayed activity frame should be for seqs past the cursor — the
    // server must not re-send events we already saw.
    for (const frame of activityFrames) {
      const id = Number.parseInt(frame.id ?? '', 10);
      expect(id).toBeGreaterThan(lastSeenSeq);
    }

    // At least one of the replayed events should be the partner_webhook_received
    // audit we fired while disconnected — proof that Last-Event-ID recovered the gap.
    const payloads = activityFrames.map((f) => JSON.parse(f.data) as { kind: string });
    expect(payloads.some((p) => p.kind === 'partner_webhook_received')).toBe(true);
  });

  test('Live Ops Console opens on Cmd+Shift+D and records tRPC latency', async ({
    page,
  }) => {
    await page.goto('/earn/activity?scenario=mixed');

    await expect(page.getByRole('status', { name: /Realtime connection: Live/ })).toBeVisible({
      timeout: 10_000,
    });

    // The initial payload is hydrated from SSR, so the client doesn't fetch
    // getActivityOfferPlacements on mount. Click Refresh to force a
    // client-side tRPC call so the latency histogram has something to show.
    await page.getByRole('button', { name: 'Refresh' }).click();

    const dockbar = page.getByTestId('live-ops-dockbar');
    await expect(dockbar).toBeVisible();

    const shortcutKey = process.platform === 'darwin' ? 'Meta+Shift+D' : 'Control+Shift+D';
    await page.keyboard.press(shortcutKey);

    const consolePanel = page.getByTestId('live-ops-console');
    await expect(consolePanel).toBeVisible();

    await consolePanel.getByTestId('live-ops-tab-latency').click();

    const row = consolePanel.getByTestId(
      'latency-row-deals.getActivityOfferPlacements',
    );
    await expect(row).toBeVisible();
    await expect(row).toContainText(/n=\d+/);
  });
});
