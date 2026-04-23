# Partner webhook: `attribution_failed` needs two fires before the card moves

**Reported:** 2026-04-23 — admin firing `attribution_failed` from the Partner
Simulator on `superalexyates.com`. First fire does nothing visible; second
fire moves the card into Needs Attention.

**Evidence:** [`2026-04-23-partner-webhook-double-fire.har`](./2026-04-23-partner-webhook-double-fire.har)

## TL;DR

On Vercel Fluid Compute, the webhook POST and the SSE/polling channel the
client hydrates from can land on different Node.js instances with divergent
in-memory state. [`translatePartnerWebhook`](../../src/server/webhooks/translate.ts)
emitted `_bucket` in the `offer_updated` patch only when the *server's* local
snapshot bucket differed from the target. When the lambda that handled the
webhook had never observed prior traffic, it already sat in the "canonical"
bucket, so the patch shipped without `_bucket` and the client — whose view
had advanced on a different lambda — kept the offer in its old bucket.
[`deriveActivityStatus`](../../src/features/earn/activity/lib/deriveActivityStatus.ts)
short-circuits on `bucket === 'in_progress'` before it ever looks at `status`,
so a `RETRY` status update with no bucket move silently rendered as *In
Progress* instead of *Needs Attention*.

## Forensics

From the HAR, for offer `a7b3c1d4-...` (the seeded Needs Attention card that
the admin first pushed into `in_progress` via `attribution_verified`):

| # | t (UTC)        | event_name            | from → to                 | patch `_bucket`? |
|---|----------------|-----------------------|---------------------------|------------------|
| 1 | 08:32:28.352   | attribution_failed    | RETRY → RETRY             | **missing**      |
| 2 | 08:32:33.009   | attribution_failed    | IN_PROGRESS → RETRY       | `pending`        |
| 3 | 08:32:38.910   | attribution_verified  | RETRY → IN_PROGRESS       | `in_progress`    |
| 4 | 08:32:40.009   | attribution_verified  | IN_PROGRESS → IN_PROGRESS | missing (ok)     |
| 5 | 08:32:43.133   | attribution_failed    | RETRY → RETRY             | **missing**      |
| 6 | 08:32:44.898   | attribution_failed    | IN_PROGRESS → RETRY       | `pending`        |

Webhooks #1 and #5 both hit a lambda whose in-memory snapshot already sat in
`pending` (hence `from: RETRY`), so the `_bucket !== 'pending'` guard in
`translate.ts` skipped emitting the field. The client's view — served by a
different instance — still had the offer in `in_progress`. Applying the
status-only patch flipped `status` to `RETRY` but left the offer stranded in
`in_progress`; `deriveActivityStatus` returned `'in_progress'` because the
bucket check fires before the RETRY check.

Webhooks #2 and #6 hit lambdas whose snapshot was `in_progress`, so the
`_bucket: 'pending'` was included and the client finally reconciled.

The `event_seq` numbers confirm cross-instance drift: #5's response starts
at `seq=15`, matching where #3's instance left off, not where #4's did
(`seq=20`).

## Fix

Always emit the canonical `_bucket` in `attribution_verified`,
`attribution_failed`, and `reward_paid` patches. When server and client agree
the write is a no-op; when they disagree it self-heals the client view.
Regression covered in [`translate.test.ts`](../../src/server/webhooks/translate.test.ts)
under `cross-instance drift regression`.
