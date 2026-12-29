---
name: refresh-readme-screenshots
description: Deterministically re-seed the public More Cheese (International Cheese Federation / ICF) Contracts showcase dataset, verify live GraphQL and AI Chief of Staff integration tests, and refresh all 7 HiDPI marketing screenshots for README.md and docs/SHOWCASE_GUIDE.md with 0 console errors.
---

# Refresh BizApps Contracts README Screenshots

Use this skill whenever the BizApps Contracts UI, Dashboard, Renewals & Expiry, Awaiting Documents, Modifications, Templates, or Chief of Staff `Contracts & Renewals` skill changes and marketing screenshots in `docs/images/readme/` need to be refreshed.

## Prerequisites

- Local SQL Server with `bizapps-common`, `bizapps-accounting`, `bizapps-orders`, and `bizapps-contracts` migrations + metadata applied.
- Running `MJAPI` (default `http://localhost:4136`) and `MJExplorer` (default `http://localhost:4208`) configured with public presenter auto-login `MJ_DEV_AUTH_DEFAULT_EMAIL=claire.dubois@morecheese.org` (*Claire Dubois*, Managing Director, International Cheese Federation).
- `playwright-cli` available on `PATH` or under `~/.nvm/versions/node/*/bin/playwright-cli`.

## Step-by-Step Procedure

1. **Seed the idempotent More Cheese (ICF) Contracts world** (safe to run repeatedly):
   ```bash
   pnpm run seed:showcase
   ```
   Verifies 2 published standard agreement templates (`ICF Master Exhibitor & Sponsorship Agreement v2026.1` and `ICF Sensory Accreditation & Lab Services SOW v2026.1`), 8 numbered provisions, 7 ICF contracts across Order Forms, parent/child Change Order, SOW, and Payment Link, 4 negotiated provision modifications, and live `ContractOrder` links.

2. **Run the live GraphQL + AI integration suite** before capturing:
   ```bash
   pnpm run test:integration:live
   ```
   Confirm **5/5 PASS** (`L1`, `L2`, `R1`, `R2`, `AI1`).

3. **Capture all 7 HiDPI (`1440×900 @2x`) screenshots**:
   ```bash
   pnpm run screenshots:refresh
   ```
   Optional flags:
   - `--url http://localhost:4208` — override Explorer base URL
   - `--only 1,3,6` — re-capture specific shot numbers
   - `--skip-chat` — skip the live-LLM Chief of Staff capture (`07`)

4. **Visual Quality Assurance (mandatory)**:
   Open and inspect **every PNG** in `docs/images/readme/` (`01` through `07`) and confirm:
   - Presenter avatar & workspace belong strictly to `@morecheese.org` personas (Claire Dubois / International Cheese Federation).
   - Zero `"undefined"`, raw UUIDs, clipped headers, empty tables/cards, or console errors.
   - Every optimized PNG is `< 500 KB`.

5. **Public Cleanliness Verification**:
   Verify every persona email in `README.md`, `docs/`, `scripts/`, `.claude/`, `.agents/`, and `test-harnesses/` uses `@morecheese.org` or `.example` domains only with zero private/internal references.

See [`docs/README_SCREENSHOTS_PLAYBOOK.md`](../../../docs/README_SCREENSHOTS_PLAYBOOK.md) for the full 7-shot manifest and troubleshooting notes.
