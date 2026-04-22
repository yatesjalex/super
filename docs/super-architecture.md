# Super.com — Architecture Overview

Reverse-engineered from three HAR captures (general browsing, Super+ signup, perf waterfall) plus the Full-Stack Engineer job description. Findings are marked **[observed]** when visible in HAR traffic, **[JD]** when from the job description only, and **[inferred]** when deduced from patterns.

---

## 1. System context (high level)

```mermaid
flowchart LR
    User([Browser user])
    subgraph Edge["Edge / CDN"]
        CF[Cloudflare<br/>WAF + bot mgmt<br/>cf-ray, cf_clearance]
        CFR[CloudFront<br/>via 1.1 *.cloudfront.net]
    end
    subgraph Frontend["Frontend (React SPA)"]
        SPA[www.super.com<br/>React app shell]
        ASSETS[cdn.super.com<br/>/build/static/js/*.chunk.js]
    end
    subgraph Backend["Backend (AWS origin)"]
        API[tRPC gateway<br/>/snapcommerce/api/trpc/*]
        MS[Node.js + Python<br/>microservices]
        DB[(Postgres / RDS)]
        CACHE[(Redis)]
        DW[(Snowflake<br/>data warehouse)]
    end
    subgraph Third["Third-party SaaS"]
        TP[Analytics, payments,<br/>fraud, support,<br/>maps, partners]
    end

    User -->|HTTPS| CF
    CF --> CFR
    CFR --> SPA
    CFR --> ASSETS
    SPA -->|tRPC GET/POST| API
    API --> MS
    MS --> DB
    MS --> CACHE
    MS -.nightly/CDC.-> DW
    SPA <-->|pixels, SDKs,<br/>iframes, JWTs| TP
```

**Edge path:** Client → Cloudflare (WAF, `cf-ray`, `__cf_bm`) → CloudFront (`via: 1.1 *.cloudfront.net`) → AWS origin (IPs in 18/34/35/44/52 ranges) **[observed]**.

**Origin region:** `cf-ray` edge suffix `-LAX` seen **[observed]**; origin region not positively identified but internal hostnames like `cafe` and `Golfe2` leak through `server:` headers.

---

## 2. Frontend stack

| Layer | What it is | Evidence |
|---|---|---|
| Framework | **React** SPA | `/build/static/js/main.<hash>.js` + `.<id>.<hash>.chunk.js` pattern **[observed]** |
| Build tool | Custom webpack or Vite (not Next.js, not CRA default) | No `_next/` paths; `/build/` prefix **[inferred]** |
| UI kit | Material-UI + internal component library | **[JD]**; no MUI class fingerprints leaked in URLs |
| Asset host | `cdn.super.com` (Cloudflare-fronted) | **[observed]** |
| Fonts | Google Fonts — Poppins | `fonts.googleapis.com`, `fonts.gstatic.com` **[observed]** |

---

## 3. API surface — tRPC, not REST or GraphQL

All API calls follow `www.super.com/snapcommerce/api/trpc/{router}.{procedure}` **[observed]**. No `/graphql`, no `/v1/...` REST routes, no OpenAPI spec surfaced. This is a notable deviation from the JD (which doesn't mention tRPC) and worth calling out in the interview.

Observed tRPC routers suggest the following **service boundaries** on the backend. The `snapcommerce` prefix is a tell: Super.com was formerly **SnapTravel/SnapCommerce**, so the monorepo/gateway still carries that name.

```mermaid
flowchart TB
    subgraph Gateway["tRPC API gateway — /snapcommerce/api/trpc/*"]
        direction TB
    end

    subgraph Identity["Identity & user"]
        U[user.getUserIdentity<br/>user.getUserProfile<br/>user.getToken<br/>user.getTravelProfile]
        UP[userPreferences.getPreferences<br/>userPreferences.updatePreferences]
        UPR[userPrivacy.publishConcordConsentLog]
    end

    subgraph Fintech["Fintech & rewards"]
        SUB[subscriptions.*<br/>Super+ enrollment & billing]
        CR[credits.getUserCredits<br/>rewards ledger]
        MIDAS[midas.*<br/>cash advance / BNPL]
        PAY[pay.cards.isCardVisible<br/>payHub.getTokenizationConfig]
        SPC[superplusClaims.getClaims]
    end

    subgraph Travel["Travel & commerce"]
        SB[snapcommerceBackend<br/>bookings, payment methods,<br/>recent searches]
        REC[recommender.*<br/>map view, favorites,<br/>ML job status]
    end

    subgraph Platform["Platform"]
        N[notifications.getNotifications]
        PA[productAnalytics.publishEventForEnrichment]
        GA[gladApp.getAdaJWT]
        FF[/amp/exp/remote/sdk/v2/vardata<br/>Amplitude-backed flags]
    end

    Gateway --> Identity
    Gateway --> Fintech
    Gateway --> Travel
    Gateway --> Platform
```

**Talking-point question for the interview:** Is tRPC used for public-facing APIs only, or do backend services talk to each other via tRPC as well? Most tRPC shops draw the line at the browser boundary and use something else (gRPC, REST, events) between services.

---

## 4. Data plane

From JD + HAR:

- **Postgres** — primary operational store **[JD]**, almost certainly on **AWS RDS** **[JD]**
- **Redis** — caching / session / rate-limiting **[JD]**; not directly visible in HAR (server-side only)
- **Snowflake** — analytics warehouse **[JD]**; not visible in HAR
- **Amplitude** — doubles as feature-flag/experiment store via `sr-client-cfg.amplitude.com/config` and the internal `/amp/exp/remote/sdk/v2/vardata` endpoint **[observed]**

No GraphQL layer, no separate event bus directly visible from the browser. Server-to-server integrations (Kafka, SQS, Kinesis, etc.) aren't observable from HAR — fair thing to ask about.

---

## 5. Third-party integrations

```mermaid
flowchart LR
    subgraph Super["Super.com app"]
        SPA[React SPA]
    end

    subgraph Analytics["Analytics & experimentation"]
        AMP[Amplitude<br/>events + flags]
        GA4[Google Analytics 4<br/>G-62L1E88M2H]
        TT[TikTok Pixel]
        GADS[Google Ads / DoubleClick]
        CIO[Customer.io<br/>CDP + lifecycle]
        UP[Uptick pixel]
    end

    subgraph Obs["Session replay & errors"]
        HJ[Hotjar]
        CL[Microsoft Clarity]
        CON[Concord<br/>consent + replay]
        TJS[TrackJS<br/>JS error capture]
    end

    subgraph Pay["Payments & risk"]
        TX[TokenEx<br/>PCI card tokenization iframe]
        RSK[Riskified<br/>fraud scoring]
    end

    subgraph Travel["Travel partners"]
        SKY[Skyscanner analytics]
        GAR[GetAroom CDN<br/>hotel images]
        TAPI[TravelAPI.com images]
        GMAP[Google Maps JS API]
        GEO[GeoJS IP geolocation]
        RAD[Radar.io location]
    end

    subgraph Support["Support & monetization"]
        ADA[Ada Support chatbot<br/>JWT via gladApp.getAdaJWT]
        ROKT[Rokt post-purchase offers]
        SJV[SuperCash via sjv.io affiliate]
        MGLN[mgln.ai martech]
    end

    SPA --> Analytics
    SPA --> Obs
    SPA --> Pay
    SPA --> Travel
    SPA --> Support
```

Every vendor above was hit from the browser in at least one of the HARs. Evidence is in `super-architecture-evidence.md` if you want receipts.

---

## 6. Auth & session

No Auth0, Cognito, Okta, or Firebase Auth beacons **[observed]** — looks like **custom JWT-based auth** **[inferred]**.

- Token retrieval via `user.getToken` tRPC call
- Cookies seen: `ID`, `exp_uuid`, `guid`, `__cf_bm`, `cf_clearance`
- Per-session JWT minted for Ada chatbot via `gladApp.getAdaJWT(snapcommerceUserId)`
- No visible OAuth redirect dance (no `/authorize`, `/callback`)

---

## 7. Super+ signup flow (observed in `superplussignup.har`)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant L as landing.super.com
    participant W as www.super.com (React)
    participant API as tRPC gateway
    participant TX as TokenEx iframe
    participant GA as GA4 / Customer.io / Rokt

    U->>L: Lands on marketing page
    L->>W: Navigates to signup
    W->>API: user.getUserIdentity
    W->>API: subscriptions.getSubscriptions
    W->>TX: Load card iframe (htp.tokenex.com/iframe/v3)
    U->>TX: Enters card inside TokenEx iframe
    TX-->>W: Returns card token
    W->>API: subscriptions.enrollUserInSuperPlus<br/>(plan_id, trial=true, paid_trial_price=0)
    API-->>W: Subscription created
    W->>GA: subscription_created_frontend event
    W->>GA: Rokt offer wall + Google Ads conversion
```

Plan seen: `plan_id=f114f1d7-84d5-4052-b294-979ee6afe49f`, `$15/mo`, 7-day trial at $0.

---

## 8. Observability stack

| Concern | Vendor | Status |
|---|---|---|
| Server APM / logs / metrics | Datadog | **[JD]** — not visible in browser, likely server-only |
| Product analytics + experiments | Amplitude | **[observed]** — also serves feature flags |
| Marketing analytics | Google Analytics 4, TikTok, Google Ads | **[observed]** |
| Customer data / lifecycle | Customer.io | **[observed]** |
| Session replay | Hotjar **and** Microsoft Clarity **and** Concord | **[observed]** — three vendors running at once, worth asking why |
| JS error capture | TrackJS | **[observed]** — not Sentry or Datadog Error Tracking |
| Fraud / risk | Riskified | **[observed]** on booking flows |

---

## 9. Infra & delivery (from JD; not directly observable)

- **AWS** as the cloud — **EKS / Kubernetes** for services, **RDS** for Postgres **[JD]**
- **GitLab** for version control + CI/CD **[JD]**
- **Docker** containers **[JD]**
- **Figma** for design collaboration **[JD]**
- **AI tooling:** Cursor, Claude, internal AI agents in the dev workflow **[JD]**

---

## 10. Things the HAR reveals that the JD doesn't

These are strong signals you've gone beyond the JD — good interview fodder:

1. **tRPC** is the API contract, not REST or GraphQL. Most React-tRPC shops pair it with Node.js; the Python services likely sit behind tRPC Node proxies or expose internal HTTP.
2. **`snapcommerce` path prefix** — the codebase still carries the pre-rebrand name (SnapTravel → SnapCommerce → Super.com). Good sign that there's legacy surface area to own.
3. **TokenEx**, not Stripe Elements, for PCI tokenization. Unusual and implies a custom payment orchestration layer — likely because of the fintech products (Super+ billing, Midas cash advance, cashback payouts).
4. **Midas** is called out as a distinct service — could be internal, could be a partner like [Midas](https://midas.com/) for the cash-advance product. Worth asking.
5. **Amplitude feature flags** instead of LaunchDarkly / Statsig / Split.
6. **Three session-replay vendors simultaneously** (Hotjar, Clarity, Concord). Either a migration in flight or unintentional bloat.
7. **No browser-side Datadog RUM** despite Datadog being in the JD. Probably server-side APM only.
8. **Rokt** post-purchase offer wall shows up in the Super+ flow — revenue diversification beyond travel margin.

---

## 11. Interview-ready talking points

- "I noticed your API layer is tRPC — is that consistent across products, or are the Python services exposed separately?"
- "Your frontend loads three session-replay SDKs at once (Hotjar, Clarity, Concord). Is that a vendor migration, or are they used for different surfaces?"
- "TokenEx rather than Stripe Elements suggests you've built a custom payment orchestration layer — is that because of the fintech side (Super+ billing, Midas, cashback)?"
- "I saw the `snapcommerce` path prefix — how much of the codebase still reflects the SnapTravel era vs. the post-rebrand architecture?"
- "Amplitude is being used for both analytics and feature flags. Do you have plans to split those, or has the combined tool held up at your scale?"
- "The JD mentions Datadog, but I didn't see any browser-side RUM beacons. Is observability server-only today, or is RUM on the roadmap?"
