# My Activity — 12-Hour Execution Plan (nothing → deployed demo)

**Companion to:** [my-activity-page-progress-improvement-plan.md](my-activity-page-progress-improvement-plan.md)
**Primary target:** Ship a deployed, demoable `My Activity` page in **one 12-hour grind**.
**Stretch:** Everything in [§8 Additive Scope](#8-additive-scope-if-you-have-more-time) once the core demo is live.

---

## 0. The Deal

- You have ~12 hours. This plan gets you there with a ~1 hour buffer.
- Design happens **inline** while you build — no separate handoff phase. If you're stuck on a visual decision, pick the first reasonable option in 10 minutes and move on.
- Tests cover the one pure function that carries real derivation risk + three Playwright smokes. Nothing else.
- Commit often, but land at most **3–4 PRs across the sprint.** Per-task PRs are overhead you can't afford solo.
- The scenario switcher *is* your design review tool; you do not need Storybook.

---

## 1. Stack (locked — do not re-debate mid-sprint)

| Layer | Choice | Why (short) |
|---|---|---|
| Framework | **Next.js 15 App Router + TypeScript** | Fastest React + tRPC + Vercel path |
| API | **tRPC v11 + @tanstack/react-query v5** | Matches observed `/snapcommerce/api/trpc/*` surface |
| UI kit | **MUI v6 + Emotion** | Super uses MUI; defaults will do |
| Font | **Poppins** via `next/font/google` | Matches HAR |
| Validation | **Zod** | Pairs with tRPC |
| Unit tests | **Vitest + Testing Library** | Only for `deriveActivityStatus` |
| E2E | **Playwright** | Three smokes |
| Package mgr | **pnpm** | Fast |
| Deploy | **Vercel** | Link project in Slot 1 |
| Analytics | `console.log('track', event, props)` stub | Demo only |

Deviation from real Super (which uses webpack + custom SPA shell) is acknowledged — Next.js is chosen for speed, not fidelity.

---

## 2. What You're Cutting From the Full Plan

These are the moves that take you from 37h to 12h. Every one of them is safe for the demo.

| Cut | Saves | Safe because |
|---|---|---|
| Storybook setup + stories | ~1.5h | Scenario switcher on the real page reviews just as well for one person |
| Formal design handoff (brief → mockups → tokens.json → apply) | ~4–5h | Design inline; if blocked, call Claude's `frontend-design` skill once and move on |
| Separate fixture file per scenario | ~0.5h | One `mixed.json` fixture + a server-side scenario filter |
| Exhaustive component tests + 85% coverage threshold | ~2h | Unit-test only `deriveActivityStatus`; use 3 Playwright smokes for the rest |
| Formal Amplitude instrumentation | ~1h | `console.log('track', ...)` with the right event shape |
| Loom recording + demo-script.md | ~1h | Live-demo it; write talking points in your head |
| GitHub Actions CI | ~0.5h | Run `pnpm test && pnpm e2e` locally before you push |
| Headless CardShell composition + slot primitives | ~1h | Inline JSX in each variant is fine when there are only four variants |

---

## 3. The 12-Hour Sequence

Eight slots, one directly after the other. Each slot names what done looks like so you can cut early if you blow the budget.

### Slot 1 — Scaffold (1.5h)

- **Goal:** Next.js app boots, renders a placeholder at `/earn/activity`, is linked to Vercel, and a preview URL works.
- **Deliverables:**
  - `apps/web/` (or root — don't bother with monorepo for a solo sprint)
  - `pnpm dlx create-next-app@latest` → TS, App Router, no Tailwind
  - Install: `@trpc/server @trpc/client @trpc/react-query @tanstack/react-query zod @mui/material @emotion/react @emotion/styled`
  - Poppins via `next/font/google`
  - MUI `ThemeProvider` in root layout — use MUI defaults for now
  - `app/earn/activity/page.tsx` renders `<h1>My Activity</h1>`
  - `vercel login && vercel link && vercel` → preview URL in hand
  - `README.md` one-liner: `pnpm install && pnpm dev`
- **Skip:** Storybook. CI config. Playwright install (defer to Slot 7). Custom webpack. Monorepo tooling.
- **Done when:** Preview URL shows the placeholder. Don't build more than this in Slot 1.

### Slot 2 — Backend contract (2h)

- **Goal:** `deals.getActivityOfferPlacements` returns a realistic response mirroring the HAR, driven by a single fixture file with a scenario filter.
- **Deliverables:**
  - `src/server/trpc.ts` — minimal `initTRPC` boilerplate
  - `src/server/context.ts` — reads `?scenario=` from the request URL; defaults to `mixed`
  - `src/server/routers/deals.ts` — one procedure, Zod schemas that mirror HAR field names **exactly** (snake_case on the wire: `user_offer_activity`, `last_completed_at`, `icon_url`, etc.)
  - `src/server/fixtures/scenarios.json` — one file with these items baked in, each sized for the state you want to demo:
    - 1× tracking (pending bucket, `status: "INITIATED"`, `created_at` = 5 min ago — note this is inferred, not observed)
    - 2× needs_attention (pending bucket, `status: "RETRY"`, `created_at` > 2h ago) — use Uber Eats and Hulu verbatim from the HAR
    - 1× in_progress (1 of 10 events done — Ball Sort verbatim from the HAR)
    - 1× rewarded (all events done — fabricate based on the Ball Sort shape)
  - Scenario filter on the server: `?scenario=mixed` → all; `?scenario=in-progress` → only in_progress items; same for `tracking | rewarded | needs-attention`
  - `app/api/trpc/[trpc]/route.ts` — Next App Router handler
  - Quick client wrapper: `src/lib/trpc.ts` using `@trpc/react-query`
- **Skip:** Multiple fixture files. Fixture validation tests (the procedure call itself is the validation). `rewardsArbiter.*` and other HAR procedures.
- **Done when:** `curl '/api/trpc/deals.getActivityOfferPlacements?input=%7B%22device_platform%22%3A%22android%22%7D'` returns the mixed scenario in HAR shape.

### Slot 3 — Domain logic (1h)

- **Goal:** The one pure function that decides each card's user-facing status, exhaustively tested.
- **Deliverables:**
  - `src/features/earn/activity/lib/deriveActivityStatus.ts`:
    ```ts
    export type ActivityStatus = 'tracking' | 'in_progress' | 'rewarded' | 'needs_attention';
    export function deriveActivityStatus(args: {
      bucket: 'pending' | 'in_progress' | 'completed';
      userOfferActivity: { status: string | null; created_at: string | null };
      now?: Date;
    }): ActivityStatus;
    ```
    Rules (from §7 of the investigation plan):
    - `completed` → `rewarded`
    - `in_progress` → `in_progress`
    - `pending` + status RETRY → `needs_attention`
    - `pending` + created_at > 1h ago → `needs_attention`
    - `pending` otherwise → `tracking`
    - Unknown status → fall through by bucket + time; never throws
  - `src/features/earn/activity/lib/formatRelative.ts` — wraps `Intl.RelativeTimeFormat('en-US')`. Outputs `"Just now" | "N min ago" | "N h ago" | "N d ago"`
  - Vitest tests:
    - One per branch of `deriveActivityStatus` (6–7 cases)
    - Pass-through test: unknown status value → never throws
    - 4–5 cases for `formatRelative` bracket boundaries
- **Skip:** Hook-level tests. Integration tests at this slot.
- **Done when:** `pnpm test` green.

### Slot 4 — Cards (3h)

- **Goal:** Four card variants rendered cleanly, driven by fixture data via the tRPC query. This slot is where design lives.
- **Deliverables:**
  - `src/theme/muiTheme.ts` — MUI `createTheme` with:
    - Status palette: `tracking` info-blue, `in_progress` primary green, `rewarded` success-dark/gold, `needs_attention` warning amber. Pick the exact hex in the first 10 minutes; do not revisit.
    - Typography: Poppins family, base 16px, card title 16/600, pill 12/600, meta 12/400
    - Shape: 12px card radius, 999px pill
  - `components/StatusPill.tsx` — `{ status }` → colored chip with label
  - `components/MilestoneProgress.tsx` — `{ completed, total, earnedCents, totalCents }` → `"1 / 10 missions · $0.00 / $127.88 earned"` line + `<LinearProgress />`
  - `components/RelativeTimestamp.tsx` — `{ iso, prefix }` → `"Started 12 min ago"`. Uses a single shared interval (not per-instance) that re-renders consumers every 30s
  - `components/OfferActivityCard.tsx` — renders an offer, delegates to one of:
    - `OfferActivityCard.Tracking.tsx` — info pill, verifying copy (*"We're verifying your activity. This can take up to 1 hour."*), `Started N ago`, no CTA
    - `OfferActivityCard.InProgress.tsx` — green pill, `MilestoneProgress`, *"Up next: {event.name} — ${event.payout}"*, entire card links to `/earn/offer/:id` (can be a stub href for the demo)
    - `OfferActivityCard.Rewarded.tsx` — gold pill, *"Earned $X · Completed N ago"*, muted surface
    - `OfferActivityCard.NeedsAttention.tsx` — amber pill, *"We didn't detect your activity yet. Try reopening the app, or get help."*, primary `Get support` + secondary `Try again`
  - Every variant pulls colors from `theme.palette`; zero hex strings outside `muiTheme.ts`
- **Skip:** Storybook stories. Slot-based CardShell composition. Snapshot tests (smokes cover this in Slot 7). Animation polish. Mobile-only polish beyond responsive defaults.
- **Done when:** Rendering each scenario via the URL param shows the right variant, with all labels, copy, and CTAs correct.

### Slot 5 — Page assembly (1.5h)

- **Goal:** `/earn/activity` renders the four sections in the right order, with loading / error / empty states and a page header.
- **Deliverables:**
  - `hooks/useActivityOfferPlacements.ts` — wraps `trpc.deals.getActivityOfferPlacements.useQuery` with `refetchOnWindowFocus: true` and `staleTime: 30_000`. Returns `{ tracking, inProgress, rewarded, needsAttention, isLoading, isError, lastSyncedAt, refetch }` where each bucket is sorted by `deriveActivityStatus`.
  - `components/MyActivityPageHeader.tsx` — title + `RelativeTimestamp` for `lastSyncedAt` + refresh button (button action wired in Slot 6)
  - `components/ActivitySection.tsx` — section header + cards; hides entirely when empty
  - `app/earn/activity/page.tsx` — replaces the placeholder from Slot 1:
    - Section order: **Needs Attention → In Progress → Tracking → Rewarded → Partner shelf**
    - Loading: three `<Skeleton variant="rectangular" />` cards under a single placeholder section
    - Error: inline MUI `Alert severity="warning"` with a retry button; keeps last-good data if any
    - Empty (all four buckets empty): a simple centered `<Typography>Nothing here yet.</Typography>` + CTA to `/earn`
  - `components/PartnerShelf.tsx` — hardcoded strip of "Started a partner offer? Besitos · Adgem · MyChips" matching the screenshot. Static icons / text, no behavior.
- **Skip:** Animations on section mount. Dark mode. Responsive polish beyond MUI defaults.
- **Done when:** Switching `?scenario=` in the URL produces the expected layout for each.

### Slot 6 — Interactions (1h)

- **Goal:** The page feels alive. Refresh, support, try-again, and analytics stubs all work.
- **Deliverables:**
  - `hooks/useRefreshActivity.ts` — wraps `queryClient.invalidateQueries(['deals.getActivityOfferPlacements'])` with a 10s client-side throttle using a `useRef` timestamp. Returns `{ refresh, isRefreshing }`.
  - Wire the refresh button in `MyActivityPageHeader`; while in-flight, swap the `RelativeTimestamp` for the literal text `"Checking for updates…"`.
  - `components/AdaSupportMock.tsx` — a MUI `<Dialog>` that opens on `Get support` click. Contents: a labeled `<pre>` showing the payload `{ offerId, title, partner_slug, derived_status }` + one `Continue in chat →` button that closes the dialog. Clearly header-labeled *"Ada support (demo stub)"* so no one thinks it's live.
  - `Try again` on NeedsAttention → `<a href={offer.redirect_url} target="_blank" rel="noopener">`
  - `src/lib/analytics.ts` — `export function track(event, props) { console.log('[track]', event, props); }`
  - Call `track()` at:
    - page mount: `my_activity_viewed` with section counts
    - refresh click: `my_activity_refresh_clicked`
    - card click: `my_activity_card_clicked` with `{ offer_id, derived_status }`
    - support click: `my_activity_support_clicked`
    - try-again click: `my_activity_try_again_clicked`
- **Skip:** IntersectionObserver for card-viewed events. Real Ada JWT. Toast confirmations. A server `/api/analytics` endpoint.
- **Done when:** Click refresh twice fast → one network request. Click Get Support on a NeedsAttention card → dialog opens with correct payload. Console shows track events.

### Slot 7 — Playwright smokes (0.5h)

- **Goal:** Three tests that would catch anything meaningful breaking.
- **Deliverables:**
  - `pnpm create playwright@latest` — only if not already installed from Slot 1
  - `playwright/my-activity.spec.ts` with three tests:
    1. `?scenario=mixed` → sees section headers `Needs Attention`, `In Progress`, `Tracking`, `Rewarded` in that DOM order
    2. `?scenario=needs-attention` → clicking `Get support` opens a dialog that contains the text `"partner_slug"`
    3. `?scenario=in-progress` → clicking the refresh button swaps the last-updated label to `"Checking for updates…"` at least briefly
  - Playwright config points at `pnpm dev` running on localhost
- **Skip:** axe a11y scan. All-scenarios coverage. Cross-browser. CI integration. Hook tests (Slot 3 covered what matters).
- **Done when:** `pnpm exec playwright test` green locally.

### Slot 8 — Ship (0.5h)

- **Goal:** Production URL live, README makes the demo scannable.
- **Deliverables:**
  - `vercel --prod` → production URL
  - `README.md` final:
    - 30-second pitch (3 lines: problem, solution, what to try)
    - Quickstart (`pnpm install && pnpm dev`)
    - Scenario URLs, one per state (mixed is the hero)
    - Links to both investigation docs
  - Smoke-test prod: open each scenario URL in an incognito window
- **Skip:** Loom. Custom domain. Robots.txt. OG images.
- **Done when:** Prod URL returns the right page from an incognito window.

---

## 4. Running Time Sheet

| Slot | Work | Budget | Cumulative |
|---|---|---:|---:|
| 1 | Scaffold | 1.5h | 1.5h |
| 2 | Backend contract + fixture + scenario filter | 2.0h | 3.5h |
| 3 | `deriveActivityStatus` + `formatRelative` + tests | 1.0h | 4.5h |
| 4 | Theme + 4 card variants | 3.0h | 7.5h |
| 5 | `MyActivityPage` + sections + states | 1.5h | 9.0h |
| 6 | Refresh + Ada mock + try-again + analytics | 1.0h | 10.0h |
| 7 | 3 Playwright smokes | 0.5h | 10.5h |
| 8 | Production deploy + README | 0.5h | 11.0h |
| — | **Buffer** | **1.0h** | **12.0h** |

---

## 5. Hard Off-Ramps (when the clock bites)

Apply in order. Each one recovers ~30–60 minutes.

1. **Hour 8, behind → drop the Rewarded variant.** The `completed` bucket was empty in the HAR — nobody will notice at the demo. Render only three variants; the Rewarded section hides itself when empty.
2. **Hour 10, still behind → skip Playwright entirely.** The deployed URL is your test. Verify each scenario by eye in incognito.
3. **Hour 11, still behind → skip the Ada mock dialog.** Needs Attention keeps only `Try again`. Saves you a Dialog wire-up.
4. **Hour 11.5, still behind → skip the partner shelf.** Drop the whole "Started a partner offer?" strip. It's a static placeholder that adds no demo value.
5. **Hour 12, still behind → ship what works.** One working scenario (mixed) on a production URL beats four scenarios on localhost.

---

## 6. Real Talk — the two things that kill solo 12h sprints

**Backend yak-shaving.** The Zod schema mirrors the HAR verbatim. Copy the field names. Do not debate snake_case vs camelCase, validation message phrasing, or router composition. The spec is the HAR; the HAR is in the investigation plan.

**Design perfectionism.** Pick four status colors in the first 10 minutes of Slot 4 and never revisit. The first reasonable option is fine. You're not Dribbble-posting this — you're demoing a working progress model. Spend saved time on making the In Progress variant's progress bar look tidy; that's the one visual that sells the feature.

**Two more kill modes to watch for:**
- Writing abstractions "in case we need them later." Three similar cards is better than a premature variant factory.
- Getting pulled into fixing things the HAR revealed that aren't in scope (e.g. the `rewardsArbiter.getUserCampaigns` all-null situation). Note it, move on.

---

## 7. Definition of Done (12h demo)

- [ ] Production URL live, loads in < 2s
- [ ] Four card variants render correctly for their scenario (or three after Off-Ramp 1)
- [ ] Section order correct: Needs Attention → In Progress → Tracking → Rewarded
- [ ] Refresh button works, shows `"Checking for updates…"` in flight, updates `Last updated` on success, throttles on rapid clicks
- [ ] Needs Attention → `Get support` opens the Ada mock with correct payload (or no-op'd after Off-Ramp 3)
- [ ] `deriveActivityStatus` unit tests green
- [ ] Three Playwright smokes green (or skipped after Off-Ramp 2)
- [ ] README has 30s pitch + scenario URLs + links to both investigation docs
- [ ] A reader can open the prod URL and, without being told, answer: *"What state is this reward in? When was it checked? What do I do if something's wrong?"*

---

## 8. Additive Scope (if you have more time)

Once the demo is live and the definition of done is met, here is where each extra hour is best spent. Picked in priority order — do the top of the list first.

| Priority | If you have… | Add this | Why it's worth it |
|---|---:|---|---|
| 1 | +0.5h | `Get help` tertiary link on every non-Rewarded card (distinct from the Needs Attention primary CTA) | Covers the edge case of "I'm in progress but confused" without diluting the Needs Attention signal |
| 2 | +1h | axe a11y audit in Playwright + keyboard walk-through test | Demonstrates accessibility rigor; cheap to add |
| 3 | +1h | `IntersectionObserver` for `my_activity_card_viewed` analytics | Matches the real event shape from §17 of the investigation plan |
| 4 | +1.5h | Proposed backend field `user_offer_activity.last_verified_at` (additive, nullable) + card consumes it when present, falls back to client `lastSyncedAt` | Closes the v2 loop from the investigation; makes "Last updated" reflect server truth, not browser truth |
| 5 | +1.5h | Separate fixture file per scenario (`tracking.json`, `needs-attention.json`, `in-progress.json`, `rewarded.json`, `mixed.json`) | Cleaner scenario semantics; easier to extend with edge cases |
| 6 | +2h | Component tests per variant (Testing Library), with frozen clock | Safety net for future refactors |
| 7 | +2h | Storybook with all primitives + variants | Onboarding + a nicer handoff surface if this ever becomes a real product spec |
| 8 | +1h | GitHub Actions CI running `pnpm check && pnpm test && pnpm e2e` on every PR | Proves you know how to ship, gates regressions |
| 9 | +1h | Loom walkthrough + `docs/demo-script.md` | Async demo for stakeholders who can't make the live session |
| 10 | +2h | Optimistic UI on refresh: animate progress bars when `events.is_completed` flips between fetches | Polish moment that makes the feature feel responsive |
| 11 | +2h | Formal design tokens (`docs/design/tokens.json` + `theme/tokens.ts`) with a `/theme-preview` route | Makes the demo reusable as a real design spec for another engineer |
| 12 | +3h | Real Amplitude SDK wire-up + feature-flag gating via Amplitude (matches `super-architecture.md` §4) | Closest to production-like telemetry |
| 13 | +4h | A dedicated `deals.refreshActivityOfferPlacement(offerId)` mutation stub that simulates a server-side re-verify (500ms latency, 10% simulated failure) | Demonstrates the v3 path from the investigation plan without needing a real backend partner |

---

## 9. Risks & Mitigations (pared down from full plan)

| Risk | Mitigation |
|---|---|
| Unknown `user_offer_activity.status` values arrive at runtime | `deriveActivityStatus` pass-through is unit-tested; falls back to bucket + time |
| Refresh button hammering | 10s client-side throttle; backend endpoint is GET and already cacheable |
| `Tracking` state is very rare in practice (observed HAR had zero) | Demo with a fixture that specifically puts one item in Tracking; hard off-ramp is to drop it and document why |
| Vercel cold start hurts demo perception | Pre-warm by opening the prod URL before the demo; the API is tiny |
| Scenario switcher leaks into prod | It's driven by a URL param, not a UI toggle — safe by default |

---

## 10. Companion Docs

- **Investigation + product plan:** [my-activity-page-progress-improvement-plan.md](my-activity-page-progress-improvement-plan.md)
- **Architecture context:** [../../super-architecture.md](../../super-architecture.md)

---

*End of 12-hour execution plan.*
