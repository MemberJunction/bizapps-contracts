# BizApps Contracts — Built-In Views Guide

BizApps Contracts ships **5 Layer 2 built-in `MJ: User Views`** plus the **Contract Obligations & Renewal Watch Entity-Bound Record Dashboard** (backed by 4 parameterized companion views) out of the box so legal counsel, finance, and revenue operations teams have immediate inline side-by-side redline & renewal dashboards inside Grid Row Expansion, contract consoles, lifecycle boards, term Gantt schedules, renewal notice calendars, and portfolio risk matrices with zero setup.

> **Platform Architecture & Governance:** See the MemberJunction [Built-In Views Architecture & Governance Guide (`guides/BUILT_IN_VIEWS_GUIDE.md`)](https://github.com/MemberJunction/MJ/blob/next/guides/BUILT_IN_VIEWS_GUIDE.md) for the 3-layer ownership model, security enforcement, and authoring rules.

---

## Built-In Views Catalog

Shipped declaratively in `metadata/user-views/.builtin-views.json` with 1:1 `UI`-role `View` grants in `metadata/resource-permissions/.builtin-views-permissions.json`:

| # | Entity | View Name | Modality | Interactive Features Enabled | Business Workflow | Stable View ID |
|---|---|---|---|---|---|---|
| 1 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Lifecycle & Redline Console** | `Grid` | Derived `State` & `PredictedRenewalRiskBand` badges, notice countdown alerts, sticky count/uplift summaries, inline Master-Detail with **Obligations & Renewal 360** Record Dashboard, live `Overview`, `Renewal Terms`, `Key Dates`, and `Agreement Lineage` Form Contributions, plus `Negotiated Modifications` and `Linked Orders` | Audit customer agreements, provision deviations, child amendments, executed-document posture, and linked billing orders from one expandable grid | `AE7495CB-65AA-4DC9-8541-C837EF72EB86` |
| 2 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Lifecycle Status Board** | `Kanban` | Derived `State` columns (`Draft`, `Executed`, `Active`, `Expired`, `Superseded`, `Terminated`), `ContractType` swimlanes, `EndDate` due dates, `PredictedRenewalRiskBand` priority markers, plus drill-down `GridState` | Track agreement progression across lifecycle states and monitor execution bottlenecks by contract type | `9992F5B4-C597-4D51-8438-B14CC1B5502C` |
| 3 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Term & Renewal Timeline** | `Gantt` | Quarter-zoomed `EffectiveDate` → `EndDate` bars, `ParentContractID` Change Order hierarchy, `ContractType` swimlanes, `State` color coding, today marker, and pinned left columns | Visualize multi-year agreement horizons, overlapping Change Orders, and upcoming renewal cliffs | `9FB891A4-1C95-4704-8ACE-197DFDE2C054` |
| 4 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Renewal Notice Calendar** | `Calendar` | Monthly schedule plotting `RenewalNoticeDeadline` → `EndDate`, color-coded by `PredictedRenewalRiskBand`, mini-month navigator, plus drill-down `GridState` | Give Legal and Finance a monthly notice-deadline calendar so auto-renewal windows never slip past | `1E36E1EB-05BE-444B-9F47-13CB8D185D23` |
| 5 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Portfolio Matrix by Type & State** | `Pivot` | `ContractType → PredictedRenewalRiskBand × State` heatmap (`warm-heat`, `dots`) tracking contract count, avg annual uplift %, avg term length (days), and modified contract counts | Benchmark portfolio exposure, redline concentration, and uplift terms across agreement types and states | `A1D58D91-2348-45A3-A3E2-DAAD069B88E1` |

> **Companion App-Bound View:** BizApps Contracts also continues to ship its existing `Contracts: Watchlist` grid view (`C0A7C7ED-0001-4C6D-8E9F-0A1B2C3D4E5F`, `metadata/user-views/.contracts-watchlist-view.json`) bound by the Contracts command center.

---

## Entity-Bound Record Dashboards (Inline Row Expansion)

Shipped declaratively in `metadata/dashboards/.record-dashboards.json` alongside parameterized companion views in `metadata/user-views/.record-dashboard-views.json` and 1:1 `UI`-role grants in `metadata/resource-permissions/.record-dashboards-permissions.json`. Renders side-by-side in a 12-column Card Grid directly inside Grid Row Expansion (`type: 'dashboard'`) and supports full-screen popout via **Open Full Dashboard**:

| Record Dashboard | Bound Entity | Host Master-Detail View & Wiring | Side-by-Side Panels (2×2 Card Grid) | Stable Dashboard ID |
|---|---|---|---|---|
| **Contract Obligations & Renewal Watch — Record Dashboard** | `MJ_BizApps_Contracts: Contracts` | Tab 1 of `Contracts — Lifecycle & Redline Console` (direct PK `@ID`) | **Negotiated Provision Deviations** (`Chart` Horizontal Bar, `26714282-3AE9-43AE-AABF-6FFC0A0AC4BD`), **Amendments & Renewal Matrix** (`Pivot` Heatmap, `extraFilter: ID = @ID OR ParentContractID = @ID`, `D8B230BD-6633-4440-98A2-3B927FFEB510`), **Redline Clause Register** (`Grid`, `9388170B-439D-4F90-A2FB-242B95B4FA85`), **Linked Commercial Orders** (`Grid`, `C39461A4-559C-477B-BD29-53305B52EFB1`) | `3423295C-F08F-4742-A524-B3DF56F69B40` |

---

## Stable Deep Links

Bookmark or embed any built-in view directly in dashboards, renewal playbooks, or notifications using its deterministic View ID:

- **Lifecycle & Redline Console:** `/app/data-explorer/Data?entity=MJ_BizApps_Contracts%3A%20Contracts&viewId=AE7495CB-65AA-4DC9-8541-C837EF72EB86`
- **Lifecycle Status Board:** `/app/data-explorer/Data?entity=MJ_BizApps_Contracts%3A%20Contracts&viewId=9992F5B4-C597-4D51-8438-B14CC1B5502C`
- **Term & Renewal Timeline:** `/app/data-explorer/Data?entity=MJ_BizApps_Contracts%3A%20Contracts&viewId=9FB891A4-1C95-4704-8ACE-197DFDE2C054`
- **Renewal Notice Calendar:** `/app/data-explorer/Data?entity=MJ_BizApps_Contracts%3A%20Contracts&viewId=1E36E1EB-05BE-444B-9F47-13CB8D185D23`
- **Portfolio Matrix by Type & State:** `/app/data-explorer/Data?entity=MJ_BizApps_Contracts%3A%20Contracts&viewId=A1D58D91-2348-45A3-A3E2-DAAD069B88E1`

---

## Security & Administrator Governance

All built-in views are owned by the platform `System` user (`not.set@nowhere.com`), shipped with `IsShared = true`, `IsDefault = false`, `ApprovalStatus = "Approved"`, and granted read-only `View` permission to the `UI` role. Every view enforces full **Entity Permissions**, **Row-Level Security (RLS)**, and **Field-Level Security (FLS)** for the active viewer.

Administrators (`User.Type = 'Owner'`) can manage built-in views directly in MJ Explorer:

1. **Turn Off Globally:** Open **Data Explorer → Configure View → Properties** and set **`IsShared = false`** to hide a built-in view for all non-owner users without deleting its record.
2. **Restrict to Specific Roles:** Open **Configure View → Sharing** (`MJ: Resource Permissions`), remove the `UI` role grant, and grant `View` only to designated Legal, Finance, or Operations roles.
3. **Customize via `Save As` (Recommended):** Open any built-in view and click **Save As** to create a team-owned copy with custom filters, columns, or Master-Detail tabs that stays untouched across future BizApps Contracts upgrades, then optionally unshare (`IsShared = false`) the original view.
