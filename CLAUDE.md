# CLAUDE.md

Guidance for Claude (and other AI agents) working in this repo. Read this first.

This file is **best-practices first**. Hard scope locks are gone — the project is in a polish-and-extend phase, and you should feel free to add features, refactor for clarity, and improve the design. The locks below are about *how* to build (stack, naming, fidelity to Super's architecture), not *what* to build.

---

## 1. What this repo is

A **from-scratch demo and reference implementation** inspired by Super.com's **My Activity** surface — live at [https://www.super.com/earn/activity](https://www.super.com/earn/activity) (auth required to view real state). The repo demonstrates a four-state user-facing reward-tracking model (Tracking / In Progress / Rewarded / Needs Attention) layered on top of a Super-style tRPC backend.

- **Not inside Super's private codebase.** We do not have their source.
- **Architecture, naming, and API shape mirror** publicly-observable HAR traffic and the reverse-engineered architecture doc — that's the *fidelity* requirement, and it stays even as scope grows.
- **Status:** v1 is shipped (Slots 1–8 complete, deployed to Vercel). v2+ is open-ended polish + additive scope. Adding new tRPC procedures, new pages, new statuses, etc., is now welcome — see §5.

---

## 2. Background reading (skim before non-trivial changes)

These exist for context. They are not gospel — they document *what was built* and *why*, but they may lag behind the code. When in doubt, trust the code and update the docs.

1. [`docs/super-architecture.md`](docs/super-architecture.md) — Reverse-engineered overview of Super's stack (React SPA, tRPC gateway at `/snapcommerce/api/trpc/*`, MUI, Poppins, Amplitude, custom JWT auth). The reference model for technical decisions.
2. [`docs/investigations/my-activity-page-progress-improvement-plan.md`](docs/investigations/my-activity-page-progress-improvement-plan.md) — The original product/eng investigation: four-state model, API shape, card anatomy, design notes, HAR evidence.
3. [`docs/investigations/my-activity-implementation-phases.md`](docs/investigations/my-activity-implementation-phases.md) — The original 12-hour execution plan. Slots 1–8 are shipped; the additive scope table at the end is a good source of ideas (not a constraint).

If a question can be answered from these docs, prefer linking to them over restating their content.

---

## 3. Tech stack (locked — these are quality decisions, not scope)

The stack mirrors Super's real architecture where feasible. Don't propose changing the stack itself — these locks exist so we stay legible to anyone who knows Super's surface.

| Layer | Choice | Mirrors Super? |
|---|---|---|
| Language | **TypeScript** (strict mode) | Yes |
| Framework | **Next.js 15 App Router** | Demo deviation. Super uses a webpack-built React SPA. Next.js collapses frontend + backend + deploy. Runtime behavior is indistinguishable for our purposes. |
| Runtime | **Node.js** (under Next.js, default Vercel Fluid Compute) | Yes |
| API | **tRPC v11 + @tanstack/react-query v5** | Yes — matches `/snapcommerce/api/trpc/{router}.{procedure}` |
| Validation | **Zod** | Likely — standard pairing with tRPC |
| UI kit | **Material UI v6 + Emotion** | Yes |
| Font | **Poppins** via `next/font/google` | Yes (observed in HAR) |
| Unit tests | **Vitest + Testing Library** | — |
| E2E | **Playwright** | — |
| Package manager | **pnpm** | — |
| Deploy | **Vercel** | Demo deviation. Super runs on AWS. Vercel gives us preview URLs per PR. |
| Analytics | `console.log('track', event, props)` stub with Amplitude-shaped events | Amplitude is the real tool; stub avoids leaking a key. |

**Avoid (without an explicit reason):**
- A different framework (Remix, Vite + Express, SvelteKit)
- A different API style (REST, GraphQL) — observed contract is tRPC
- A different UI kit (shadcn, Chakra, Tailwind-only) — MUI is what Super uses
- CSS Modules / plain CSS — use MUI's `sx` prop and theme tokens

If you genuinely think the stack is wrong for a specific task, raise it before swapping.

---

## 4. Best practices (these are the load-bearing rules)

These keep the demo legible and correct. Follow them everywhere.

### 4.1 tRPC procedures mirror Super's path & shape conventions

- **Path prefix:** `/snapcommerce/api/trpc/{router}.{procedure}` — yes, the `snapcommerce` prefix stays. It's a tell that Super was formerly SnapCommerce; the codebase still carries the name.
- **Naming:** verb-prefixed procedures: `getActivityOfferPlacements`, `createActivityOfferPlacement`, `updateActivityOfferPlacement`, `deleteActivityOfferPlacement`, etc. Singular for single-entity ops, plural for collection reads.
- **Response envelope:** `{ result: { data: { data: <payload> } } }` — the doubly-nested `data.data` is how tRPC superjson-wraps payloads. Don't flatten it.
- **Mutations** throw `TRPCError` with proper codes (`NOT_FOUND`, `BAD_REQUEST`, `UNAUTHORIZED`) — never plain `Error`. The client branches on `code`.

### 4.2 Field names are snake_case on the wire

Zod schemas and JSON fixtures use **snake_case** to match the HAR exactly:

- `user_offer_activity`, `last_completed_at`, `started_at`, `icon_url`, `redirect_url`, `partner_slug`, `offer_status`, `is_completed`, `display_order`, `payout_boost_factor`, `featured_copy`, etc.

Convert to camelCase **only inside** React components / hooks. Don't "fix" the API to be camelCase — that breaks fidelity with Super's real contract. Same convention for any new procedures you add.

### 4.3 Default user-facing statuses

The shipped UX uses four statuses: **`tracking`, `in_progress`, `rewarded`, `needs_attention`**. These are the defaults — keep using them unless a feature genuinely needs another. If you do add a fifth, update the type union, the derive function, the StatusPill colors, and the docs together.

Avoid surfacing the word "stale" to users — freshness is a cue (`"Last updated 2 min ago"`), not a status.

### 4.4 Unknown enum values are pass-through, never throw

`user_offer_activity.status` was observed with only `RETRY` and `IN_PROGRESS`, but the production enum is larger. `deriveActivityStatus()` and similar functions must treat unknown enum values as pass-through and fall back to bucket + recency. No exceptions on unrecognized strings — defensive parsing keeps the demo from crashing on data shapes you haven't seen.

### 4.5 Freshness model

- "Last updated" is derived from React Query's `dataUpdatedAt`, formatted via `Intl.RelativeTimeFormat`.
- Manual refresh = `queryClient.invalidateQueries([...])` with a 10s client-side throttle.
- v1 copy avoids "live"/"realtime" since there's no push channel.
- **SSE is welcome for v2+.** It's the right primitive (one-way, HTTP, clean on Vercel Functions). When you add it, document the contract (signal-only vs payload-carrying, reconnection, scripted fake backend) and decide whether the manual refresh button stays or becomes a connection-status indicator.
- WebSockets and long-polling stay out — SSE is the right tool.

### 4.6 Mutations and in-memory state

The fixture-backed store in [`src/server/routers/deals.ts`](src/server/routers/deals.ts) is in-memory and per-process. That's fine for a demo: data resets on server restart and on cold starts in production. If a feature needs persistence, introduce it deliberately (e.g., Vercel KV / Postgres marketplace integration) rather than smuggling it in.

For tests: use `__resetActivityStore()` in `beforeEach`/`afterEach` to keep tests isolated. Use `appRouter.createCaller(ctx)` to invoke procedures directly without an HTTP boundary.

---

## 5. Working on this repo

### Adding features is encouraged

The original v1 sprint had hard off-ramps; those are **gone**. You can:

- Add new tRPC procedures (mirror the conventions in §4.1)
- Build new pages or surfaces (e.g. offer detail drawer, settings)
- Add new statuses, sections, or card variants (update §4.3 if you do)
- Add SSE for live updates (see §4.5)
- Iterate aggressively on design — color, spacing, typography, motion
- Wire up other observed tRPC procedures (`rewardsArbiter.*`, `credits.*`, `subscriptions.*`, `user.*`) when useful
- Introduce abstractions when they have at least two real callers
- Refactor or restructure code that's grown awkward

### Still worth being deliberate about

- **Hypothetical-future props.** Don't add props "for flexibility" that no caller uses. Add them when you have the second caller.
- **Lock-in tests.** Tests should pin user-visible behavior, not implementation details. Don't test that a function is called with specific args when you could test the resulting render.
- **Renaming snake_case API fields to camelCase at the wire layer.** Don't.
- **Comments that explain WHAT.** Well-named identifiers do that. Comments earn their keep when they explain WHY (a constraint, a workaround, a non-obvious invariant).
- **Validation on internal paths.** Trust the Zod schema at the API boundary. Don't re-validate downstream.

### Out of scope by default (but you can pull them in if needed)

These were historically out-of-scope; they're now "ask first or note as follow-up if it's a side quest, but build them if they're the actual ask":

- Real Ada chatbot integration (the mock dialog is the demo)
- Mobile push notifications (SSE is the right primitive)
- Broader Earn redesign or top-nav changes (different surface; bigger blast radius)

---

## 6. File layout

Match this structure. Don't relocate existing code without a reason.

```
repo-root/
├─ CLAUDE.md                             # this file
├─ README.md
├─ docs/
│  ├─ super-architecture.md
│  └─ investigations/
│     ├─ my-activity-page-progress-improvement-plan.md
│     └─ my-activity-implementation-phases.md
├─ src/
│  ├─ server/
│  │  ├─ trpc.ts                         # initTRPC + base procedure
│  │  ├─ context.ts                      # reads ?scenario= from request
│  │  ├─ fixtures/scenarios.json         # one fixture, filtered by scenario
│  │  └─ routers/
│  │     ├─ _app.ts                      # app router composition
│  │     ├─ deals.ts                     # getActivityOfferPlacements + CRUD mutations
│  │     └─ deals.test.ts                # vitest, uses createCaller + __resetActivityStore
│  ├─ features/earn/activity/
│  │  ├─ components/                     # MyActivityPageHeader, ActivitySection, OfferActivityCard.*, etc.
│  │  ├─ hooks/                          # useActivityOfferPlacements, useRefreshActivity
│  │  └─ lib/                            # deriveActivityStatus (pure, unit-tested), formatRelative
│  ├─ lib/
│  │  ├─ trpc/                           # tRPC client + provider
│  │  └─ analytics.ts                    # console.log stub
│  └─ theme/
│     └─ muiTheme.ts                     # MUI createTheme with status palette
├─ app/
│  ├─ layout.tsx                         # ThemeProvider, font, trpc provider
│  ├─ page.tsx                           # redirects to /earn/activity
│  ├─ earn/activity/page.tsx             # MyActivityPage
│  └─ api/trpc/[trpc]/route.ts           # Next App Router tRPC handler
├─ playwright/
│  └─ my-activity.spec.ts
└─ package.json
```

---

## 7. Commands

```bash
# Dev loop
pnpm install
pnpm dev                       # localhost:3000/earn/activity

# Quality gates (run before pushing)
pnpm typecheck                 # tsc --noEmit
pnpm test                      # vitest run
pnpm exec playwright test      # end-to-end

# Demo scenarios (path mirrors https://www.super.com/earn/activity)
/earn/activity                          # defaults to mixed
/earn/activity?scenario=mixed
/earn/activity?scenario=tracking
/earn/activity?scenario=in-progress
/earn/activity?scenario=rewarded
/earn/activity?scenario=needs-attention

# Deploy
vercel                         # preview
vercel --prod                  # production
```

---

## 8. When in doubt

- **Adding a new tRPC procedure:** mirror §4.1 conventions exactly — verb-prefix the procedure, snake_case on the wire, throw `TRPCError` with proper codes, return the `{ data: ... }` envelope.
- **Adding a new status:** update §4.3, the type union, `deriveActivityStatus`, the `StatusPill` colors, and the relevant card variants together.
- **Stack deviation tempting:** see §3 — the locks are about quality and Super-fidelity. Raise it before swapping.
- **Tests failing and you're tempted to delete them:** don't. Fix the code or skip the test with a written reason.

---

## 9. Maintenance of this file

Update CLAUDE.md when:

- A new convention emerges (e.g., a naming rule that's been broken twice).
- A best-practice changes (e.g., we adopt a new approach to a recurring problem).
- A stack decision changes (rare).
- Background reading docs are added or significantly restructured.

Do **not** update CLAUDE.md with:

- Current todo state (use TodoWrite or PR descriptions).
- Recently fixed bugs (that's git history).
- Generic coding advice already in the system prompt.
- Duplicated content from investigation docs — link to them instead.

Keep this file scannable — under ~250 lines. Every future session loads it.
