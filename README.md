# My Activity — reward-clarity demo

[![CI](https://github.com/yatesjalex/super/actions/workflows/ci.yml/badge.svg)](https://github.com/yatesjalex/super/actions/workflows/ci.yml)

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

- [docs/investigations/my-activity-page-progress-improvement-plan.md](docs/investigations/my-activity-page-progress-improvement-plan.md) — problem statement, HAR evidence, four-status model, card anatomy
- [docs/investigations/my-activity-implementation-phases.md](docs/investigations/my-activity-implementation-phases.md) — 12-hour execution plan, eight slots, off-ramps, additive scope
- [docs/super-architecture.md](docs/super-architecture.md) — reverse-engineered stack map of the real Super.com surface
- [CLAUDE.md](CLAUDE.md) — agent guardrails for working in this repo

## Requirements

- Node 20+
- pnpm 10+
