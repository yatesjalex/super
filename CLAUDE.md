# CLAUDE.md

Guidance for Claude (and other AI agents) working in this repo. Read this first.

---

## 1. What this repo is

This is a **from-scratch demo** of a proposed improvement to the **My Activity** page on Super.com's Earn surface — live at [https://www.super.com/earn/activity](https://www.super.com/earn/activity) (auth required to view real state). The improvement is a four-state user-facing reward-tracking model (Tracking / In Progress / Rewarded / Needs Attention) built on top of the existing `deals.getActivityOfferPlacements` tRPC response.

- **Not inside Super's private codebase.** We do not have their source.
- **Architecture, naming, and API shape are mirrored** from publicly-observable HAR traffic and the reverse-engineered architecture doc.
- **Scope is narrow** — one page, one feature. See §5 for hard boundaries.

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

### 4.5 Client-computed freshness, not fake realtime

- No WebSocket, SSE, long-poll, or push channel. The HAR shows none of these exist.
- "Last updated" is derived from React Query's `dataUpdatedAt`, formatted via `Intl.RelativeTimeFormat`.
- Manual refresh = `queryClient.invalidateQueries([...])` with a 10s client-side throttle.
- Do not claim "live" or "realtime" in any copy.

---

## 5. Scope boundaries (hard)

### In scope
- The `/earn/activity` page
- The `deals.getActivityOfferPlacements` tRPC procedure (mocked from fixtures)
- Four card variants + section ordering + page header
- Manual refresh + freshness cue
- Ada support mock (clearly labelled as a demo stub)
- `Try again` link that re-opens `redirect_url`
- Analytics stub with event names matching the investigation plan §17

### Out of scope — do not touch
- The **side drawer / offer detail view** (`/earn/offer/:id`). Not part of this demo.
- Any other tRPC procedure from the HAR (`rewardsArbiter.*`, `credits.*`, `subscriptions.*`, `user.*`, etc.). Don't "incidentally" wire them up.
- A `deals.refreshActivityOfferPlacement(offerId)` server-side re-verify mutation. (It's in the additive scope table — defer unless explicitly scoped in.)
- Real Ada chatbot integration. The mock dialog is the demo.
- Push notifications, websockets, SSE.
- Modifying the partner shelf ("Started a partner offer?") beyond static placeholder.
- Broader Earn redesign, top navigation, anything outside `/earn/activity`.

When tempted to add something out of scope: note it as a follow-up, don't build it.

---

## 6. Execution mode — 12-hour sprint

This repo is being built in a time-boxed sprint. The two things that kill solo 12h sprints:

1. **Backend yak-shaving.** The Zod schema mirrors the HAR verbatim. Do not debate snake_case vs camelCase, validation message phrasing, or router composition. The HAR is the spec.
2. **Design perfectionism.** Pick the four status colors in the first 10 minutes of card work and never revisit. First reasonable hex wins.

### Anti-patterns to refuse
- **Abstractions "in case we need them later."** Three similar cards is better than a premature `<VariantFactory />`. Inline the variant switch.
- **Fixing things the HAR revealed that aren't in scope.** E.g., `rewardsArbiter.getUserCampaigns` returns all-null — note it, ignore it.
- **Boilerplate docstrings or WHAT-comments.** Comments explain WHY when it's non-obvious. Don't paraphrase function names.
- **Error handling on paths that can't fail.** Trust the Zod schema boundary; don't re-validate downstream.
- **Adding props "for flexibility."** Each variant has the props it has. Don't parameterize colors, copy, or spacing for hypothetical reuse.

### Hard off-ramps (apply in order when the clock bites)
See [implementation-phases.md §5](docs/investigations/my-activity-implementation-phases.md). In short: drop Rewarded variant → skip Playwright → skip Ada mock → drop partner shelf → ship what works.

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
- **"Should I build X?":** if it's not explicitly listed in §5 as in scope, default to no. Note as follow-up.
- **Design question:** pick the first reasonable option. Color, spacing, copy — first call is usually fine. Don't block on aesthetics.
- **Stack deviation tempting:** don't. Use what §3 says. If you genuinely think the stack is wrong for a specific task, ask the user before proposing an alternative.
- **Scope creep sneaking in:** stop. Re-read §5.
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
