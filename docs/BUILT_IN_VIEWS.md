# BizApps Contracts — Built-In Views Guide

BizApps Contracts ships **5 Layer 2 built-in `MJ: User Views`** out of the box so legal counsel, finance, and revenue operations teams have immediate contract consoles, lifecycle boards, term Gantt schedules, renewal notice calendars, and portfolio risk matrices with zero setup.

> **Platform Architecture & Governance:** See the MemberJunction [Built-In Views Architecture & Governance Guide (`guides/BUILT_IN_VIEWS_GUIDE.md`)](https://github.com/MemberJunction/MJ/blob/next/guides/BUILT_IN_VIEWS_GUIDE.md) for the 3-layer ownership model, security enforcement, and authoring rules.

---

## Built-In Views Catalog

Shipped declaratively in `metadata/user-views/.builtin-views.json` with 1:1 `UI`-role `View` grants in `metadata/resource-permissions/.builtin-views-permissions.json`:

| # | Entity | View Name | Modality | Interactive Features Enabled | Business Workflow | Stable View ID |
|---|---|---|---|---|---|---|
| 1 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Lifecycle & Redline Console** | `Grid` | Derived `State` & `PredictedRenewalRiskBand` badges, notice countdown alerts, sticky count/uplift summaries, inline Master-Detail with live `Overview`, `Renewal Terms`, `Key Dates`, and `Agreement Lineage` Form Contributions plus `Negotiated Modifications` and `Linked Orders` | Audit customer agreements, redlines, executed-document posture, and linked billing orders from one expandable grid | `AE7495CB-65AA-4DC9-8541-C837EF72EB86` |
| 2 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Lifecycle Status Board** | `Kanban` | Derived `State` columns (`Draft`, `Executed`, `Active`, `Expired`, `Superseded`, `Terminated`), `ContractType` swimlanes, `EndDate` due dates, `PredictedRenewalRiskBand` priority markers, plus drill-down `GridState` | Track agreement progression across lifecycle states and monitor execution bottlenecks by contract type | `9992F5B4-C597-4D51-8438-B14CC1B5502C` |
| 3 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Term & Renewal Timeline** | `Gantt` | Quarter-zoomed `EffectiveDate` → `EndDate` bars, `ParentContractID` Change Order hierarchy, `ContractType` swimlanes, `State` color coding, today marker, and pinned left columns | Visualize multi-year agreement horizons, overlapping Change Orders, and upcoming renewal cliffs | `9FB891A4-1C95-4704-8ACE-197DFDE2C054` |
| 4 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Renewal Notice Calendar** | `Calendar` | Monthly schedule plotting `RenewalNoticeDeadline` → `EndDate`, color-coded by `PredictedRenewalRiskBand`, mini-month navigator, plus drill-down `GridState` | Give Legal and Finance a monthly notice-deadline calendar so auto-renewal windows never slip past | `1E36E1EB-05BE-444B-9F47-13CB8D185D23` |
| 5 | `MJ_BizApps_Contracts: Contracts` | **Contracts — Portfolio Matrix by Type & State** | `Pivot` | `ContractType → PredictedRenewalRiskBand × State` heatmap (`warm-heat`, `dots`) tracking contract count, avg annual uplift %, avg term length (days), and modified contract counts | Benchmark portfolio exposure, redline concentration, and uplift terms across agreement types and states | `A1D58D91-2348-45A3-A3E2-DAAD069B88E1` |

> **Companion App-Bound View:** BizApps Contracts also continues to ship its existing `Contracts: Watchlist` grid view (`C0A7C7ED-0001-4C6D-8E9F-0A1B2C3D4E5F`, `metadata/user-views/.contracts-watchlist-view.json`) bound by the Contracts command center.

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
