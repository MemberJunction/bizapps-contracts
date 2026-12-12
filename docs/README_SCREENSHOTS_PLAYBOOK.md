# BizApps Contracts — README & Showcase Screenshot Playbook

This playbook documents the repeatable pipeline used to seed the public **More Cheese (International Cheese Federation / ICF)** showcase dataset and capture all **7 HiDPI (`1440×900 @2x`) marketing screenshots** for [`README.md`](../README.md) and [`docs/SHOWCASE_GUIDE.md`](./SHOWCASE_GUIDE.md).

## Shot Manifest

| # | Filename | Route / Surface | What It Demonstrates |
| --- | --- | --- | --- |
| 01 | `docs/images/readme/01-contracts-dashboard.png` | `/app/contracts` (`Dashboard`) | Portfolio KPI tiles, renewal horizon, awaiting-document count, negotiated deviations, and risk breakdown |
| 02 | `docs/images/readme/02-all-contracts-register.png` | `/app/contracts` → `All Contracts` | Complete ICF register across Order Forms, parent/child Change Order (`ICF-CO-2026-001A`), SOW, and self-serve Payment Link |
| 03 | `docs/images/readme/03-renewals-and-expiry.png` | `/app/contracts` → `Renewals & Expiry` | Upcoming Q1 2027 notice deadlines, auto-renew uplift ceilings, and `Low`/`High`/`Critical` renewal risk bands |
| 04 | `docs/images/readme/04-awaiting-documents.png` | `/app/contracts` → `Awaiting Documents` | Derived `IsAwaitingDocument` worklist automatically excluding `Payment Link` (`RequiresExecutedDocument = 0`) |
| 05 | `docs/images/readme/05-negotiated-modifications.png` | Open `ICF-MSA-2026-002` (*Novacek*) | Unified Contract Detail Form showing `Agreement modified` alerts, `52 days` term & `7d` notice countdown, `Modifications (2)`, and `Contract Orders (1)` |
| 06 | `docs/images/readme/06-agreement-templates-provisions.png` | `/app/contracts/Templates` | Immutable published standard agreement versions (`v2026.1`) and their numbered legal provisions |
| 07 | `docs/images/readme/07-chief-of-staff-contracts-copilot.png` | `/app/chat` (`Chief of Staff`) | Grounded live-LLM executive Contracts, Renewals & Legal Risk briefing via `Contracts & Renewals` skill |

## Quick Commands

```bash
# 1. Seed (or idempotently re-seed) the ICF showcase world
pnpm run seed:showcase

# 2. Verify live GraphQL, multi-persona auth, CRUD, and AI grounding
pnpm run test:integration:live

# 3. Capture all 7 HiDPI PNGs with 0 console errors (< 500 KB each)
pnpm run screenshots:refresh

# Re-capture specific shots after a UI tweak
pnpm run screenshots:refresh -- --only 1,3,5
```

## Quality Gates

- **Viewport & DPR:** `1440×900`, `deviceScaleFactor: 2` (`scale: 'device'`), compressed to `< 500 KB` per PNG.
- **Console Hygiene:** Every shot asserts **0 browser console errors** via `playwright-cli console error`.
- **Public-Safe Data Only:** Logged in as *Claire Dubois* (`claire.dubois@morecheese.org`), Managing Director of the International Cheese Federation.
- **Immutable Clause Integrity:** Published `ContractTemplate` versions cannot have clauses silently inserted after publication — the seed creates templates in `Draft`, registers all numbered provisions, and then publishes cleanly.
