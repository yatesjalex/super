# super

Reward-clarity redesign for Super.com's `My Activity` page — implementation repo
for the plan documented under `docs/investigations/`.

## The demo

A Next.js 15 App Router app that will host the four-status activity model
(`Needs Attention → In Progress → Tracking → Rewarded`) at `/earn/activity`,
built against a local tRPC mock of `deals.getActivityOfferPlacements`.

This is **Slot 1** of the [12-hour execution plan](docs/investigations/my-activity-implementation-phases.md):
scaffold only. Routes render placeholders. Backend, cards, page assembly,
interactions, tests, and deploy land in Slots 2–8.

## Quickstart

```bash
pnpm install
pnpm dev
```

Then open:

- http://localhost:3000 — landing page with link into the demo
- http://localhost:3000/earn/activity — My Activity (placeholder in Slot 1)

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 App Router + TypeScript |
| UI kit | MUI v6 + Emotion |
| Font | Poppins via `next/font/google` |
| API (from Slot 2) | tRPC v11 + `@tanstack/react-query` v5 |
| Validation | Zod |

The stack is locked to match the real Super traffic surface documented in
[docs/super-architecture.md](docs/super-architecture.md) — tRPC over
`/snapcommerce/api/trpc/*`, MUI + Poppins, custom JWT session. Next.js is
used instead of the real webpack SPA shell for speed.

## Docs

| Document | What it covers |
|---|---|
| [docs/super-architecture.md](docs/super-architecture.md) | Reverse-engineered stack map: edge, frontend, tRPC API surface, data plane, third-party integrations, auth, observability |
| [docs/investigations/my-activity-page-progress-improvement-plan.md](docs/investigations/my-activity-page-progress-improvement-plan.md) | Problem statement, HAR findings, proposed four-status UX model, card anatomy, freshness strategy |
| [docs/investigations/my-activity-implementation-phases.md](docs/investigations/my-activity-implementation-phases.md) | 12-hour execution plan — eight slots, cuts from the full plan, off-ramps, and an additive-scope table |

## Requirements

- Node 20+
- pnpm 10+
