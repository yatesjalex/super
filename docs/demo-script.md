# My Activity v2 — 7-Minute Demo Script

A walkthrough you can run cold against the preview URL. Each act is a beat
that proves out one of the four pillars from the
[v2 plan](investigations/my-activity-v2-live-platform-phases.md). Every
"watch this happen" line maps to a phase deliverable that is wired into the
running app.

If you only have 90 seconds: run **Act 4** (Investigation Agent). It carries
the demo on its own.

**Setup (do once before the demo):**

1. Open the preview URL.
2. Append `?scenario=mixed&admin=1` to the URL. The admin panel only renders
   when `?admin=1` is present (see
   [`src/features/earn/activity/admin/useAdminMode.ts`](../src/features/earn/activity/admin/useAdminMode.ts))
   and is gated against production by default.
3. If you want to demo real Anthropic streaming, make sure `ANTHROPIC_API_KEY`
   is set in the Vercel project. If it is missing, Act 4 still works — the
   drawer drops to a deterministic recorded response and shows a `Demo mode`
   subtitle in the footer.

---

## Act 1 — The baseline (60s)

**URL:** `/earn/activity?scenario=mixed`

> "This is the v1 page, untouched. Four states — Continue earning, Tracking,
> Needs attention, Rewarded — derived from the same `deals.getActivityOfferPlacements`
> tRPC procedure that ships in production. Snake_case on the wire, four
> derived statuses on the screen."

Point at:

- The hero card and lifetime earnings count-up.
- The four sections in production order.
- The "Refresh" button next to the header.
- The green `Live` pill next to the page title.

> "That `Live` pill is new in v2. It's an SSE connection to
> `/api/events/activity`. One connection per browser, shared across tabs via
> `BroadcastChannel` so we never hold more than one socket open."

---

## Act 2 — Partner push (90s)

Click the floating **Partner Simulator** panel in the bottom-right.

1. Pick the **Uber Eats** offer in the dropdown.
2. Pick **`attribution_verified`** as the event.
3. Click **Fire webhook**.

Watch the Needs attention card morph: status pill animates amber → green,
the card slides into the **Continue earning** section, the connection pill
pulses once on the incoming event.

> "That POST went to `/api/webhooks/partner` — HMAC-signed, idempotent on
> `(partner_slug, idempotency_key)`. The route turns it into an
> `ActivityEvent`, appends it to the in-memory log, and broadcasts it over
> SSE. React Query patched the cache without a refetch."

Point at the network tab if anyone asks: there is no `tRPC` call after the
webhook fires — only the SSE frame.

---

## Act 3 — Multi-tab sync (30s)

Open a second tab to the same URL. Fire another webhook from the simulator
in tab one (any offer + `attribution_verified` works, or use
`reward_paid` on a Continue earning card to push it to Rewarded).

Both tabs update at the same time.

> "One leader tab holds the SSE; followers receive events over
> `BroadcastChannel`. If you killed the leader tab, a follower would
> auto-promote on the next leader-poll tick — there's a `localStorage`
> lease so we never end up with two open sockets."

Optional flex: open the **Network** panel in DevTools on the follower tab.
There is no open `EventSource`. Only the leader holds the connection.

---

## Act 4 — Investigation Agent (3m)

Reload `?scenario=needs-attention&admin=1` so we have fresh Needs attention
cards to investigate.

Pick the **Hulu+ Live TV** card. Click the small **`Why is this stuck?`**
link beneath the title.

The drawer opens. Narrate:

> "This is `claude-sonnet-4-6` running with three things stacked: prompt
> caching on the system prompt + tool definitions, extended thinking with a
> 2000-token budget, and tool use over a streaming connection. All three
> are live in this drawer."

Watch the streaming order:

1. **Reading the event log** (`queryOfferEvents`) appears with a spinner,
   then a check mark.
2. **Checking partner attribution** (`queryPartnerStatus`) appears next.
   This is the tool that surfaces the seeded `ios_attribution_lag_24h`
   issue.
3. (Optional, depending on the agent's plan:) **Reviewing your history with
   this partner** (`queryUserOfferHistory`) for additional context.
4. The final answer streams in, paragraph by paragraph, naming the iOS
   attribution lag and explaining why the offer hasn't moved.
5. The footer surfaces a **Recommended next step** card with a primary
   button: **Re-check attribution**.

Click **Re-check attribution**.

> "That just fired the same partner webhook we used in Act 2 —
> `attribution_verified`. The drawer closes, the card moves to Continue
> earning, the agent's recommendation became user action became a real
> webhook became an event in the log. Round-trip in one click."

If `ANTHROPIC_API_KEY` is unset, point at the `Demo mode` subtitle in the
footer:

> "When the key is missing we fall back to a recorded streaming response
> from `src/server/ai/anthropic.ts`. The demo never dies; it just runs
> deterministically."

---

## Act 5 — Under the hood (60s)

Open DevTools → **Network** → `EventStream` filter. Show the open SSE
connection.

If you have it handy, hit `/api/trpc/deals.getActivityEvents?input=...` in
a new tab to show the audit log:

> "Every state change you just watched — partner webhooks, status
> transitions, the investigation completing — is here in
> `deals.getActivityEvents`. Same procedure that powers the time-travel
> stretch goal. The UI is a projection of this log."

Optional flex: kill the dev server (or rolling-restart the Vercel
deployment), wait three seconds, restart. The `Live` pill goes amber,
then green. Any partner webhooks fired while the server was down replay
via `Last-Event-ID` on reconnect — the
[`SSE resume` Playwright spec](../playwright/my-activity-v2.spec.ts)
exercises this on every CI run.

---

## Act 6 — What would change in production (30s)

> "Three swaps and we're at production. One: the in-memory event log
> becomes Postgres or Vercel Queues — same `appendEvent` API, different
> backing store. Two: the admin panel goes away and the partner webhook
> route checks a real per-partner HMAC secret, rotated through Vercel env.
> Three: the three scripted agent tools become real attribution-service
> clients. Everything else — the SSE shape, the React Query cache patching,
> the drawer, the recommended-action button — stays exactly the same."

> "Built and deployed in twelve hours. Four PRs, green CI. The
> [v2 plan](investigations/my-activity-v2-live-platform-phases.md)
> documents every cut and trade-off."

---

## Cheat sheet — scenario URLs

| Act | URL |
|---|---|
| 1 (baseline) | `?scenario=mixed` |
| 2 (partner push) | `?scenario=mixed&admin=1` |
| 3 (multi-tab) | Same URL in two tabs |
| 4 (investigation) | `?scenario=needs-attention&admin=1` |
| 5 (audit log) | DevTools → Network → `EventStream` |

## When something doesn't work

- **`Live` pill stays amber → red:** SSE didn't open. Check
  `/api/events/activity` in DevTools Network — should be 200 with
  `Content-Type: text/event-stream`. Most common cause is a Vercel preview
  with a misconfigured runtime; the prod deployment uses Fluid Compute
  defaults and is reliable.
- **Drawer hangs on "Investigating…":** the streaming connection didn't
  open. Hard-refresh and re-click; if that still hangs, unset
  `ANTHROPIC_API_KEY` to force `Demo mode` (deterministic, never blocks).
- **Webhook returns 401:** the simulator signs the body with the demo
  secret. If you changed `PARTNER_HMAC_SECRET` in env, restart the dev
  server.
- **Cards don't morph after a webhook:** check the connection pill — if
  it's amber, SSE is reconnecting and events queue until it opens.
