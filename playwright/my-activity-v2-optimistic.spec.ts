import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

const HULU_OFFER_ID = '9f1e2a67-4c33-48b2-84d6-7a9e3b5c1d28';
const HULU_PARTNER_SLUG = 'adjoe';
const DEMO_PARTNER_SECRET = 'demo-partner-secret';

type PartnerWebhookPayload = {
  partner_slug: string;
  event_name: 'attribution_verified' | 'attribution_failed' | 'reward_paid';
  offer_id: string;
  idempotency_key: string;
};

function signBody(body: string): string {
  const digest = createHmac('sha256', DEMO_PARTNER_SECRET).update(body).digest('hex');
  return `sha256=${digest}`;
}

async function firePartnerWebhook(baseURL: string, payload: PartnerWebhookPayload) {
  const rawBody = JSON.stringify(payload);
  const response = await fetch(`${baseURL}/api/webhooks/partner`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-partner-signature': signBody(rawBody),
    },
    body: rawBody,
  });
  return { status: response.status };
}

test.describe('My Activity v2 — optimistic & conflict resolution', () => {
  test('a concurrent partner webhook raises a conflict toast against an in-flight optimistic mutation', async ({
    page,
    baseURL,
  }) => {
    await page.goto('/earn/activity?scenario=needs-attention&admin=1');

    // Wait for the SSE leader tab to be live so events round-trip cleanly.
    await expect(page.getByRole('status', { name: /Realtime connection: Live/ })).toBeVisible({
      timeout: 10_000,
    });

    // Wait for the admin-mode optimistic bridge. Exposed on window in admin mode
    // so the test can stage an in-flight optimistic entry without racing the UI.
    await page.waitForFunction(
      () => typeof (window as unknown as { __superOptimistic?: unknown }).__superOptimistic === 'function',
      { timeout: 5_000 },
    );

    // Stage an optimistic entry that says: "I expect Hulu's status to be IN_PROGRESS".
    const mutationId = await page.evaluate((offerId) => {
      const bridge = (
        window as unknown as {
          __superOptimistic: () => {
            add: (
              input: { offer_id: string; patch: { user_offer_activity_status: string } },
              options: { onRetry: () => void },
            ) => { mutation_id: string };
          };
        }
      ).__superOptimistic;
      const entry = bridge().add(
        {
          offer_id: offerId,
          patch: { user_offer_activity_status: 'IN_PROGRESS' },
        },
        {
          onRetry: () => {
            (window as unknown as { __superRetryCalls: number }).__superRetryCalls =
              ((window as unknown as { __superRetryCalls?: number }).__superRetryCalls ?? 0) + 1;
          },
        },
      );
      return entry.mutation_id;
    }, HULU_OFFER_ID);

    expect(typeof mutationId).toBe('string');
    expect(mutationId.length).toBeGreaterThan(0);

    // Fire a conflicting partner webhook from a different actor. The server
    // translates this into an activity_status_changed(to='RETRY') event, which
    // conflicts with our optimistic IN_PROGRESS expectation.
    const { status } = await firePartnerWebhook(baseURL!, {
      partner_slug: HULU_PARTNER_SLUG,
      event_name: 'attribution_failed',
      offer_id: HULU_OFFER_ID,
      idempotency_key: `conflict-${Date.now()}`,
    });
    expect([200, 202]).toContain(status);

    // The conflict toast surfaces the offer title + actionable buttons.
    await expect(page.getByTestId('conflict-toast')).toBeVisible({ timeout: 3_000 });
    await expect(page.getByTestId('conflict-toast').getByText(/Hulu\+ Live TV/)).toBeVisible();
    await expect(
      page.getByTestId('conflict-toast').getByRole('button', { name: /Keep my change/ }),
    ).toBeVisible();
    await expect(
      page.getByTestId('conflict-toast').getByRole('button', { name: /Use theirs/ }),
    ).toBeVisible();

    // "Use theirs" discards the optimistic diff and dismisses the toast.
    await page
      .getByTestId('conflict-toast')
      .getByRole('button', { name: /Use theirs/ })
      .click();
    await expect(page.getByTestId('conflict-toast')).toBeHidden({ timeout: 2_000 });

    // The retry callback was never invoked because the user accepted the remote state.
    const retryCalls = await page.evaluate(
      () => (window as unknown as { __superRetryCalls?: number }).__superRetryCalls ?? 0,
    );
    expect(retryCalls).toBe(0);

    // The optimistic store is empty after resolution.
    const remainingEntries = await page.evaluate(() => {
      const bridge = (
        window as unknown as { __superOptimistic: () => { getEntries: () => unknown[] } }
      ).__superOptimistic;
      return bridge().getEntries().length;
    });
    expect(remainingEntries).toBe(0);
  });

  test('"Keep my change" re-fires the registered retry callback', async ({
    page,
    baseURL,
  }) => {
    await page.goto('/earn/activity?scenario=needs-attention&admin=1');

    await expect(page.getByRole('status', { name: /Realtime connection: Live/ })).toBeVisible({
      timeout: 10_000,
    });
    await page.waitForFunction(
      () => typeof (window as unknown as { __superOptimistic?: unknown }).__superOptimistic === 'function',
      { timeout: 5_000 },
    );

    await page.evaluate((offerId) => {
      const bridge = (
        window as unknown as {
          __superOptimistic: () => {
            add: (
              input: { offer_id: string; patch: { user_offer_activity_status: string } },
              options: { onRetry: () => void },
            ) => { mutation_id: string };
          };
        }
      ).__superOptimistic;
      (window as unknown as { __superRetryCalls: number }).__superRetryCalls = 0;
      bridge().add(
        {
          offer_id: offerId,
          patch: { user_offer_activity_status: 'IN_PROGRESS' },
        },
        {
          onRetry: () => {
            (window as unknown as { __superRetryCalls: number }).__superRetryCalls =
              ((window as unknown as { __superRetryCalls?: number }).__superRetryCalls ?? 0) + 1;
          },
        },
      );
    }, HULU_OFFER_ID);

    const { status } = await firePartnerWebhook(baseURL!, {
      partner_slug: HULU_PARTNER_SLUG,
      event_name: 'attribution_failed',
      offer_id: HULU_OFFER_ID,
      idempotency_key: `keep-${Date.now()}`,
    });
    expect([200, 202]).toContain(status);

    await expect(page.getByTestId('conflict-toast')).toBeVisible({ timeout: 3_000 });
    await page
      .getByTestId('conflict-toast')
      .getByRole('button', { name: /Keep my change/ })
      .click();
    await expect(page.getByTestId('conflict-toast')).toBeHidden({ timeout: 2_000 });

    const retryCalls = await page.evaluate(
      () => (window as unknown as { __superRetryCalls?: number }).__superRetryCalls ?? 0,
    );
    expect(retryCalls).toBe(1);
  });
});
