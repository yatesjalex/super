# super

Research and improvement proposals for Super.com — reverse-engineered from public HAR captures and the Full-Stack Engineer job description.

## What this is

This repo documents two things:

1. **Architecture reverse-engineering** — a detailed map of Super.com's frontend and backend stack derived from HAR traffic captures, including the tRPC API surface, third-party integrations, auth model, and infra.
2. **Product improvement investigations** — deep-dives into specific user-facing problems, each grounded in observed API behaviour and backed by a concrete implementation plan.

The goal is to demonstrate familiarity with the actual production system — not the marketing site — before an engineering interview.

## What you need to understand this repo

- **HAR files** (not checked in): three browser network captures — general browsing, Super+ signup flow, and a My Activity session. The architecture doc and investigations are derived from these.
- **Basic tRPC knowledge**: Super's API layer is tRPC over HTTP, not REST or GraphQL. The investigations reference procedure names directly (e.g. `deals.getActivityOfferPlacements`).
- **React + MUI familiarity**: the proposed implementation plans target Super's React SPA with Material-UI, so component names and patterns reflect that stack.

## Docs

| Document | What it covers |
|---|---|
| [docs/super-architecture.md](docs/super-architecture.md) | Full stack map: CDN/edge, frontend, tRPC API surface, data plane, third-party integrations, auth, Super+ signup flow, observability, and interview talking points |
| [docs/investigations/my-activity-page-progress-improvement-plan.md](docs/investigations/my-activity-page-progress-improvement-plan.md) | Problem statement, HAR findings, proposed four-status UX model, card anatomy, freshness strategy, and phased implementation plan for the My Activity rewards page |
