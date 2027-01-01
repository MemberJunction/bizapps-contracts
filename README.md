# BizApps Contracts — Enterprise Agreements, Provision Redlines & Renewal Intelligence

[![MemberJunction](https://img.shields.io/badge/Built%20on-MemberJunction%206.3-1f6feb?style=flat-square)](https://memberjunction.org)
[![Quote-to-Cash](https://img.shields.io/badge/Suite-BizApps%20Revenue%20Stack-0f8a5f?style=flat-square)](docs/SHOWCASE_GUIDE.md)
[![AI Ready](https://img.shields.io/badge/AI-Chief%20of%20Staff%20Enabled-6f42c1?style=flat-square)](#ai-native-contracts-intelligence)

**BizApps Contracts** is the system of record for commercial agreements built natively on **MemberJunction**. It captures what your organization agreed to, which immutable standard agreement version each contract incorporates, every provision negotiated away from standard terms, parent/child Change Order hierarchies, upcoming auto-renewal and cancellation notice windows, executed-document compliance, and live links to **BizApps Orders** subscriptions — all paired with a row-level-secure **Chief of Staff AI Contracts Copilot**.

> **Explore the complete interactive walkthrough:** Read the public **[More Cheese (ICF) Showcase Guide (`docs/SHOWCASE_GUIDE.md`)](docs/SHOWCASE_GUIDE.md)** for full legal/finance journeys, redline inventories, AI copilot prompts, and live verification matrices. For Unified Inbox notification types and auto-completion hooks, see **[`docs/NOTIFICATIONS.md`](docs/NOTIFICATIONS.md)**.

![BizApps Contracts Dashboard — International Cheese Federation Portfolio](docs/images/readme/01-contracts-dashboard.png)

---

## Why BizApps Contracts?

| Traditional CLM / Spreadsheet Gap | How BizApps Contracts Solves It |
| --- | --- |
| PDFs sit in folders with no structured record of which clauses were redlined | **Versioned Templates & Negotiated Modifications:** Published `ContractTemplate` versions lock their numbered clauses (`ContractTemplateProvision`) against silent retroactive edits. Every customer deviation is recorded as a structured `ContractTemplateModification` tied directly to the exact provision it alters. |
| Auto-renewal notice deadlines slip past Finance and Legal unnoticed | **Derived Renewal & Notice Intelligence:** `vwContracts` computes live `State`, `DaysUntilNoticeDeadline`, `DaysUntilEnd`, and `IsAwaitingDocument` directly in the view, paired with renewal risk bands (`Low` / `Medium` / `High` / `Critical`) and automatic subscription sync into `bizapps-orders`. |
| Self-serve payment links clog the "missing signed PDF" worklist | **Policy-Driven Document Rules:** `ContractType.RequiresExecutedDocument`, `TemplateRequired`, `MustBeRoot`, and `MustBeChild` enforce hierarchy and paper expectations declaratively — `Payment Link` agreements stay cleanly off the `Awaiting Documents` worklist while `Change Order` agreements require a valid `ParentContractID`. |
| Legal and Finance lose traceability between deals, contracts, and billing | **Native Quote-to-Cash Seam:** Contracts link upstream to `bizapps-sales` Deals and downstream via `ContractOrder` to `bizapps-orders` Orders and Subscriptions, propagating renewal terms and uplift ceilings automatically. |

---

## Visual Feature Tour (International Cheese Federation Showcase)

All screenshots below are captured at HiDPI (`1440×900 @2x`) against a live seeded **International Cheese Federation (ICF)** agreement portfolio logged in as *Claire Dubois* (`claire.dubois@morecheese.org`).

### 1. Contracts Executive Dashboard
Monitor active portfolio health, upcoming notice deadlines, awaiting-paper backlog, negotiated modifications, and renewal risk exposure at a glance.

![Contracts Dashboard — Portfolio KPIs & Renewal Risk](docs/images/readme/01-contracts-dashboard.png)

### 2. All Contracts Register
Browse and filter every Order Form, parent/child Change Order (`ICF-CO-2026-001A` amending `ICF-MSA-2026-001`), Statement of Work, and self-serve Payment Link across ICF member creameries and sponsors.

![All Contracts Register](docs/images/readme/02-all-contracts-register.png)

### 3. Renewals & Expiry Horizon
Track upcoming auto-renewal windows, cancellation notice cutoffs, annual CPI uplift caps, and `Low` / `High` / `Critical` renewal risk bands before deadlines lock in.

![Renewals & Expiry — Notice Deadlines & Risk Bands](docs/images/readme/03-renewals-and-expiry.png)

### 4. Awaiting Documents Compliance Worklist
Derived automatically from `RequiresExecutedDocument = 1` without a registered signed document — keeping self-serve `Payment Link` agreements (`ICF-PL-2026-006`) cleanly out of the legal follow-up queue.

![Awaiting Documents Worklist](docs/images/readme/04-awaiting-documents.png)

### 5. Deep Contract Detail Form & Negotiated Provision Alerts
Open any agreement (such as `ICF-MSA-2026-002`, *Novacek Starter Cultures GmbH*) to inspect derived renewal countdowns (`52 days`), notice cutoffs (`7d — Dec 6, 2026`), `Agreement modified` banners, `Modifications (2)` redlines (`Net 45` & `2× Liability Cap`), `Contract Orders (1)` links, and agreement lineage in one view.

![Contract Detail Form — Novacek Renewal Terms & Negotiated Provisions](docs/images/readme/05-negotiated-modifications.png)

### 6. Immutable Standard Agreement Templates & Provisions
Manage published agreement versions (`ICF Master Exhibitor & Sponsorship Agreement v2026.1` and `ICF Sensory Accreditation & Lab Services SOW v2026.1`) with server-enforced clause immutability once published.

![Standard Agreement Templates & Provisions](docs/images/readme/06-agreement-templates-provisions.png)

### 7. AI-Native Contracts Intelligence (Chief of Staff Copilot) {#ai-native-contracts-intelligence}
Ask **Chief of Staff** for an instant executive legal and renewal risk briefing — powered by the `Contracts & Renewals` skill executing strictly via `RunView`-backed `Get Records` / `Get Record` actions with clickable record citations and zero unintended mutations.

![Chief of Staff AI Contracts Copilot](docs/images/readme/07-chief-of-staff-contracts-copilot.png)

---

## Architecture

```mermaid
flowchart LR
    UI["MJExplorer Angular UI (@mj-biz-apps/contracts-ng)"]
    GQL["MJAPI GraphQL + RLS Enforcement"]
    SV["Contracts Core Server (@mj-biz-apps/contracts-core-entities-server)"]
    SAL["BizApps Sales Close-Won Deals"]
    ORD["BizApps Orders Orders & Subscriptions"]
    COM["BizApps Common Organizations & People"]
    COS["Chief of Staff AI Skill (Contracts & Renewals)"]

    UI --> GQL
    COS --> GQL
    GQL --> SV
    SAL -->|"Close-Won Agreement Creation"| SV
    SV -->|"ContractOrder & Renewal Sync"| ORD
    SV -->|"Shared Party Graph"| COM
```

### Package Layout

| Package | Role |
| --- | --- |
| `@mj-biz-apps/contracts-entities` | Generated entity classes, Zod schemas, derived state helpers, and `ContractsEngineBase` |
| `@mj-biz-apps/contracts-core-entities-server` | Server-side validation (`ContractEntityServer`, published-template immutability, `MustBeChild`/`MustBeRoot` hierarchy rules, Orders subscription sync) |
| `@mj-biz-apps/contracts-actions` | MemberJunction workflow/AI Actions for contract lifecycle automation |
| `@mj-biz-apps/contracts-server` | Server bootstrap registering custom server entity subclasses and actions |
| `@mj-biz-apps/contracts-ng` | Explorer UI (`ContractsSectionResource`, `ContractsTemplatesSectionResource`, `ContractsConfigurationSectionResource`, Custom Contract Form & Panels) |
| `@mj-biz-apps/contracts-integration-tests` | Bundle registration and domain invariant test suites |

---

## Quickstart & Verification

### 1. Build & Unit Tests
```bash
pnpm install
pnpm run build
pnpm run test:unit
```

### 2. Seed the Public More Cheese (ICF) Showcase World
Idempotently seeds 2 published ICF agreement templates (`v2026.1`), 8 numbered provisions, 7 ICF contracts (Order Forms, child Change Order, SOW, and Payment Link), 4 negotiated provision modifications, and 6 `ContractOrder` links:
```bash
pnpm run seed:showcase
```

### 3. Run the Live GraphQL, Auth & AI Integration Suite
Verifies live template/contract/modification/order-link invariants (`L1`–`L2`), multi-persona JWT GraphQL auth (`R1`), real wire CRUD (`R2`), and live-LLM Chief of Staff grounding with zero mutations (`AI1`):
```bash
pnpm run test:integration:live
```

### 4. Refresh Marketing Screenshots
Re-captures all 7 HiDPI (`1440×900 @2x`) screenshots with automatic 0-console-error assertions and `< 500 KB` PNG optimization:
```bash
pnpm run screenshots:refresh
```
See [`docs/README_SCREENSHOTS_PLAYBOOK.md`](docs/README_SCREENSHOTS_PLAYBOOK.md) and [`.claude/skills/refresh-readme-screenshots/SKILL.md`](.claude/skills/refresh-readme-screenshots/SKILL.md) for the full capture workflow.

---

## Documentation Index

- **[Built-In Views Guide](docs/BUILT_IN_VIEWS.md)** — Flagship Layer 2 contract console, lifecycle Kanban, term Gantt, renewal notice calendar, and portfolio matrix views with stable deep links and governance controls.
- **[Public More Cheese (ICF) Showcase Guide](docs/SHOWCASE_GUIDE.md)** — Complete functional walkthrough, redline register, AI copilot prompts, and live test matrix.
- **[README Screenshots Playbook](docs/README_SCREENSHOTS_PLAYBOOK.md)** — Shot manifest, Playwright capture parameters, and visual QA standards.
- **[Agent Development Guide](CLAUDE.md)** — Engineering conventions, migration rules, and skill index.
