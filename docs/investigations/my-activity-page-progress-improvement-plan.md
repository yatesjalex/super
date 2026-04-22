# My Activity — Reward Tracking Clarity: Investigation & Implementation Plan

**Status:** Planning (not yet implemented)
**Scope:** `My Activity` page only (`/earn/activity`)
**Branch:** `plan/my-activity-reward-clarity`
**Target implementation time:** ~1 day (single engineer + follow-up design pass)
**Author context:** From-scratch demo. Not inside Super.com's private codebase. Architecture, naming, and API shape are mirrored from publicly-observable traffic in the provided HAR and from `super-architecture.md`.

---

## 1. Problem Statement

The `My Activity` page on Super.com's Earn surface is the single place a user goes to ask:

> *"Is Super actually tracking the reward I started? Where am I in it? What do I do next?"*

Today the page answers those questions poorly:

- **Ambiguous state.** Every item in the `Pending` bucket shows the same bare warning — *"Reinstall the app and check your eligibility"* — regardless of whether Super is still verifying the install, the attribution silently failed, or the user simply never opened the app. One message is doing the work of three distinct states.
- **Opaque progress.** Offers in `In progress` show only the *next* milestone label and its reward. Users cannot see overall progress (`1 / 10 missions`), total earnable, or whether any earlier milestone is stuck.
- **No freshness signal.** The page never tells the user when the data was last checked. There is no "Last updated" timestamp, no manual refresh, and no indication that the system is polling. Combined with the ambiguous state above, users have no way to build trust that tracking is actually live.
- **No support path.** The only escape hatch on My Activity is the generic help icon in the top-right nav. When attribution fails — the one moment a user genuinely needs contextual help — the card does not offer a relevant CTA.
- **Information asymmetry with the side drawer.** The offer detail drawer (`/earn/offer/:id`) already surfaces a rich progress model: *"Install confirmed"* badge, `1 / 10 Missions`, `$0 / $127.88 Earnings`, a 10% progress bar, a full mission list, and contextual guidance like *"We're verifying your install"* and *"Don't give up!"*. My Activity has none of this, despite being the surface the user sees first.

The symptom of all of the above is support load and churned rewards. The fix is not a rebuild — the data already exists.

---

## 2. Product Opportunity

My Activity should let a user answer each of the following in under two seconds, without opening the detail drawer:

1. Did Super detect my activity? (**Tracking** vs **Needs Attention**)
2. Am I making progress? (**In Progress** with a visible bar)
3. What's the next milestone / next payout?
4. When was this last checked? (freshness cue)
5. What do I do if it's stuck? (contextual support CTA, only when relevant)
6. What have I already earned? (**Rewarded** bucket, currently empty/unused in the page)

The smallest believable intervention is a **card upgrade plus a freshness model**, built on top of the *existing* `deals.getActivityOfferPlacements` response. No new services, no realtime infrastructure, no redesign of the side drawer.

---

## 3. Artifact Inventory

| Artifact | Location | Used for |
|---|---|---|
| Network capture | `myactivitygames.har` (≈ 58 MB, 1,188 entries, 56 tRPC calls) | API shape, endpoint naming, state values, call cadence |
| Screenshot 1 | `/earn/activity` page | Current My Activity rendering |
| Screenshot 2 | `/earn/offer/:id` (install-confirmed drawer) | Rich progress model to borrow from |
| Screenshot 3 | `/earn/offer/:id` (verifying-install drawer) | "We're verifying your install" state |
| Architecture doc | [super-architecture.md](../../super-architecture.md) | Stack, API gateway, naming, observability |

---

## 4. HAR Findings (observed)

### 4.1 Procedures called on My Activity

All 19 tRPC procedures that fire during the session:

| Procedure | Calls | Role on this page |
|---|---:|---|
| **`deals.getActivityOfferPlacements`** | 7 | **Primary data source for My Activity.** Returns the three buckets. |
| `deals.getViewEarnBrowse` | 4 | Powers the Earn browse page (groups, categories, offer ids); unrelated to My Activity |
| `deals.getGoal` | 6 | Returns 404 `GOAL.NOT_FOUND` for this user — feature-flagged or not-yet-rolled-out |
| `deals.getSurvey` | — | Surveys on Earn |
| `rewardsArbiter.getUserCampaigns` | 4 | All campaign slots (`world_winner`, `sweepstakes`, `missions`, `streaks_v0`, `breadcrumb_rebates_exp_v1`, `super_plus_onboarding_rewards`, `rx_prescription_fill_rewards`, `rx_every_fill_rewards`, `monthly_rebates_credit`, `boosted_cashback`) — **all `null` for this user**. Campaign surface, not our scope. |
| `credits.getUserCredits` | 4 | Wallet / ledger. Useful for "Rewarded" summary (out of scope v1). |
| `user.getUserIdentity` / `user.getUserProfile` / `user.getTravelProfile` | 1 each | Identity bootstrap |
| `userPreferences.getPreferences` | 1 | Prefs |
| `subscriptions.getSubscriptions(Details)` | 1 each | Super+ membership |
| `snapcommerceBackend.getPaymentMethods` / `.getRecentSearches` / `.getUpcomingBookings` | 1 each | App shell / nav |
| `notifications.getNotifications` | 1 | Nav bell |
| `pay.cards.isCardVisible` | 1 | Pay surface |
| `gladApp.getAdaJWT` | 1 | Ada support chatbot token |
| `userPrivacy.publishConcordConsentLog` (POST — only mutation) | 1 | Consent logging |

### 4.2 The shape of `deals.getActivityOfferPlacements` (canonical — use verbatim)

```
GET /snapcommerce/api/trpc/deals.getActivityOfferPlacements
     ?input={"device_platform":"android"}
```

**Response body (reduced to the fields that matter for this plan):**

```jsonc
{
  "result": {
    "data": {
      "data": {
        "pending":     [Offer, ...],   // 3 items observed — all "RETRY"
        "in_progress": [Offer, ...],   // 1 item observed  — "IN_PROGRESS"
        "completed":   [Offer, ...]    // 0 items observed
      }
    }
  }
}
```

Each `Offer` (fields present in HAR):

```jsonc
{
  "id": "23fcf8db-1643-47ec-9f0e-38d55564a7f4",
  "title": "Ball Sort Puzzle - Color Sort - Android",
  "icon_url": "...",
  "images": { "default": null, "medium": null, "large": "..." },
  "assets": { "images": {...}, "video_url": "...", "screenshots": [...] },
  "description": "",
  "secondary_description": "<p>...</p>",
  "additional_information": "<p>...</p>",
  "detailed_highlights": null,
  "supported_platforms": ["IOS", "Android"],
  "offer_status": "pending",            // enum: observed {"new","pending"}; likely more exist
  "payout": "127.88",                   // string dollars, total earnable
  "requirements": "",
  "redirect_url": "https://api.super.getgokart.ai/.../redirect?offerId=...",
  "categories": ["Puzzle"],
  "events": [
    {
      "id": "...",
      "name": "Install and Open",
      "payout": null,                    // null for "install" event
      "is_completed": true,
      "days_remaining": null,
      "completed_at": "2026-04-21T22:30:04.600188+00:00",
      "is_expired": false,
      "display_order": 1,
      "is_side_quest": false
    },
    { "name": "Sort level 10 Completed", "payout": "0.38", "is_completed": false, "display_order": 2, ... },
    // ... 8 more events
  ],
  "last_completed_at": "2026-04-21T22:30:04.600188+00:00",
  "started_at":        "2026-04-21T22:30:04.600188+00:00",
  "support_url": null,                  // hook point for contextual support
  "partner_slug": "gokart",             // attribution partner
  "metric_value": null,
  "payout_boost_factor": null,
  "featured_copy": null,
  "user_offer_activity": {
    "status": "IN_PROGRESS",            // observed {"RETRY","IN_PROGRESS"}
    "created_at": "2026-04-21T01:00:53.690972+00:00"
  },
  "offer_progress_state": null          // reserved / future
}
```

### 4.3 State vocabulary observed

| Field | Observed values | Semantics (inferred) |
|---|---|---|
| bucket (key in response) | `pending`, `in_progress`, `completed` | Coarse grouping used by UI |
| `user_offer_activity.status` | `RETRY`, `IN_PROGRESS` | Per-user state on this offer |
| `offer_status` | `new`, `pending` | Attribution/review state on the offer item itself |

Other values almost certainly exist in the full production enum (e.g. `COMPLETED`, `REWARDED`, `EXPIRED`, `INITIATED`), but **we should not pretend to know them** — the plan treats unknown values as pass-through strings.

### 4.4 Freshness / realtime signals

- **No WebSocket, SSE, or long-poll traffic.** Not on this page, not anywhere in the capture.
- **No push channel.** No FCM / APNS beacons from the browser.
- **No polling timer.** The 7 calls to `getActivityOfferPlacements` cluster around user-driven navigation (gaps of 98s, 95s, 433s, 5,296s, 116s, 123s) — consistent with React Query refetch-on-focus or manual navigation, not a fixed interval.
- **`cache-control: private`** on the response; no `etag`, no `last-modified`.
- **The only mutation** across the entire session is `userPrivacy.publishConcordConsentLog`. Nothing exposes a "recheck attribution" or "refresh offer" endpoint from the browser.

**Implication:** any "live" feeling on this page has to come from *client-triggered* refetch and a *client-computed* "last updated" label. A fake realtime claim is worse than an honest freshness cue.

### 4.5 URL structure

- **My Activity:** `https://www.super.com/earn/activity`
- **Offer detail drawer:** `https://www.super.com/earn/offer/:offerId`
- Both served from the same React SPA shell at `www.super.com`; asset host `cdn.super.com`; code-split chunks under `/build/static/js/*.chunk.js`.

---

## 5. Screenshot Observations

### 5.1 My Activity today (current state)

- **`Pending`** section has 3 items (Uber Eats, Hulu+ Live TV, Animals & Coins - AOS). Each card shows: icon tile, title, warning triangle, and the string *"Reinstall the app and check your eligibility"*. No progress, no timestamp, no support link, no differentiation between the three.
- **`Started a partner offer?`** row with Besitos / Adgem / MyChips — external partner redirects. Out of scope.
- **`In progress`** section has 1 item (Ball Sort Puzzle). Card shows: icon, title, `Sort level 10 Completed` as subline (the *name of the next milestone*, not its completion state), and `Next reward $0.38` on the right. No overall progress, no "1 / 10", no start date, no freshness.
- **No `Completed` / `Rewarded` section rendered** — likely suppressed when the bucket is empty.
- **No refresh control** anywhere on the page.

### 5.2 Side drawer (for reference — not our target to redesign)

The drawer already has the ingredients My Activity is missing:

- `Install confirmed` pill with check icon
- `Continue` + `Get support` buttons at the top of the drawer
- `UP NEXT` callout card with milestone name + reward amount
- Summary row: `1 / 10 Missions` · `$0 / $127.88 Earnings`
- Progress bar with `10%` label
- Full scrollable mission list with per-row payout
- "Verifying" variant: `We're verifying your install. This can take up to 1 hour.`
- "Don't give up!" footer nudge: *"Missing an earlier mission won't stop you from earning rewards on later ones."*

**The key insight: every one of the drawer's clarity moves is driven by fields that are already in the My Activity response.** We don't need new data; we need to surface it.

---

## 6. Findings from `super-architecture.md`

Relevant conclusions we should mirror, not fight:

- **API gateway:** `www.super.com/snapcommerce/api/trpc/{router}.{procedure}` (tRPC, GET for queries, POST for mutations). Keep the `deals.*` router. Do not invent REST routes.
- **Frontend:** React SPA, webpack build, MUI + internal component kit, Poppins. No Next.js.
- **Data plane:** Postgres / Redis / Snowflake on the server. Not directly accessible from the browser, so any "last verified at" value must come through tRPC.
- **Observability:** Amplitude for product analytics + feature flags; Datadog server-side APM; TrackJS in-browser error capture. New events (`my_activity_refresh_clicked`, `my_activity_card_clicked`) should go through `productAnalytics.publishEventForEnrichment` (already in use).
- **Support:** Ada chatbot gets its JWT via `gladApp.getAdaJWT(snapcommerceUserId)`. The support CTA on Needs-Attention cards should open Ada in an offer-scoped context rather than linking to a generic help page when possible.
- **Auth/session:** Custom JWT (cookies `ID`, `exp_uuid`, `guid`). My Activity is authenticated — nothing to change there.
- **Legacy naming:** the `snapcommerce` path prefix is real. Keep it in URLs and procedure names.

### 6.1 Confidence matrix

| Assumption | Confidence | Basis |
|---|---|---|
| `deals.getActivityOfferPlacements` powers My Activity | **High** | Directly observed; shape matches buckets in screenshots |
| Three buckets are `pending`, `in_progress`, `completed` | **High** | Observed response keys |
| `user_offer_activity.status` can take values beyond `{RETRY, IN_PROGRESS}` | **High** | Completed bucket would need at least one more value |
| `offer_status` semantics are distinct from `user_offer_activity.status` | **Medium** | Both present on same offer with different values; exact contract unknown |
| No server-side "last verified at" exists today | **Medium** | Not observed in payload, but absence isn't proof |
| Safe to add derived fields client-side without backend change | **High** | All fields needed are already in the response |
| Ada chatbot is the correct support surface for an offer-scoped CTA | **Medium** | Ada is the only chat surface in the HAR; alternative is partner `support_url` when non-null |
| Refetch-on-focus / client-triggered refresh is acceptable UX | **High** | Matches the observed request cadence in the HAR |

---

## 7. Proposed User-Facing State Model

Map observed backend signals → four customer-facing statuses. Each status has a distinct icon, color, and action.

| User-facing status | Backend signals that map to it | Copy on card | Primary CTA |
|---|---|---|---|
| **Tracking** | `bucket == pending` AND `user_offer_activity.status` ∈ (`INITIATED`, `PENDING`, unknown) AND recency of `user_offer_activity.created_at` ≤ 1 hour | "We're verifying your activity. This can take up to 1 hour." | None (passive) |
| **In Progress** | `bucket == in_progress` | "{next-event-name} · Next reward ${amount}" + `X / Y missions · $A / $B earned` + progress bar | Card click → drawer |
| **Rewarded** | `bucket == completed` OR `user_offer_activity.status ∈ (REWARDED, COMPLETED)` | "Earned ${total} · Completed {completed_at}" | Card click → drawer (read-only) |
| **Needs Attention** | `bucket == pending` AND (`user_offer_activity.status == RETRY` OR recency of `user_offer_activity.created_at` > 1 hour without progress) | "We didn't detect your activity. Try reinstalling the app, or get help." | **Get support** (opens Ada with offer context) |

Notes:
- **"Stale" is never shown to users.** Freshness is surfaced as "Last updated 3 min ago" or "Checking for updates…", per the brief.
- The `> 1 hour` heuristic mirrors the drawer's own copy (*"This can take up to 1 hour"*), so Needs-Attention doesn't fire prematurely.
- If `user_offer_activity.status` arrives with a value we don't recognize, we default to the coarse bucket and never crash. Unknown enum values are **pass-through**, not exceptions.

---

## 8. Proposed API Shape

**Principle: reuse `deals.getActivityOfferPlacements` verbatim. No new procedure for v1.** Every visual change in this plan is powered by a field that is already in the response.

### 8.1 Required (v1) — no backend change

The existing response contains everything the redesigned card needs:

- Bucket → coarse grouping
- `events[]` → milestone list, completed count, next incomplete milestone name & payout
- Sum of `events[].payout` where `is_completed == true` → earned so far
- `payout` → total earnable
- `started_at`, `last_completed_at` → card timestamps
- `user_offer_activity.{status, created_at}` → derive Tracking vs Needs Attention
- `support_url` → partner-specific deep link when present
- `partner_slug` → Ada context payload

The only purely client-side addition is a `lastSyncedAt` derived from React Query's `dataUpdatedAt`.

### 8.2 Nice-to-have (v2) — small additive backend proposal

If the deals service team is willing to add one field, the single highest-value addition is a **server-side verification timestamp**, because it tells the user what Super knows, not what this browser last asked:

```diff
  user_offer_activity: {
    status: "RETRY" | "IN_PROGRESS" | ...,
-   created_at: "2026-04-21T01:00:53.690972+00:00"
+   created_at: "2026-04-21T01:00:53.690972+00:00",
+   last_verified_at: "2026-04-21T22:30:04.600188+00:00"   // additive; nullable
  }
```

This is backward-compatible (nullable, ignored by older clients) and directly supports an honest "Last checked 3 min ago" label.

**Explicitly deferred:** a dedicated `deals.refreshActivityOfferPlacement(offerId)` mutation that forces a server-side re-verification. Attractive, but the current page works fine with a client-side refetch, and adding a mutation invites rate-limiting and abuse concerns that are out of scope for a one-day build.

---

## 9. Proposed Freshness / Refresh Strategy

Three layers, in order of simplicity:

1. **Client-side `lastSyncedAt`.** Read from React Query's `dataUpdatedAt`. Format with `Intl.RelativeTimeFormat`: *"Just now" / "2 min ago" / "17 min ago" / "1 h ago"*. Update the label on a 30 s tick without refetching. One line on the page header, and optionally in small print on each card.
2. **Manual refresh.** A refresh icon button in the page header (not on every card) calls `queryClient.invalidateQueries(['deals.getActivityOfferPlacements'])`. Show a brief spinner; on success, flash *"Updated just now"*. Throttle to once per 10 s client-side to avoid spam.
3. **Refetch on tab focus.** Already the React Query default with `refetchOnWindowFocus: true`. Explicitly enable it on this query if it is disabled globally. No timer-based polling — honest freshness > fake realtime.

Copy rules:
- While the request is in flight, the label reads *"Checking for updates…"*, not "Live" or "Syncing in real time."
- Never claim realtime. The server is not pushing.

---

## 10. My Activity Information Architecture

Page-level layout, top to bottom:

```
┌────────────────────────────────────────────────────────────────┐
│ ← My Activity                                     [↻ refresh]  │
│ Last updated 2 min ago                                          │
├────────────────────────────────────────────────────────────────┤
│ Needs Attention (n)                       ← only when n > 0   │
│   [ Offer card ]                                                │
│   [ Offer card ]                                                │
├────────────────────────────────────────────────────────────────┤
│ In Progress (n)                                                 │
│   [ Offer card with progress bar ]                              │
├────────────────────────────────────────────────────────────────┤
│ Tracking (n)                              ← only when n > 0   │
│   [ Offer card ]                                                │
├────────────────────────────────────────────────────────────────┤
│ Rewarded (n)                              ← only when n > 0   │
│   [ Offer card ]                                                │
├────────────────────────────────────────────────────────────────┤
│ Started a partner offer?                                        │
│   [Besitos] [Adgem] [MyChips]   ← unchanged                    │
└────────────────────────────────────────────────────────────────┘
```

**Design choices, stated plainly:**

- **Needs Attention is pinned to the top.** It is the only bucket with a required user action. Surfacing it first is the single biggest trust improvement.
- **Section order when all are populated:** Needs Attention → In Progress → Tracking → Rewarded. Rewarded last because it's ambient, not actionable.
- **Tracking is a separate section from Needs Attention.** This is the core editorial change: one message today ("Reinstall the app…") splits into two user-truths ("We're checking" vs "Something went wrong").
- **Empty sections render nothing.** No ghost headers.
- **Partner-offer footer is unchanged.** It's a redirect shelf, not activity.
- **Refresh and "Last updated" live at the page level**, not repeated per card, to avoid visual noise.

---

## 11. Card Anatomy

One component, four variants driven by the user-facing status. Every field is already in the response.

```
┌────────────────────────────────────────────────────────────────┐
│ [icon]  Title (partner if relevant)       [status pill]        │
│         ─────────────────────────────────────────               │
│         <variant-specific body>                                  │
│                                                                 │
│         Started {relative}  •  Last updated {relative}          │
│         [ Primary CTA, only if Needs Attention or Rewarded ]    │
└────────────────────────────────────────────────────────────────┘
```

### 11.1 `Tracking` variant
- Status pill: **Tracking** (neutral blue)
- Body: *"We're verifying your activity. This can take up to 1 hour."*
- No progress bar, no CTA
- Bottom line: `Started 12 min ago`

### 11.2 `In Progress` variant
- Status pill: **In Progress** (green)
- Body line 1: `{X} / {Y} missions · ${earned} / ${total} earned`
- Body line 2: progress bar with `{percent}%` label, computed from `sum(events.is_completed) / events.length` (or sum of completed payouts / total payout — pick one and document)
- Body line 3: **Up next:** `{next-event-name} — ${next-event-payout}`, where "next" is the lowest `display_order` with `is_completed == false`
- Bottom line: `Started 3 d ago · Last progress 2 h ago`
- Click anywhere on card → opens drawer (existing route)

### 11.3 `Rewarded` variant
- Status pill: **Rewarded** (gold/filled green check)
- Body: `Earned ${payout} · Completed {completed_at relative}`
- No CTA inline; clicking opens drawer for read-only history

### 11.4 `Needs Attention` variant
- Status pill: **Needs Attention** (amber, not red — red reads as "error")
- Body: *"We didn't detect your activity yet. Try reopening the app, or get help."* (Copy is generic because we don't actually know the failure mode from the payload; don't lie about cause.)
- **Primary CTA:** `Get support` — opens Ada with payload `{ offerId, partner_slug, user_offer_activity.status }`, falling back to `support_url` if present.
- **Secondary link:** `Try again` — re-opens `redirect_url` so the user can re-trigger attribution.
- Bottom line: `Started 2 h ago`

---

## 12. UX Behavior Details

- **Optimistic feel without fake realtime.** The refresh icon animates on click; the cards themselves animate the progress bar when `events.is_completed` flips true between fetches (React Query makes the before/after comparison trivial — no extra state).
- **Skeletons, not spinners.** One skeleton card per bucket while first-loading. On refetch, keep prior data visible and show a subtle *"Checking…"* pill in the header.
- **Error handling.** If the tRPC call fails, show a quiet inline error at the top ("Couldn't check for updates — try again") with a retry button. Do **not** blow away the last-good data.
- **Empty state (no offers anywhere).** One illustration + CTA linking to `/earn` — unchanged from today if current empty state already exists.
- **Accessibility.** Status pills have text labels, not color-only. Progress bar has `aria-valuenow/min/max`. Refresh button announces "Checking for updates" via `aria-live="polite"`.

---

## 13. Support Flow Recommendation

Support is surfaced **only when it's actually useful**, to avoid the "every card has a help icon" anti-pattern:

| Trigger | CTA | Destination |
|---|---|---|
| Needs Attention card | `Get support` (primary button) | Ada chatbot, pre-scoped with `{ offerId, title, partner_slug, user_offer_activity.status }`; Ada's JWT is already minted by `gladApp.getAdaJWT` on session start |
| Any card with non-null `support_url` | `Partner help` (tertiary link) | External partner page (new tab) |
| Top-nav help icon | unchanged | Generic Ada |

Do not put support CTAs on Tracking, In Progress, or Rewarded cards — it dilutes the signal that Needs Attention means *do something*.

---

## 14. Design Handoff Notes

This section is meant to be handed to a designer (human or Claude) to produce final UI. Everything here is visual guidance only; the engineering contract is the rest of the doc.

### 14.1 Component inventory
1. **MyActivityPageHeader** — title, "Last updated" label, refresh icon button
2. **ActivitySection** — header (`Needs Attention`, `In Progress`, `Tracking`, `Rewarded`) + list of cards; hides when empty
3. **OfferActivityCard** — single card, four visual variants keyed by status
4. **StatusPill** — `Tracking | In Progress | Rewarded | Needs Attention`
5. **MilestoneProgress** — `X / Y missions · $A / $B` + progress bar
6. **RelativeTimestamp** — renders `"2 min ago"` from an ISO string; ticks every 30 s
7. **PartnerShelf** — unchanged; the existing "Started a partner offer?" row

### 14.2 What the design should communicate
- **Hierarchy.** Needs Attention must read as the most urgent thing on the page without screaming. Amber pill, card border tint allowed, but no icon animations on passive states.
- **Progress as a first-class element** in the In Progress variant. Bar + fraction + "Up next" line form a three-beat visual rhythm.
- **Honest calm for Tracking.** Blue pill, clock or radar icon, soft copy. Don't show a spinner, because nothing is spinning — the system is waiting.
- **Rewarded feels finished, not active.** Lighter card, muted type, celebratory check.

### 14.3 What the design should NOT do
- **Do not redesign the side drawer.** It works. The card should hint at its richness, not replace it.
- **Do not introduce a fifth status** ("Stale", "Unverified", "Delayed"). The model is exactly four.
- **Do not claim realtime.** No pulsing dots, no "Live" badges, no "Syncing now" unless an actual refetch is in flight.
- **Do not add per-card refresh buttons.** One refresh control at the page level is enough and avoids abuse.
- **Do not stack three CTAs on a single card.** At most: one primary (Get support), one secondary (Try again), plus the card itself is clickable.

### 14.4 Copy rules
- Status labels are two words max and title-cased: `Tracking`, `In Progress`, `Rewarded`, `Needs Attention`.
- Freshness is always relative and always client-computed: `Just now`, `N min ago`, `N h ago`, `N d ago`.
- Never use "stale", "failed", "error", "invalid" in customer-facing copy. Substitutes: `Needs attention`, `We didn't detect…`, `Try again`.
- The 1-hour verification window is drawn from the drawer's own copy, so both surfaces stay consistent.

### 14.5 Tokens & polish (notes for design, not binding)
- MUI theme already in repo; reuse `theme.palette.warning` for Needs Attention and `theme.palette.success` for Rewarded. Tracking = `palette.info`. In Progress = `palette.primary` or `success.light`.
- Poppins is the font family per `super-architecture.md` §2 — nothing to add.
- Progress bar: MUI `LinearProgress` variant `determinate`, height bumped to 8px for readability.
- Card elevation: flat on default; `elevation=1` on hover.

---

## 15. Phased Implementation Recommendation

**Phase 0 (spike, ~30 min):** stand up a route-level fixture that replays the HAR payload so every engineer sees the same data. One fixture file, one loader in the query client during dev mode.

**Phase 1 (the one-day demo — v1):**
1. `deriveActivityStatus(offer)` pure function — takes an offer, returns one of `Tracking | InProgress | Rewarded | NeedsAttention`. Unit-tested against fixtures for all observed state combinations.
2. `OfferActivityCard` with the four visual variants, driven by the status function.
3. Re-bucketed page layout: Needs Attention → In Progress → Tracking → Rewarded → Partner shelf.
4. Page-level `Last updated` + manual refresh, driven by React Query's `dataUpdatedAt` + `invalidateQueries`.
5. Ada support CTA on Needs Attention, with offer-scoped payload.
6. Amplitude instrumentation: `my_activity_viewed`, `my_activity_refresh_clicked`, `my_activity_card_clicked { status }`, `my_activity_support_clicked`.

**Phase 2 (follow-up, deferred):**
- Backend adds `user_offer_activity.last_verified_at` (additive, nullable).
- Client prefers `last_verified_at` over client `dataUpdatedAt` when present — the freshness label then reflects server truth instead of browser fetch time.
- A/B test (via Amplitude flags) Needs-Attention-at-top vs In-Progress-at-top to confirm the hierarchy choice.
- Localize relative timestamps beyond `en-US`.

**Phase 3 (out of scope for this demo):**
- `deals.refreshActivityOfferPlacement(offerId)` server-side re-verify mutation.
- Push / realtime channel.
- Any changes to the side drawer.
- Rewarded bucket richness (link through to ledger / `credits.getUserCredits`).

---

## 16. Concrete File / Module Layout (proposed)

Mirroring `super-architecture.md`'s implied structure (React SPA, webpack, MUI, tRPC client). Paths are proposals — adjust to whatever the monorepo convention is.

```
apps/web/src/features/earn/
  activity/
    MyActivityPage.tsx                     # route component for /earn/activity
    components/
      MyActivityPageHeader.tsx             # title, last-updated, refresh button
      ActivitySection.tsx                  # bucket-aware section wrapper
      OfferActivityCard.tsx                # single card, delegates to variant
      OfferActivityCard.Tracking.tsx
      OfferActivityCard.InProgress.tsx
      OfferActivityCard.Rewarded.tsx
      OfferActivityCard.NeedsAttention.tsx
      StatusPill.tsx
      MilestoneProgress.tsx
      RelativeTimestamp.tsx
    hooks/
      useActivityOfferPlacements.ts        # wraps trpc.deals.getActivityOfferPlacements
      useLastSyncedAt.ts                   # wraps dataUpdatedAt + 30s tick
      useRefreshActivity.ts                # invalidateQueries + 10s throttle
    lib/
      deriveActivityStatus.ts              # pure function, unit-tested
      formatRelative.ts                    # Intl.RelativeTimeFormat wrapper
      openAdaForOffer.ts                   # opens Ada with offer context
    __fixtures__/
      getActivityOfferPlacements.tracking.json
      getActivityOfferPlacements.in-progress.json
      getActivityOfferPlacements.rewarded.json
      getActivityOfferPlacements.needs-attention.json
    __tests__/
      deriveActivityStatus.test.ts
      OfferActivityCard.test.tsx
```

Routing:
- `/earn/activity` → `MyActivityPage` (exists today; we are replacing the rendered content, not the route)
- `/earn/offer/:id` → **unchanged** (side drawer route)

tRPC client usage stays at the same call site, with the same input:

```ts
const q = trpc.deals.getActivityOfferPlacements.useQuery(
  { device_platform: platform },
  { refetchOnWindowFocus: true, staleTime: 30_000 }
);
```

No new tRPC procedures are added in v1.

---

## 17. Analytics

All events via the existing `productAnalytics.publishEventForEnrichment` path. Event names are additive and don't collide with anything in the capture.

| Event | Properties |
|---|---|
| `my_activity_viewed` | `pending_count`, `in_progress_count`, `rewarded_count`, `needs_attention_count` |
| `my_activity_card_viewed` | `offer_id`, `partner_slug`, `derived_status`, `bucket`, `user_offer_activity_status` |
| `my_activity_card_clicked` | same as above |
| `my_activity_refresh_clicked` | `source: "header" \| "auto-focus"`, `seconds_since_last_fetch` |
| `my_activity_support_clicked` | `offer_id`, `partner_slug`, `derived_status` |
| `my_activity_try_again_clicked` | `offer_id`, `partner_slug` |

These plug directly into Amplitude (the architecture doc identifies Amplitude as the product analytics + flags tool of record).

---

## 18. Risks & Tradeoffs

| Risk | Mitigation |
|---|---|
| The real production enum for `user_offer_activity.status` contains values we haven't seen, and our derivation routes them incorrectly | `deriveActivityStatus` treats unknown values as **bucket pass-through**; it never throws, and the card gracefully renders with a neutral status pill that uses the server-provided bucket label as fallback. |
| Client-only "Last updated" is technically the browser's view of the world, not Super's | v1 label says "Last checked" (client truth); v2 adds `last_verified_at` for server truth. Both are honest; neither claims realtime. |
| Refresh button could be hammered | Client throttle at 10 s; no abuse vector on the server beyond what already exists (the query is already GET-cacheable at the edge). |
| Needs Attention heuristic fires too eagerly (e.g. at the 61-minute mark) | Gate on `user_offer_activity.status == RETRY` first; the time-based fallback is secondary. The 1-hour number mirrors the drawer's existing copy so we don't contradict ourselves. |
| Ada context payload exposes more than it should | Pass only `{ offer_id, title, partner_slug, derived_status }` — no user PII beyond what Ada already receives via its JWT. |
| Server adds `last_verified_at` later with a different name or shape | Card already reads freshness from a single `useLastSyncedAt` hook; only that hook changes. |

### 18.1 What could go wrong that's worth calling out
- **Misreading `offer_status` vs `user_offer_activity.status`.** The plan treats `user_offer_activity.status` as the per-user signal (likely right, based on its placement and name). If that's backward, the derivation function needs one line flipped — but the UI shape is unaffected.
- **`completed` bucket may already house `REWARDED` payouts that this UI doesn't show.** We did not observe any, so the Rewarded variant is designed from inference. This is explicitly called out in §6.1's confidence matrix.

---

## 19. Explicit Out-of-Scope Notes

For this one-day demo we are **not**:

- Redesigning the side drawer / offer detail view (`/earn/offer/:id`).
- Building a new tRPC procedure for manual refresh (`deals.refreshActivityOfferPlacement`).
- Introducing a push / websocket / SSE channel.
- Touching `rewardsArbiter.getUserCampaigns`, `deals.getGoal`, or any non-activity procedure.
- Modifying the partner-offer footer ("Started a partner offer?").
- Re-styling the broader Earn surface or the top navigation.
- Adding ledger details to Rewarded cards (would require `credits.getUserCredits` cross-linking — nice Phase 3 item).
- Localizing beyond `en-US`.

---

## 20. Summary of Observed vs Inferred vs Proposed

| Category | Items |
|---|---|
| **Observed (HAR / screenshots)** | Endpoint name, URL shape, buckets (`pending`, `in_progress`, `completed`), all documented offer fields, events structure, state values `RETRY` & `IN_PROGRESS`, offer_status values `new` & `pending`, request cadence, no realtime channel, routing under `/earn/*`, cache-control private, single mutation in session |
| **Inferred** | Full enum of `user_offer_activity.status` beyond observed values; exact semantics of `offer_status` vs `user_offer_activity.status`; existence of a server-side verification timestamp; Ada-chatbot-as-correct-support-surface for contextual help |
| **Proposed (new)** | Four-status user-facing model; section ordering with Needs Attention pinned to top; card anatomy & variants; client-side `Last updated` label; page-level manual refresh with 10 s throttle; contextual Ada support payload; analytics event names; additive `last_verified_at` field (v2 only) |

---

## 21. Handoff Checklist

Before building:

- [ ] Designer reviews §11, §13, §14 and produces Figma for the four card variants + section layout.
- [ ] Engineering confirms React Query version and `refetchOnWindowFocus` default.
- [ ] Product confirms the Needs-Attention heuristic (`RETRY` OR `> 1h with no progress`) matches the deals-team model.
- [ ] Analytics confirms Amplitude event names don't collide.
- [ ] Support confirms Ada can accept the `{ offerId, partner_slug }` context payload.

Before shipping:

- [ ] Unit tests on `deriveActivityStatus` pass against all four HAR-derived fixtures.
- [ ] Storybook (or equivalent) snapshot for all four card variants.
- [ ] Amplitude events firing in staging.
- [ ] Keyboard-only navigation through the page works end-to-end.
- [ ] Screen reader announces status pills and progress fractions.

---

*End of plan.*
