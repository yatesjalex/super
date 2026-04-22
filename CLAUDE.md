# CLAUDE.md

Guidance for Claude (and other AI agents) working in this repo. Read this first.

---

## 1. What this repo is

This is a **from-scratch demo** of a proposed improvement to the **My Activity** page on Super.com's Earn surface — live at [https://www.super.com/earn/activity](https://www.super.com/earn/activity) (auth required to view real state). The improvement is a four-state user-facing reward-tracking model (Tracking / In Progress / Rewarded / Needs Attention) built on top of the existing `deals.getActivityOfferPlacements` tRPC response.

- **Not inside Super's private codebase.** We do not have their source.
- **Architecture, naming, and API shape are mirrored** from publicly-observable HAR traffic and the reverse-engineered architecture doc.
- **Scope is narrow** — one page, one feature. See §5 for current scope.
- **Status:** v1 is shipped (Slots 1–8 of the implementation plan complete, deployed to Vercel). Current focus is design polish + additive scope (§8 of [implementation-phases.md](docs/investigations/my-activity-implementation-phases.md)). SSE is now an allowed v2+ enhancement — see §4.5.

---

## 2. Required reading (read these before touching code)

In order:

1. [`docs/super-architecture.md`](docs/super-architecture.md) — Reverse-engineered overview of Super's real stack (React SPA, tRPC gateway at `/snapcommerce/api/trpc/*`, MUI, Poppins, Amplitude, custom JWT auth, etc.). This is the reference model for every technical decision.
2. [`docs/investigations/my-activity-page-progress-improvement-plan.md`](docs/investigations/my-activity-page-progress-improvement-plan.md) — Product + engineering investigation. Contains the four-state model, API shape, card anatomy, design handoff notes, and the full API evidence from the HAR.
3. [`docs/investigations/my-activity-implementation-phases.md`](docs/investigations/my-activity-implementation-phases.md) — 12-hour execution plan with 8 slots, off-ramps, and an additive scope table.

If a question can be answered from these docs, prefer citing them over restating their content. When these docs conflict with something you think you know, the docs win.

---

## 3. Tech stack (locked — do not re-debate)

The stack mirrors Super's real architecture where feasible, and picks pragmatic demo equivalents where a full mirror would cost too much time.

| Layer | Choice | Mirrors Super? |
|---|---|---|
| Language | **TypeScript** (strict mode) | Yes |
| Framework | **Next.js 15 App Router** | *Demo deviation.* Super uses a webpack-built custom React SPA. Next.js is chosen because it collapses frontend + backend + deploy into one codebase, saving ~45–75 min of scaffolding. Runtime behavior is indistinguishable for this demo. |
| Runtime | **Node.js** (under Next.js) | Yes |
| API | **tRPC v11 + @tanstack/react-query v5** | Yes — matches observed `/snapcommerce/api/trpc/{router}.{procedure}` surface |
| Validation | **Zod** | Likely — standard pairing with tRPC |
| UI kit | **Material UI v6 + Emotion** | Yes — Super uses MUI per architecture doc |
| Font | **Poppins** via `next/font/google` | Yes — observed in HAR |
| Unit tests | **Vitest + Testing Library** | — |
| E2E | **Playwright** | — |
| Package manager | **pnpm** | — |
| Deploy | **Vercel** | *Demo deviation.* Super runs on AWS (EKS + RDS). Vercel is chosen for zero-config preview URLs per PR. |
| Analytics (demo) | `console.log('track', event, props)` stub with Amplitude-shaped events | Amplitude is the real tool; stub avoids leaking a key |

**Do not propose:**
- A different framework (Remix, Vite + Express, SvelteKit, etc.) without explicit scope change
- A different API style (REST, GraphQL) — the observed contract is tRPC
- A different UI kit (shadcn, Chakra, Tailwind-only) — MUI is what Super uses
- CSS Modules or plain CSS — use MUI's `sx` prop and theme tokens

---

## 4. Conventions that matter

### 4.1 Mirror Super's API surface *verbatim*

- tRPC path prefix is `/snapcommerce/api/trpc/{router}.{procedure}` — yes, the `snapcommerce` prefix stays, it's a tell that Super was formerly SnapCommerce and the codebase still carries the name.
- The one procedure we're implementing is `deals.getActivityOfferPlacements`. Name it exactly that.
- Input: `{ device_platform: 'android' | 'ios' | 'web' }`.
- Response shape: `{ result: { data: { data: { pending: [...], in_progress: [...], completed: [...] } } } }` — the doubly-nested `data.data` is how tRPC superjson-wraps its payload; respect it.

### 4.2 Field names are snake_case on the wire

Zod schemas and JSON fixtures use **snake_case** to match the HAR exactly:

- `user_offer_activity`, `last_completed_at`, `started_at`, `icon_url`, `redirect_url`, `partner_slug`, `offer_status`, `is_completed`, `display_order`, `payout_boost_factor`, `featured_copy`, etc.

Only convert to camelCase **inside** React components / hooks, not at the API boundary. Do not "fix" the API to be camelCase — doing so breaks fidelity with Super's real contract.

### 4.3 The four-status model is closed

User-facing statuses are exactly: **`tracking`, `in_progress`, `rewarded`, `needs_attention`**. Four, not five.

- Never add a fifth status (`stale`, `delayed`, `unverified`, `not_started`, etc.).
- Never surface the word "stale" to users. Freshness is a cue (`"Last updated 2 min ago"`), not a status.
- "Hasn't started yet" is **not** a My Activity state — it lives on the Earn browse page. See investigation plan §4.5 and the conversation-level rationale for why.

### 4.4 Unknown enum values are pass-through, never throw

`user_offer_activity.status` was observed with only `RETRY` and `IN_PROGRESS`. The real production enum is larger. `deriveActivityStatus()` must treat unknown values as pass-through and fall back to bucket + recency. No exceptions on unrecognized strings.

### 4.5 Freshness model: client-computed in v1, SSE-allowed in v2+

**v1 (shipped):** No push channel — the HAR shows none on the real backend.
- "Last updated" is derived from React Query's `dataUpdatedAt`, formatted via `Intl.RelativeTimeFormat`.
- Manual refresh = `queryClient.invalidateQueries([...])` with a 10s client-side throttle.
- v1 copy avoids the words "live" or "realtime".

**v2+ (SSE):** Server-Sent Events is welcome — the v3 path from the investigation plan. When you add it: update this section with the new contract (signal-only vs payload-carrying, reconnection, scripted fake backend), be explicit about what's "live" vs mocked, and decide whether the manual refresh button stays or becomes a connection-status indicator. WebSockets and long-polling stay out — SSE is the right primitive (one-way, HTTP, clean on Vercel Functions).

---

## 5. Scope boundaries

v1 boundaries were hard. v2 boundaries are softer — additive scope from [implementation-phases.md §8](docs/investigations/my-activity-implementation-phases.md) is now the working backlog, and SSE is allowed (§4.5).

### In scope
- **v1 (shipped):** `/earn/activity` page, `deals.getActivityOfferPlacements` tRPC procedure (mocked), four card variants + section ordering + page header, manual refresh + freshness cue, Ada support mock (labelled demo stub), `Try again` link, analytics stub matching investigation plan §17.
- **v2 (current):** anything in the additive scope table (priority order), SSE for live updates (§4.5), design polish to match and exceed Super.com's surface.

### Still out of scope
- The **side drawer / offer detail view** (`/earn/offer/:id`). Different page, different scope.
- Other tRPC procedures from the HAR (`rewardsArbiter.*`, `credits.*`, `subscriptions.*`, `user.*`, etc.) unless one becomes the next feature. Don't "incidentally" wire them up.
- Real Ada chatbot integration. The mock dialog is the demo.
- Mobile push notifications and WebSockets (SSE is the right primitive — see §4.5).
- Broader Earn redesign, top navigation, anything outside `/earn/activity`.

When tempted to add something out of scope: note it as a follow-up, don't build it.

---

## 6. Execution philosophy

v1 was a 12-hour sprint with hard off-ramps; that's shipped. v2 is the polish + additive phase — different rules apply.

### v1 lessons worth keeping

- **Don't yak-shave the backend.** The Zod schema mirrors the HAR verbatim. Don't debate snake_case vs camelCase, validation phrasing, or router composition. The HAR is the spec.
- **Don't fix HAR-revealed quirks that aren't the next feature.** E.g., `rewardsArbiter.getUserCampaigns` returns all-null — note it, ignore it, unless that procedure is what you're building.
- **Boilerplate docstrings and WHAT-comments stay out.** Comments explain WHY when it's non-obvious.
- **Error handling on paths that can't fail stays out.** Trust the Zod schema boundary; don't re-validate downstream.

### v2 (current) — design polish + additive scope

- **Design ambition is encouraged.** Match Super's actual visual surface (HAR, live screenshots) as the floor, then improve past it. Iterate on color, spacing, typography, motion — don't lock in your first call.
- **Abstractions are OK when they have real consumers.** Design tokens (#11), slot-based card shells, etc. are fine — provided each abstraction serves at least two real callers, not a hypothetical third.
- **Additive scope is the working backlog.** Take items in priority order from [implementation-phases.md §8](docs/investigations/my-activity-implementation-phases.md).
- **Off-ramps no longer apply.** The §5 hard off-ramps from the implementation plan were sprint-only.

### Still anti-patterns
- Adding props "for flexibility" with no consumer that needs them.
- Tests that lock in implementation details rather than user-visible behavior.
- Renaming or restructuring tRPC field names away from the HAR (snake_case stays).

---

## 7. File layout (target)

Match this structure as new code lands. Don't relocate existing code without a reason.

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
│  ├─ app/
│  │  ├─ layout.tsx                      # ThemeProvider, font, trpc provider
│  │  ├─ page.tsx                        # redirects to /earn/activity
│  │  ├─ earn/activity/page.tsx          # MyActivityPage
│  │  └─ api/trpc/[trpc]/route.ts        # Next App Router tRPC handler
│  ├─ server/
│  │  ├─ trpc.ts                         # initTRPC + base procedure
│  │  ├─ context.ts                      # reads ?scenario= from request
│  │  ├─ fixtures/scenarios.json         # one fixture, filtered by scenario
│  │  └─ routers/
│  │     ├─ _app.ts                      # app router composition
│  │     └─ deals.ts                     # getActivityOfferPlacements
│  ├─ features/earn/activity/
│  │  ├─ components/
│  │  │  ├─ MyActivityPageHeader.tsx
│  │  │  ├─ ActivitySection.tsx
│  │  │  ├─ OfferActivityCard.tsx
│  │  │  ├─ OfferActivityCard.Tracking.tsx
│  │  │  ├─ OfferActivityCard.InProgress.tsx
│  │  │  ├─ OfferActivityCard.Rewarded.tsx
│  │  │  ├─ OfferActivityCard.NeedsAttention.tsx
│  │  │  ├─ StatusPill.tsx
│  │  │  ├─ MilestoneProgress.tsx
│  │  │  ├─ RelativeTimestamp.tsx
│  │  │  ├─ PartnerShelf.tsx
│  │  │  └─ AdaSupportMock.tsx
│  │  ├─ hooks/
│  │  │  ├─ useActivityOfferPlacements.ts
│  │  │  └─ useRefreshActivity.ts
│  │  └─ lib/
│  │     ├─ deriveActivityStatus.ts      # pure function, unit-tested
│  │     └─ formatRelative.ts            # Intl.RelativeTimeFormat wrapper
│  ├─ lib/
│  │  ├─ trpc/                           # tRPC client + provider
│  │  └─ analytics.ts                    # console.log stub
│  └─ theme/
│     └─ muiTheme.ts                     # MUI createTheme with status palette
├─ playwright/
│  └─ my-activity.spec.ts                # 3 smoke tests
└─ package.json
```

---

## 8. Commands

Once the app is scaffolded (Slot 1 of implementation plan), these should work:

```bash
# Dev loop
pnpm install
pnpm dev                       # localhost:3000/earn/activity

# Quality gates (run before pushing)
pnpm check                     # tsc --noEmit + eslint
pnpm test                      # vitest run
pnpm exec playwright test      # end-to-end

# Demo scenarios (all on localhost:3000; path mirrors https://www.super.com/earn/activity)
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

If any of these don't exist yet, it means you're before that slot — follow the phased plan, don't invent new scripts.

---

## 9. When in doubt

- **Contract question (fields, shape, enum values):** check [`my-activity-page-progress-improvement-plan.md` §4.2](docs/investigations/my-activity-page-progress-improvement-plan.md) — the HAR evidence is there.
- **"Should I build X?":** if it's in §5 in-scope or the additive scope table, yes. If not, default to no and note as a follow-up.
- **Design question:** v1 was first-reasonable-wins under sprint pressure. v2 is design polish — reference Super's actual surface (HAR, live screenshots, brand) and iterate past the current baseline. Don't lock in your first hex.
- **Stack deviation tempting:** don't. Use what §3 says. If you genuinely think the stack is wrong for a specific task, ask the user before proposing an alternative.
- **Scope creep sneaking in:** check the additive scope table first — it might already be on the backlog. If not, re-read §5.
- **Tests failing and you're tempted to delete them:** don't. Tests catch real things. Fix the code or flag the test as intentionally skipped with a reason.

---

## 10. Maintenance of this file

Update CLAUDE.md when:

- A stack decision changes (rare — defend the locks above first).
- A new hard convention emerges (e.g., a naming rule that's been broken twice).
- Scope expands or contracts.
- A new required-reading doc is added.

Do **not** update CLAUDE.md with:

- Current todo state (use TodoWrite or PR descriptions).
- Recently fixed bugs (that's git history).
- Generic coding advice that's already in the system prompt.
- Duplicated content from the investigation docs — link to them instead.

Keep this file scannable — under ~250 lines. Every future session loads it.
