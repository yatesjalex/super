# My Activity — reward-clarity demo

[![CI](https://github.com/yatesjalex/super/actions/workflows/ci.yml/badge.svg)](https://github.com/yatesjalex/super/actions/workflows/ci.yml)
[![Bugbot](https://img.shields.io/badge/bugbot-enabled-blue)](https://bugbot.io)

A Next.js 15 reimagining of [super.com/earn/activity](https://www.super.com/earn/activity).
Today the page tells you something is happening; this demo tells you **what state every reward is in,
when it was last checked, and what to do if something looks wrong** — using a closed
four-status model (`Needs Attention → In Progress → Tracking → Rewarded`) on top of the existing
`deals.getActivityOfferPlacements` tRPC contract.

Open `?scenario=mixed` to see all four states on one page.

## Quickstart

```bash
pnpm install
pnpm dev
```

Then open [http://localhost:3000/earn/activity](http://localhost:3000/earn/activity).

## Try the scenarios

The same page renders five different fixture slices via a `?scenario=` URL param:

| URL | What it shows |
|---|---|
| [`/earn/activity?scenario=mixed`](http://localhost:3000/earn/activity?scenario=mixed) | **Hero demo** — one card per status, in production order |
| [`/earn/activity?scenario=needs-attention`](http://localhost:3000/earn/activity?scenario=needs-attention) | RETRY + stale pending offers, Ada support stub on `Get support` |
| [`/earn/activity?scenario=in-progress`](http://localhost:3000/earn/activity?scenario=in-progress) | Multi-event offer with milestone progress + earnings line |
| [`/earn/activity?scenario=tracking`](http://localhost:3000/earn/activity?scenario=tracking) | Fresh pending — verifying copy, no CTA |
| [`/earn/activity?scenario=rewarded`](http://localhost:3000/earn/activity?scenario=rewarded) | Completed bucket — gold pill, muted surface |

The scenario filter lives on the server (`src/server/context.ts`) and is forwarded by the tRPC
client (`src/lib/trpcProvider.tsx`) — no UI toggle, safe to leave wired in production.

## v2 — live, explainable, production-shaped

v1 is a snapshot. v2 turns the page into a small but real rewards platform: every state change
is an auditable event, partner webhooks fan out to the browser over SSE, and a Claude-powered
agent will stream its reasoning when you ask **"Why is this stuck?"**. Four pillars:

| Pillar | Source | What to look for |
|---|---|---|
| **Event-sourced ledger** | [`src/server/events/log.ts`](src/server/events/log.ts), [`src/server/events/projection.ts`](src/server/events/projection.ts) | Every mutation appends an `ActivityEvent`; the read path is a deterministic projection. `deals.getActivityEvents` is the audit log. |
| **SSE broadcast + multi-tab sync** | [`app/api/events/activity/route.ts`](app/api/events/activity/route.ts), [`src/lib/realtime/useActivitySubscription.ts`](src/lib/realtime/useActivitySubscription.ts) | One `EventSource` per browser, leader-elected via `BroadcastChannel`, auto-reconnects with `Last-Event-ID` replay. |
| **Partner webhook simulator** | [`app/api/webhooks/partner/route.ts`](app/api/webhooks/partner/route.ts), [`src/features/earn/activity/admin/PartnerSimulator.tsx`](src/features/earn/activity/admin/PartnerSimulator.tsx) | HMAC-signed, idempotent on `(partner_slug, idempotency_key)`. Admin panel gated behind `?admin=1`. |
| **Investigation Agent** | [`src/server/ai/investigate.ts`](src/server/ai/investigate.ts), [`src/features/earn/activity/components/InvestigationDrawer.tsx`](src/features/earn/activity/components/InvestigationDrawer.tsx) | `claude-sonnet-4-6` with prompt caching, extended thinking, tool use, and streaming. Falls back to a recorded response when `ANTHROPIC_API_KEY` is unset. |

**Demo it:** open [`docs/demo-script.md`](docs/demo-script.md) for a 7-minute walkthrough, then
visit the scenarios in this order:

1. [`/earn/activity?scenario=mixed`](http://localhost:3000/earn/activity?scenario=mixed) — baseline.
2. [`/earn/activity?scenario=mixed&admin=1`](http://localhost:3000/earn/activity?scenario=mixed&admin=1) — open the Partner Simulator and fire `attribution_verified` on the Needs attention card.
3. Open the same URL in a second tab to watch both update in lockstep.
4. [`/earn/activity?scenario=needs-attention&admin=1`](http://localhost:3000/earn/activity?scenario=needs-attention&admin=1) — click `Why is this stuck?` on **Hulu+ Live TV** and watch the agent stream.

The full v2 execution plan, with phase budgets, off-ramps, and demo flow, is in
[`docs/investigations/my-activity-v2-live-platform-phases.md`](docs/investigations/my-activity-v2-live-platform-phases.md).

## What's in the demo

- **Closed four-status model**, derived from `bucket + user_offer_activity.status + created_at` in
  [`src/features/earn/activity/lib/deriveActivityStatus.ts`](src/features/earn/activity/lib/deriveActivityStatus.ts) — unknown enum values pass through, never throw.
- **Four card variants** (Tracking / In Progress / Rewarded / Needs Attention) with copy, CTAs,
  and color tied to MUI theme tokens — zero hex strings outside [`src/theme/muiTheme.ts`](src/theme/muiTheme.ts).
- **Manual refresh** with 10s client-side throttle and inline `Checking for updates…` state —
  no websockets, no fake realtime.
- **Ada support stub** that opens a labeled `Dialog` with the would-be JWT payload (`offer_id`,
  `partner_slug`, `derived_status`) — clearly marked `(demo stub)`.
- **Analytics stub** logging Amplitude-shaped events to the console
  ([`src/lib/analytics.ts`](src/lib/analytics.ts)).
- **tRPC mock** of `deals.getActivityOfferPlacements` mirroring the HAR field-for-field —
  `snake_case` on the wire, `data.data` superjson nesting preserved.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 App Router + TypeScript (strict) |
| API | tRPC v11 + `@tanstack/react-query` v5 |
| UI | MUI v6 + Emotion, Poppins via `next/font/google` |
| Validation | Zod |
| Tests | Vitest + Testing Library, Playwright for smokes |

The stack mirrors the architecture documented in [docs/super-architecture.md](docs/super-architecture.md).
Next.js stands in for the real webpack SPA shell to collapse frontend, backend, and deploy into
one repo.

## Quality gates

```bash
pnpm typecheck                 # tsc --noEmit
pnpm test                      # vitest run
pnpm exec playwright test      # v1 smokes + v2 SSE / Investigation / resume specs
pnpm build                     # next build
```

GitHub Actions runs all four gates on every `push` and `pull_request` — see
[`.github/workflows/ci.yml`](.github/workflows/ci.yml). The workflow forces
`ANTHROPIC_API_KEY=""` so the Investigation Agent runs in deterministic
demoMode; live Anthropic calls are exercised via mocked unit tests.

[Bugbot](https://bugbot.io) is also wired into CI and automatically reviews PRs for regressions and bugs.

## Deploy (Vercel)

The app is a stock Next.js 15 App Router project — `vercel --prod` from this directory ships it
as-is, no env vars or build overrides required.

```bash
pnpm dlx vercel login
pnpm dlx vercel link
pnpm dlx vercel --prod
```

Smoke-test by opening each scenario URL (`?scenario=mixed`, `…=needs-attention`, etc.) on the
production hostname in an incognito window.

## Docs

- [docs/demo-script.md](docs/demo-script.md) — 7-minute v2 walkthrough you can run cold against the preview URL
- [docs/investigations/my-activity-v2-live-platform-phases.md](docs/investigations/my-activity-v2-live-platform-phases.md) — v2 execution plan: event log, SSE, Investigation Agent, CI
- [docs/investigations/my-activity-page-progress-improvement-plan.md](docs/investigations/my-activity-page-progress-improvement-plan.md) — problem statement, HAR evidence, four-status model, card anatomy
- [docs/investigations/my-activity-implementation-phases.md](docs/investigations/my-activity-implementation-phases.md) — v1 12-hour execution plan, eight slots, off-ramps, additive scope
- [docs/super-architecture.md](docs/super-architecture.md) — reverse-engineered stack map of the real Super.com surface
- [CLAUDE.md](CLAUDE.md) — agent guardrails for working in this repo

## Requirements

- Node 20+
- pnpm 10+
