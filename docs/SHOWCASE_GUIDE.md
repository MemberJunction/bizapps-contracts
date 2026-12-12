# BizApps Contracts — More Cheese (ICF) Public Showcase Guide

This guide walks legal counsel, finance leaders, and developers through **BizApps Contracts** using the public **International Cheese Federation (ICF)** showcase dataset — demonstrating immutable standard agreement versioning, structured provision redlines, parent/child Change Orders, derived renewal and awaiting-document worklists, automatic **BizApps Orders** subscription sync, and row-level-secure **Chief of Staff** AI briefings.

---

## 1. Showcase Portfolio & Published Templates

All showcase data uses 100% public `@morecheese.org` personas and organizations seeded idempotently via `pnpm run seed:showcase`.

### Published Standard Agreement Templates (`Status = Published`)

1. **`ICF Master Exhibitor & Sponsorship Agreement (v2026.1)`** (*Master Agreement*) — 5 immutable numbered provisions:
   - `1.1` Pavilion & Exhibition Space Allocation
   - `2.1` Payment Terms & Net Settlement (*Standard Net 30*)
   - `3.2` Auto-Renewal & Cancellation Notice (*12-month auto-renew, up to 5% CPI uplift*)
   - `4.1` Appellation Trademark & Signage Rights
   - `5.3` Limitation of Liability & Force Majeure (*1× trailing 12-month fees*)
2. **`ICF Sensory Accreditation & Lab Services SOW (v2026.1)`** (*Statement of Work*) — 3 immutable numbered provisions:
   - `1.1` Calibration Kit Delivery & Cold-Chain SLA
   - `2.1` Blind Tasting Confidentiality
   - `3.1` Accreditation Term & Re-Certification

> **Immutability Rule:** Once a `ContractTemplate` transitions from `Draft` to `Published`, server-side validation blocks adding or altering clauses — preventing silent retroactive drift across signed agreements.

---

## 2. ICF Contracts Register & Hierarchy

| Contract # | Type | Customer Organization | Hierarchy | End Date | Auto-Renew / Notice | Risk Band | Order Link |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ICF-MSA-2026-001` | Order Form | Alpine Heritage Cheese Co-op | Root | `2027-01-15` | Yes / 30d (4% cap) | **Low** (`0.12`) | `ORD-000001` |
| `ICF-CO-2026-001A` | Change Order | Alpine Heritage Cheese Co-op | Child of `001` | `2027-01-15` | No / 15d | **Low** (`0.08`) | — |
| `ICF-MSA-2026-002` | Order Form | Novacek Starter Cultures GmbH | Root | `2027-01-20` | Yes / 45d (5% cap) | **High** (`0.68`) | `ORD-000006` |
| `ICF-MSA-2026-003` | Order Form | Hokkaido Artisan Dairy Guild | Root | `2027-10-09` | Yes / 60d (3.5% cap) | **Medium** (`0.34`) | `ORD-000004` |
| `ICF-MSA-2026-004` | Order Form | Verhoeven & Daughters Creamery | Root | `2027-10-14` | Yes / 30d (3% cap) | **Low** (`0.14`) | `ORD-000002` |
| `ICF-SOW-2026-005` | Statement of Work | Vermont Cave Affineurs Collective | Root | `2027-01-10` | No / 30d | **Critical** (`0.82`) | `ORD-000005` |
| `ICF-PL-2026-006` | Payment Link | Womack Farmstead Dairy | Root | `2027-10-31` | Yes / 15d (3% cap) | **Low** (`0.09`) | `ORD-000003` |

### Negotiated Provision Modifications (`ContractTemplateModification`)

| Contract # | Customer | Provision Altered | Negotiated Deviation |
| --- | --- | --- | --- |
| `ICF-CO-2026-001A` | Alpine Heritage Cheese Co-op | `4.1` Appellation Trademark & Signage | Exclusive Opening Night Raw-Milk Keynote Tasting Salon co-branding across Main Hall A |
| `ICF-MSA-2026-002` | Novacek Starter Cultures GmbH | `2.1` Payment Terms & Net Settlement | Extended from Net 30 to **Net 45** for EMEA treasury cycles |
| `ICF-MSA-2026-002` | Novacek Starter Cultures GmbH | `5.3` Limitation of Liability | Mutual liability cap increased from `1×` to **`2×`** trailing 12-month fees |
| `ICF-MSA-2026-004` | Verhoeven & Daughters Creamery | `3.2` Auto-Renewal & Cancellation Notice | Annual renewal uplift capped at **`3.0%`** (down from `5.0%` standard ceiling) |

---

## 3. Guided Functional Walkthrough

### Journey A — Executive Dashboard & Full Register
Open **`/app/contracts`** (*Dashboard*) to inspect active agreements, upcoming renewal counts, awaiting-document compliance backlog, and non-standard clause deviations.

![Contracts Dashboard](./images/readme/01-contracts-dashboard.png)

Switch to **`All Contracts`** to browse the full 7-agreement register, including parent/child links and linked `bizapps-orders` order numbers.

![All Contracts Register](./images/readme/02-all-contracts-register.png)

### Journey B — Renewals Horizon & Risk Triage
Open **`Renewals & Expiry`** to focus on Q1 2027 notice deadlines — highlighting `ICF-MSA-2026-002` (*Novacek*, **High** risk, 45-day notice cutoff) and `ICF-SOW-2026-005` (*Vermont Cave Affineurs*, **Critical** risk, expiring `2027-01-10`).

![Renewals & Expiry](./images/readme/03-renewals-and-expiry.png)

### Journey C — Awaiting Documents vs. Self-Serve Payment Links
Open **`Awaiting Documents`** to see agreements where `RequiresExecutedDocument = 1` and no executed file has yet been registered. Notice that `ICF-PL-2026-006` (*Womack Farmstead Dairy — Payment Link*) is **automatically excluded** because `Payment Link` sets `RequiresExecutedDocument = 0`.

![Awaiting Documents Worklist](./images/readme/04-awaiting-documents.png)

### Journey D — Contract Detail Form, Redlines & Immutable Templates
Double-click **`ICF-MSA-2026-002`** (*Novacek Starter Cultures GmbH*) to open the unified Contract Detail Form showing `Agreement modified` alerts, `52 days` term countdown, `7d` renewal notice cutoff (`Dec 6, 2026`), `Modifications (2)` (`Net 45` & `2×` liability cap), and `Contract Orders (1)`.

![Contract Detail Form — Novacek Starter Cultures](./images/readme/05-negotiated-modifications.png)

Navigate to **`Templates`** (`/app/contracts/Templates`) to inspect published standard agreement versions and their locked numbered provisions.

![Agreement Templates & Provisions](./images/readme/06-agreement-templates-provisions.png)

### Journey E — Executive AI Briefings via Chief of Staff
Open **`/app/chat`** and ask Chief of Staff:

> *"Give me an executive Contracts, Renewals, and Legal Risk briefing for the International Cheese Federation (ICF) right now without asking follow-up questions. Highlight our upcoming Q1 2027 renewals and High/Critical risk contracts, which agreements are awaiting executed documents, and summarize our negotiated provision modifications."*

Chief of Staff activates the **`Contracts & Renewals`** skill, reads live records strictly via `RunView` (`Get Records` / `Get Record`) as *Claire Dubois*, and delivers a cited executive briefing with zero mutations.

![Chief of Staff AI Contracts Copilot](./images/readme/07-chief-of-staff-contracts-copilot.png)

#### Additional Executive Prompts to Try
- *"Which ICF contracts have negotiated liability or payment-term modifications away from our standard v2026.1 Master Agreement?"*
- *"List every Change Order in our contract hierarchy, its parent contract, and the exact provision it amends."*
- *"Which active agreements link to confirmed ICF Orders and have auto-renew enabled with an annual uplift ceiling?"*

---

## 4. Security, Isolation & Data Integrity Model

- **Company-Scoped `RunView` Reads:** Both Explorer views and the Chief of Staff `Contracts & Renewals` skill execute exclusively via MemberJunction `RunView`, honoring entity permissions and company-scoped row-level security (zero raw SQL actions).
- **Hierarchy & Type Invariants:** `ContractEntityServer` enforces `ContractType.MustBeChild` (requiring `ParentContractID` on Change Orders), `MustBeRoot` (preventing SOW nesting), `TemplateRequired`, and published-template immutability.
- **Automatic Subscription Propagation:** Saving a `ContractOrder` link automatically synchronizes contract renewal terms onto the linked `bizapps-orders` Subscription records.

---

## 5. Live Integration Verification Matrix

Run `pnpm run test:integration:live` against a live seeded `MJAPI` instance:

| Test ID | Scope | What It Proves |
| --- | --- | --- |
| `L1` | Seeded Portfolio Integrity | 7 ICF contracts, 2 published templates, 8 numbered provisions, 4 negotiated modifications, and 6 `ContractOrder` links exist under `International Cheese Federation HQ` |
| `L2` | Domain Invariants | Parent/child Change Order (`ICF-CO-2026-001A` -> `ICF-MSA-2026-001`), derived `IsAwaitingDocument` flags, `Payment Link` exclusion, and `High`/`Critical` renewal risk bands |
| `R1` | Multi-Persona GraphQL Auth | JWT auth verified for `Claire Dubois` and `Bianca Fonseca`; unauthenticated requests rejected (`HTTP 401`) |
| `R2` | Live GraphQL Wire CRUD | Creates a live SOW Contract via `CreatemjBizAppsContractsContract`, reads it back via `RunDynamicView`, and deletes it cleanly via `DeletemjBizAppsContractsContract` |
| `AI1` | Live-LLM Chief of Staff | Runs `RunAIAgent` against Chief of Staff (`Contracts & Renewals` skill), verifies grounded ICF contract facts (`Novacek`, `Hokkaido`, `Vermont`, `Net 45`/modifications), and asserts **0 mutations** |

---

## 6. Reproducing Locally

```bash
# 1. Seed the ICF showcase world (100% idempotent)
pnpm run seed:showcase

# 2. Execute live GraphQL + AI integration tests
pnpm run test:integration:live

# 3. Refresh all 7 HiDPI screenshots (1440x900 @2x, 0 console errors)
pnpm run screenshots:refresh
```
