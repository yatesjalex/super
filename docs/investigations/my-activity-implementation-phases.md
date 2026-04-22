# My Activity — Phased Execution Plan (nothing → deployed demo)

**Companion to:** [my-activity-page-progress-improvement-plan.md](my-activity-page-progress-improvement-plan.md)
**Purpose:** Ordered, agent-sized tasks that take this repo from *empty* to a *deployed, tested, designed* demo of the improved My Activity page.
**Scope:** My Activity page only. Everything else (side drawer, full Super rewards platform) is stub or out of scope.

---

## 0. Ground Rules

- **Each task is sized for one agent in one focused session** (~1–4 hours). Not a one-line commit, not a week-long epic.
- **Each phase ends at a mergeable PR.** Trunk-based; no long-lived feature branches.
- **Backend and domain logic ship before design.** Design lands when the data contract is locked and primitives have a shape to style.
- **Tests are bundled with their feature**, not saved for the end — except for a final E2E + a11y sweep at Phase 7.
- **"Deploy early, deploy often."** Vercel preview deploys are enabled from Phase 0; production deploy is Phase 8, but every PR gets a URL.

### Agent task anatomy

Every task below includes:

| Field | What it means |
|---|---|
| **Goal** | One-line intent an agent can act on cold |
| **Depends on** | Upstream tasks that must be complete |
| **Parallel with** | Tasks that can run at the same time |
| **Deliverables** | Concrete files / artifacts produced |
| **Acceptance** | How we know it's done (verifiable) |
| **Size** | Rough hours — sanity check, not a promise |

---

## 1. Recommended Stack

Chosen to stay faithful to `super-architecture.md` while keeping the demo fast to build and deploy.

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Fastest React + tRPC + Vercel path. *Note: real Super uses webpack + custom SPA shell — Next.js is a pragmatic demo deviation, not a mirror.* |
| API | **tRPC v11 + @tanstack/react-query v5** | Matches observed `/snapcommerce/api/trpc/*` surface |
| UI kit | **Material UI v6 + Emotion** | Matches Super's stated stack |
| Font | **Poppins** via `next/font/google` | Matches HAR |
| Validation | **Zod** | Pairs natively with tRPC |
| Unit tests | **Vitest + Testing Library** | Fast, TS-first |
| E2E | **Playwright** | One command, all browsers |
| A11y | **@axe-core/playwright** | Gate on real violations |
| Component preview | **Storybook 8** | Makes design handoff & visual regression trivial |
| Package manager | **pnpm** | Fast, deterministic |
| Deploy | **Vercel** | One click, preview per PR |
| Analytics (demo) | Console-log stub with the event shape from the investigation plan | Avoids an Amplitude key in a demo |

**Folder layout** (target, not enforced now):

```
repo-root/
├─ apps/
│  └─ web/                         # Next.js app
│     ├─ src/
│     │  ├─ app/
│     │  │  ├─ layout.tsx
│     │  │  ├─ page.tsx            # redirects to /earn/activity
│     │  │  └─ earn/activity/
│     │  │     └─ page.tsx         # MyActivityPage
│     │  ├─ server/
│     │  │  ├─ trpc.ts
│     │  │  ├─ context.ts
│     │  │  └─ routers/
│     │  │     ├─ _app.ts
│     │  │     └─ deals.ts         # getActivityOfferPlacements
│     │  ├─ features/earn/activity/
│     │  │  ├─ components/
│     │  │  ├─ hooks/
│     │  │  ├─ lib/
│     │  │  ├─ __fixtures__/
│     │  │  └─ __tests__/
│     │  ├─ lib/trpc/              # tRPC client + provider
│     │  ├─ theme/                 # MUI theme + design tokens
│     │  └─ test/                  # test harness helpers
├─ docs/investigations/            # already here
├─ .storybook/
├─ playwright/
├─ package.json
├─ tsconfig.json
└─ README.md
```

---

## 2. Phase Map

```mermaid
flowchart LR
    P0[Phase 0<br/>Foundation] --> P1[Phase 1<br/>Backend<br/>Contract]
    P1 --> P2[Phase 2<br/>Domain<br/>Logic]
    P2 --> P3[Phase 3<br/>Design<br/>Handoff]
    P3 --> P4[Phase 4<br/>UI Build]
    P4 --> P5[Phase 5<br/>Page<br/>Assembly]
    P5 --> P6[Phase 6<br/>Interactions]
    P6 --> P7[Phase 7<br/>Quality]
    P7 --> P8[Phase 8<br/>Ship]

    style P3 fill:#fef3c7,stroke:#d97706,color:#78350f
    style P8 fill:#dcfce7,stroke:#16a34a,color:#14532d
```

**Where design enters:** Phase 3, after the data contract is locked (Phase 1) and the derivation logic is unit-tested (Phase 2), and before any variant styling begins (Phase 4).

### Parallelism map

| Can run in parallel | Notes |
|---|---|
| Task 1.2 ↔ Task 2.1 | Scenario switcher and pure-function derivation are independent once the schema is locked in 1.1 |
| Task 3.2 (design generation) ↔ Task 2.1 | If design agent has enough of 1.1's fixtures, they can start while 2.1 wraps |
| Task 4.1 ↔ Task 4.2 (late) | Primitives first, but variants can start once StatusPill + MilestoneProgress are in |
| Task 7.1 ↔ Task 7.2 | Component tests and E2E don't share files |

Everything else is strictly sequential.

---

# Phase 0 — Foundation

**Outcome:** An empty but *deployable* Next.js + tRPC + MUI app, with CI running tests and a Vercel preview URL on every PR.

## Task 0.1 — Scaffold the app

- **Goal:** Stand up a working Next.js + TypeScript + tRPC + MUI skeleton that renders a placeholder at `/earn/activity`, has tests running green, and deploys to Vercel preview on PR.
- **Depends on:** nothing
- **Parallel with:** none
- **Deliverables:**
  - `apps/web/` with Next.js 15 App Router, TypeScript strict mode, pnpm workspace
  - `@trpc/server` + `@trpc/client` + `@tanstack/react-query` wired with a minimal `healthcheck` query returning `"ok"`
  - MUI theme provider stub (Poppins via `next/font`, default MUI palette — tokens come in Phase 3)
  - Root layout + `/earn/activity/page.tsx` rendering `<h1>My Activity (coming soon)</h1>`
  - Vitest config with one passing sanity test
  - Playwright config with one passing smoke test (`page.goto('/earn/activity')` → `h1` visible)
  - ESLint + Prettier + `tsc --noEmit` in `pnpm check`
  - `.github/workflows/ci.yml` running `pnpm check`, unit, and Playwright on PR
  - Vercel project linked; preview URL posted to PR comment
  - `README.md` with one-line how-to-run
- **Acceptance:**
  - `pnpm install && pnpm check && pnpm test && pnpm e2e` all green locally
  - Opening a PR publishes a Vercel preview that shows the placeholder page
  - CI passes on the PR
- **Size:** ~3h

---

# Phase 1 — Backend & Data Contract

**Outcome:** The tRPC procedure that powers the page is implemented against a realistic fixture set. The contract is *locked* here so design and frontend can build against stable data.

## Task 1.1 — Implement `deals.getActivityOfferPlacements` with Zod schemas and fixtures

- **Goal:** Recreate the observed tRPC procedure verbatim in shape and naming. Serve data from versioned JSON fixtures.
- **Depends on:** Task 0.1
- **Parallel with:** none (this is the blocker for everything)
- **Deliverables:**
  - `apps/web/src/server/routers/deals.ts`:
    - Zod schemas for `Offer`, `OfferEvent`, `UserOfferActivity`, `ActivityPlacementsResponse`
    - Procedure: `getActivityOfferPlacements` accepting `{ device_platform: 'android' | 'ios' | 'web' }`, returning `{ pending, in_progress, completed }`
  - Field names **mirror the HAR exactly** (snake_case on the wire — `user_offer_activity`, `last_completed_at`, etc.). See §4.2 of the companion plan.
  - `apps/web/src/features/earn/activity/__fixtures__/`:
    - `scenario.empty.json` — all buckets empty
    - `scenario.needs-attention.json` — 2 pending with `status: "RETRY"`, older than 1h
    - `scenario.tracking.json` — 1 pending with `status: "INITIATED"` and `created_at` within 5 min (uses an enum value beyond what HAR shows; documented as inferred)
    - `scenario.in-progress.json` — 1 in_progress with 3 of 10 events completed, as in the HAR
    - `scenario.rewarded.json` — 1 completed with all events done
    - `scenario.mixed.json` — one item in each state (the demo hero fixture)
  - Fixture loader in `apps/web/src/server/fixtures.ts`:
    - Reads scenario name from `ctx` (populated in Task 1.2) — defaults to `mixed`
    - Validates every fixture through the Zod schema at boot time so a malformed fixture fails fast
  - Unit tests in `apps/web/src/server/routers/__tests__/deals.test.ts`:
    - Every scenario parses, round-trips through the router, and returns the expected bucket counts
    - Schema rejects a bad fixture (negative test)
- **Acceptance:**
  - `curl /api/trpc/deals.getActivityOfferPlacements?input=%7B%22device_platform%22%3A%22android%22%7D` returns the `mixed` scenario in the exact shape of the HAR
  - All scenario fixtures validate green
  - Tests cover at least: schema pass/fail, each bucket's item count per scenario, all `user_offer_activity.status` values present
- **Size:** ~3h

## Task 1.2 — Scenario switcher

- **Goal:** Pick which fixture the API serves via URL query param or header, so we can demo any state deterministically.
- **Depends on:** Task 1.1
- **Parallel with:** Task 2.1
- **Deliverables:**
  - Server: tRPC `context` reads `x-demo-scenario` header **and** `?scenario=` query param; header wins; validates against the known scenario list; falls back to `mixed`
  - Client: a dev-only floating `<ScenarioPicker />` component (gated on `NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_DEMO === '1'`) that sets the query param on the URL and invalidates the query on change
  - The tRPC client forwards the current scenario as `x-demo-scenario` on each request
  - Tests: unit test on the context helper + one Playwright test that toggles scenarios and asserts rendered card count
- **Acceptance:**
  - Navigating to `/earn/activity?scenario=needs-attention` shows the Needs Attention fixture
  - Switching via the picker triggers a refetch and the UI updates
  - Picker is invisible in production unless `NEXT_PUBLIC_DEMO=1`
- **Size:** ~1.5h

---

# Phase 2 — Domain Logic

**Outcome:** The pure function that translates server state into user-facing status is written and exhaustively tested. This is the contract both the card and the design brief depend on.

## Task 2.1 — `deriveActivityStatus` + `formatRelative` + tests

- **Goal:** Produce two pure functions that contain all the branching logic of the feature. No JSX, no hooks, no MUI.
- **Depends on:** Task 1.1 (for types and fixtures)
- **Parallel with:** Task 1.2
- **Deliverables:**
  - `apps/web/src/features/earn/activity/lib/deriveActivityStatus.ts`:
    ```ts
    export type ActivityStatus =
      | 'tracking'
      | 'in_progress'
      | 'rewarded'
      | 'needs_attention';

    export function deriveActivityStatus(args: {
      bucket: 'pending' | 'in_progress' | 'completed';
      userOfferActivity: { status: string | null; created_at: string | null };
      events: { is_completed: boolean | null }[];
      now?: Date; // injectable for tests
    }): ActivityStatus;
    ```
  - Decision rules (from §7 of the companion plan):
    - `completed` → `rewarded`
    - `in_progress` → `in_progress`
    - `pending` + `status === 'RETRY'` → `needs_attention`
    - `pending` + `created_at` older than 1h → `needs_attention`
    - `pending` otherwise → `tracking`
    - Unknown bucket → safe fallback to `tracking`; never throws
  - `apps/web/src/features/earn/activity/lib/formatRelative.ts`:
    - Wraps `Intl.RelativeTimeFormat('en-US')`
    - Input: ISO string + optional `now`; Output: `"Just now"`, `"2 min ago"`, `"3 h ago"`, `"2 d ago"`
    - Pluralization correct for 0 / 1 / many
  - Tests covering every branch, with a frozen `now` and a table of fixtures — including **pass-through for unknown `user_offer_activity.status` values** (never throws, defaults based on bucket + recency)
- **Acceptance:**
  - 100% branch coverage on both files (enforced in Vitest config)
  - Tests run in < 1s
  - No React / MUI / Next imports in either file
- **Size:** ~2h

---

# Phase 3 — Design Handoff ⬅ **Design enters here**

**Outcome:** A designer (human or Claude-as-designer) produces mockups and tokens. The brief is built *from* the work already done, not ahead of it.

## Task 3.1 — Compile the design brief

- **Goal:** Package the investigation plan + the live primitives + the locked data contract into a single brief a designer can act on.
- **Depends on:** Task 1.1, Task 2.1
- **Parallel with:** none
- **Deliverables:**
  - `docs/design/my-activity-design-brief.md` containing:
    - The four-status model from the investigation (`§7`)
    - The card anatomy spec (`§11`)
    - What the design should / should not do (`§14.2–14.4`)
    - Screenshots of each scenario running in the dev build (take them from the scenario picker)
    - Links to the fixture JSONs so the designer has real props to design against
    - A token request list: colors per status pill, surface elevations, spacing scale, typographic scale, progress bar height
    - Explicit non-goals: "do not redesign the drawer," "do not add a fifth status"
  - Screenshots committed under `docs/design/assets/` (PNG, 1x and 2x) — tracking, in-progress, rewarded, needs-attention
- **Acceptance:**
  - A designer reading the brief and nothing else can produce mockups
  - All four states have a committed screenshot
- **Size:** ~1.5h

## Task 3.2 — Design mockups (design session)

- **Goal:** Produce final visual mockups + a design-token spec.
- **Depends on:** Task 3.1
- **Parallel with:** Task 2.1 (if the brief is partially ready)
- **Who runs it:** Designer — can be a Claude session scoped with the `frontend-design` skill, or a human in Figma.
- **Deliverables:**
  - `docs/design/mockups/` — PNG or SVG of all four card variants + the page overall, at desktop and mobile breakpoints
  - `docs/design/tokens.json` with the final token values the engineer will apply in Task 3.3. Shape:
    ```json
    {
      "color": {
        "status": { "tracking": "...", "in_progress": "...", "rewarded": "...", "needs_attention": "..." },
        "surface": { "card": "...", "card_hover": "..." }
      },
      "spacing": { "card_padding": "...", "section_gap": "..." },
      "radius": { "card": "...", "pill": "..." },
      "shadow": { "card": "...", "card_hover": "..." },
      "typography": { "card_title": {...}, "pill": {...}, "meta": {...} }
    }
    ```
  - One paragraph of rationale per variant (why these choices)
- **Acceptance:**
  - Tokens file parses as valid JSON and covers every token referenced in the mockups
  - Mockups show all four variants in both breakpoints
  - Product sign-off recorded (comment on PR is fine)
- **Size:** 2–4h (depending on who runs it)

## Task 3.3 — Apply design tokens to the MUI theme

- **Goal:** Wire tokens into the MUI theme so every downstream component pulls from the same source of truth.
- **Depends on:** Task 3.2
- **Parallel with:** none (Phase 4 is blocked on this)
- **Deliverables:**
  - `apps/web/src/theme/tokens.ts` — imports `docs/design/tokens.json` (typed) and re-exports as typed constants
  - `apps/web/src/theme/muiTheme.ts` — MUI `createTheme` call consuming `tokens.ts`: palette (primary/secondary/info/success/warning + custom `status` slot), typography (Poppins), shape.borderRadius, shadows
  - A `<ThemeProvider>` wrapping the app in `layout.tsx`
  - A visual smoke route `/theme-preview` that renders swatches of each token — used for manual verification and for screenshots during design review
  - Storybook `preview.tsx` uses the same theme (so stories match prod)
- **Acceptance:**
  - `pnpm dev` → `/theme-preview` renders all swatches from tokens, not from hardcoded colors
  - A grep for hardcoded `#` hex colors in `apps/web/src` returns only `tokens.ts`
- **Size:** ~2h

---

# Phase 4 — UI Build

**Outcome:** All card primitives and variants exist in Storybook, driven by the tokens from Phase 3 and the types from Phase 1.

## Task 4.1 — Build shared primitives

- **Goal:** The small composable pieces every variant reuses.
- **Depends on:** Task 3.3
- **Parallel with:** none (Task 4.2 depends on these)
- **Deliverables:**
  - `components/StatusPill.tsx` — props: `{ status: ActivityStatus }`; renders the correct color + label
  - `components/MilestoneProgress.tsx` — props: `{ completed, total, earnedCents, totalCents }`; renders `1 / 10 missions · $0 / $127.88 earned` + `<LinearProgress variant="determinate" />` with the right `aria-valuenow`
  - `components/RelativeTimestamp.tsx` — props: `{ iso: string; prefix?: string }`; uses `formatRelative` from Task 2.1; ticks every 30s via a single shared interval (not a timer per component)
  - `components/SectionHeader.tsx` — props: `{ label, count }`; hides when `count === 0`
  - `components/OfferActivityCardShell.tsx` — layout scaffold: icon slot, title slot, pill slot, body slot, meta slot, cta slot. Variants plug into slots.
  - Storybook stories for each, with at least the "happy" + "edge" case (long title, 0 count, very old timestamp)
- **Acceptance:**
  - Storybook runs, all 5 primitives visible, no console errors
  - Unit tests cover label text for every status pill and every relative-time bracket
- **Size:** ~3h

## Task 4.2 — Build the four card variants

- **Goal:** `OfferActivityCard` with a variant chosen by `deriveActivityStatus`.
- **Depends on:** Task 4.1
- **Parallel with:** none (but sub-variants can be split across agents if needed)
- **Deliverables:**
  - `components/OfferActivityCard.tsx` — picks the variant and renders via `OfferActivityCardShell`
  - `components/OfferActivityCard.Tracking.tsx` — info pill, verifying copy, `Started X ago`, no CTA
  - `components/OfferActivityCard.InProgress.tsx` — green pill, `MilestoneProgress`, "Up next: {event.name} — ${payout}", card clickable (href to `/earn/offer/:id`)
  - `components/OfferActivityCard.Rewarded.tsx` — gold/success pill, "Earned $X · Completed Y ago", muted card
  - `components/OfferActivityCard.NeedsAttention.tsx` — warning pill, "We didn't detect your activity yet", `Get support` (primary) + `Try again` (secondary, calls `offer.redirect_url`)
  - Storybook story for each variant, using one fixture per scenario from Task 1.1
  - Snapshot tests for each variant (Testing Library + `toMatchSnapshot` on the accessibility tree, not the DOM)
- **Acceptance:**
  - Open Storybook → 4 stories render with correct pill, copy, and CTA presence
  - Snapshot tests committed
  - Keyboard tab order inside each card is logical (card first, then CTAs)
- **Size:** ~4h

---

# Phase 5 — Page Assembly

**Outcome:** The real `/earn/activity` route renders the real data through the real variants.

## Task 5.1 — `MyActivityPage` with sections, header, and states

- **Goal:** Wire the tRPC query, sort items into sections in the prescribed order, render the header, and handle loading / empty / error states.
- **Depends on:** Task 4.2
- **Parallel with:** none
- **Deliverables:**
  - `hooks/useActivityOfferPlacements.ts` — wraps `trpc.deals.getActivityOfferPlacements.useQuery` with `refetchOnWindowFocus: true`, `staleTime: 30_000`; returns `{ status, inProgress, tracking, rewarded, needsAttention, isLoading, isError, lastSyncedAt }` where the bucketing uses `deriveActivityStatus`
  - `components/MyActivityPageHeader.tsx` — title + `RelativeTimestamp` showing `lastSyncedAt` + refresh button (wired in Task 6.1, placeholder handler here)
  - `components/ActivitySection.tsx` — bucket-aware section; hides when empty
  - `app/earn/activity/page.tsx` replaces the placeholder from Task 0.1:
    - Section order: **Needs Attention → In Progress → Tracking → Rewarded → Partner shelf**
    - Loading: 3 skeleton cards across one placeholder section
    - Error: inline banner "Couldn't check for updates — try again" + retry button; keeps last-good data visible if a previous fetch succeeded
    - Fully empty (all 4 sections empty): existing empty-state illustration + `/earn` CTA
  - `components/PartnerShelf.tsx` — static hand-off of the existing "Started a partner offer?" strip. Use fixture data; no real integration.
- **Acceptance:**
  - Loading → data → reload cycle renders without flash of unstyled content
  - Switching scenarios via Task 1.2 picker shows the right sections appear/disappear
  - Manually crashing the tRPC endpoint (throw in dev) surfaces the error banner without wiping the page
- **Size:** ~3h

---

# Phase 6 — Interactions

**Outcome:** Refresh, support, try-again, and analytics all work end-to-end. The page feels *alive* without claiming realtime.

## Task 6.1 — Refresh, support, try-again, analytics

- **Goal:** All interactive affordances behave as specified in §12–§13 + §17 of the companion plan.
- **Depends on:** Task 5.1
- **Parallel with:** none
- **Deliverables:**
  - `hooks/useRefreshActivity.ts` — `invalidateQueries` + 10s client-side throttle; returns `{ refresh, isRefreshing, cooldownRemaining }`
  - Refresh button in `MyActivityPageHeader` uses the hook; during the in-flight fetch, the header label switches to *"Checking for updates…"* then back to `RelativeTimestamp`
  - Support CTA: `components/AdaSupportMock.tsx` — a Dialog that opens on click; shows the payload that would be sent to Ada (`{ offerId, title, partner_slug, derived_status }`) as a JSON block and a `Continue in chat →` stub button. This is explicitly a demo stub — clearly labelled as such in the dialog.
  - Try Again: anchor with `target="_blank" rel="noopener"` to `offer.redirect_url`
  - Analytics: `lib/analytics.ts` exporting `track(event, props)` that console-logs with a recognizable prefix in dev and no-ops in prod (or posts to `/api/analytics` if we want a server trace)
  - Instrumented events (see §17 of companion plan):
    - `my_activity_viewed` on page mount
    - `my_activity_card_viewed` via `IntersectionObserver` (fires once per card per session)
    - `my_activity_card_clicked`, `my_activity_refresh_clicked`, `my_activity_support_clicked`, `my_activity_try_again_clicked`
  - Unit tests for the throttle + the refresh hook
- **Acceptance:**
  - Clicking refresh twice within 10s: second click is ignored (no duplicate network request)
  - Ada mock dialog opens with the correct payload on a Needs Attention card
  - `track()` events appear in the browser console in dev
  - Try Again opens the offer's `redirect_url` in a new tab
- **Size:** ~3h

---

# Phase 7 — Quality

**Outcome:** Full test coverage across the happy path and the breakage modes; no serious accessibility violations.

## Task 7.1 — Component & hook tests

- **Goal:** Every non-trivial unit has a focused test. No snapshot-only cheating.
- **Depends on:** Task 6.1
- **Parallel with:** Task 7.2
- **Deliverables:**
  - Component tests for each card variant: asserts pill label, present/absent CTAs, correct relative-time text given a frozen clock
  - `useActivityOfferPlacements` test: mocks the tRPC client, asserts derivation outputs, lastSyncedAt updates
  - `useRefreshActivity` test: fake timers, asserts throttle behavior + cooldown countdown
  - Analytics test: `track()` invoked with the expected shape for each user interaction
  - Coverage threshold in Vitest config: lines 85%, branches 80% — CI fails under
- **Acceptance:**
  - `pnpm test` passes with coverage ≥ threshold
  - No `skip` / `only` in committed tests
- **Size:** ~3h

## Task 7.2 — E2E + accessibility

- **Goal:** One Playwright spec per scenario + an axe audit that fails on serious/critical violations.
- **Depends on:** Task 6.1
- **Parallel with:** Task 7.1
- **Deliverables:**
  - `playwright/my-activity.spec.ts` covering each scenario via the switcher from Task 1.2:
    - `tracking`: sees Tracking pill, no Get support button
    - `in-progress`: sees progress bar, "Up next", card link navigates to `/earn/offer/:id`
    - `needs-attention`: Get support opens the Ada mock with the right payload; Try again opens a new tab to `redirect_url`
    - `rewarded`: sees Earned copy, no primary CTA
    - `mixed`: four sections render in the right order
  - Refresh flow: click refresh → "Checking for updates…" appears → resolves → timestamp updates
  - Throttle: double-click refresh → only one request in the network log
  - `playwright/a11y.spec.ts` using `@axe-core/playwright`: fails on `serious` or `critical` violations on `mixed` scenario
  - Keyboard-only walk-through test: tab through the page; ensure every interactive element is reachable and has visible focus
- **Acceptance:**
  - `pnpm e2e` green in CI
  - `pnpm a11y` reports zero serious/critical violations
- **Size:** ~3h

---

# Phase 8 — Ship

**Outcome:** Production URL, README that makes the demo scannable, recorded walkthrough.

## Task 8.1 — Deploy, README, demo script

- **Goal:** Publish production, write the demo-day materials.
- **Depends on:** Task 7.1, Task 7.2
- **Parallel with:** none
- **Deliverables:**
  - Vercel production deploy; custom-ish domain if desired (`my-activity-demo.vercel.app` is fine)
  - `README.md` top-level:
    - 30-second demo pitch
    - Quickstart (clone, install, run)
    - Links to the two investigation docs
    - Scenario links: `.../earn/activity?scenario=in-progress`, etc. — six URLs, one per scenario
    - Architecture summary (stack choices + where this deviates from Super real)
  - `docs/demo-script.md`:
    - 3-minute walkthrough outline: open `mixed` → call out Needs Attention at top → open the Ada mock → switch to `in-progress` → show refresh + last-updated → switch to `rewarded`
    - Notes on what to emphasize and what to skip
  - Loom (or similar) recorded walkthrough, linked in README
  - PR description includes the production URL
- **Acceptance:**
  - Production URL returns 200 and renders `mixed` by default
  - All six scenario URLs render the correct state
  - README runs green from a clean clone (`pnpm install && pnpm dev`)
- **Size:** ~2h

---

## 3. Task Summary Table

| # | Task | Depends on | Parallel with | Size (h) | PR |
|---|---|---|---|---|---|
| 0.1 | Scaffold the app | — | — | 3 | PR 0.1 |
| 1.1 | tRPC procedure + Zod + fixtures | 0.1 | — | 3 | PR 1.1 |
| 1.2 | Scenario switcher | 1.1 | 2.1 | 1.5 | PR 1.2 |
| 2.1 | `deriveActivityStatus` + `formatRelative` + tests | 1.1 | 1.2 | 2 | PR 2.1 |
| 3.1 | Design brief | 1.1, 2.1 | — | 1.5 | PR 3.1 |
| 3.2 | Design mockups + tokens.json | 3.1 | — | 2–4 | PR 3.2 |
| 3.3 | Apply tokens to MUI theme | 3.2 | — | 2 | PR 3.3 |
| 4.1 | Shared primitives + Storybook | 3.3 | — | 3 | PR 4.1 |
| 4.2 | Four card variants | 4.1 | — | 4 | PR 4.2 |
| 5.1 | `MyActivityPage` assembly | 4.2 | — | 3 | PR 5.1 |
| 6.1 | Refresh, support, analytics | 5.1 | — | 3 | PR 6.1 |
| 7.1 | Component + hook tests | 6.1 | 7.2 | 3 | PR 7.1 |
| 7.2 | E2E + a11y | 6.1 | 7.1 | 3 | PR 7.2 |
| 8.1 | Deploy + README + demo | 7.1, 7.2 | — | 2 | PR 8.1 |

**Total:** ~37 agent-hours. With one engineer running serially, ~5 working days. With parallelism (two agents where allowed), ~3 working days.

---

## 4. Critical Path

```
0.1 → 1.1 → 2.1 → 3.1 → 3.2 → 3.3 → 4.1 → 4.2 → 5.1 → 6.1 → 7.2 → 8.1
```

That's ~29 hours on the critical path. Task 1.2 and Task 7.1 run on side threads and are not critical-path extensions.

---

## 5. Risks, Mitigations, Off-Ramps

| Risk | Mitigation | Off-ramp |
|---|---|---|
| Design handoff takes longer than 4h | Task 4 primitives can be built **headless** (no visual styling) against neutral defaults, so engineering doesn't block on design | If at T+2 days there are no tokens, ship with a clean MUI default + a single status-color map hardcoded in `tokens.ts`, and schedule design as a fast-follow |
| Playwright flakiness on Vercel preview | Run E2E against `next start` locally in CI, not the preview URL | Mark flaky tests `@quarantine` and file a follow-up |
| Scenario switcher leaks into production | Gate on `NEXT_PUBLIC_DEMO=1` env flag + CI check that greps for it in prod build | Disable it entirely in the prod Vercel project |
| Agent working on 4.2 finishes variants out of order and misses a prop | Every variant story takes its props from a fixture — variant and fixture are 1:1 | Review story snapshots in PR |
| Token file drifts from theme | `tokens.ts` is the only place hex values live; grep rule + eslint custom rule | Manual review in 3.3's PR |

---

## 6. Definition of Done (for the whole plan)

- [ ] Production URL live, loading in < 2s on a cold cable connection
- [ ] Six scenario URLs all render distinct, correct states
- [ ] `pnpm check && pnpm test && pnpm e2e && pnpm a11y` green on `main`
- [ ] README has a clone-to-running path that works on a fresh machine
- [ ] Demo script + Loom recorded
- [ ] Both investigation docs (this one + the companion plan) linked from the README
- [ ] A reader can click through the demo and answer, unprompted: *"What state is this reward in? When was it checked? What do I do if something's wrong?"*

---

*End of phased plan.*
