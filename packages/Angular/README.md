# `@mj-biz-apps/contracts-ng`

Angular client bootstrap package for BizApps Contracts (`mj-app.json` `packages.client[].startupExport`: `LoadMjBizappsContractsClient`).

## What Lives Here

- **`src/lib/generated/`** — CodeGen entity forms (`@RegisterClass(BaseFormComponent, ...)`), retained intact and never replaced.
- **`src/lib/form-panels/`** — `@RegisterClassEx(BaseFormPanel, ...)` contributions layered onto generated entity forms (Hero, Overview, Agreement, Parties, Dates, Renewal terms, Notes, Provenance, Lifecycle, Modifications, Re-papering, Executed agreement, Assembled document MJ Doc preview via `MJCContractDocumentPreviewPanel` + `ContractDocumentPreviewComponent`, Lineage, plus Organization/Person Agreements panels and Contract Type Defaults panel).
- **`src/lib/sections/` & `src/lib/pages/`** — `BaseResourceComponent` Explorer sections (`Contracts`, `Templates`, `Configuration`) and dashboard/grid pages using `<mj-page-layout>` chrome, `ChangeDetectionStrategy.OnPush`, `UserInfoEngine.Instance` preference persistence, `NotifyLoadComplete()`, and `@memberjunction/ui-primitives-core/angular` primitives (`<mj-surface>`, `<mj-card>`, `<mj-stat-tile>`, `<mj-badge>`, `<mj-row>`).
- **`src/lib/widgets/`** — Compiled Angular dashboard widgets registered under `BaseDashboardPart` (`ContractsRenewalPipelineWidget` via `ContractsRenewalPipelineWidgetComponent`, and `ContractsPendingSignaturesWidget` via `ContractsPendingSignaturesWidgetComponent`), implementing `WidgetHostProps` and `WidgetDiscoveryMetadata`.
- **`src/lib/data/dashboard-primitives.ts`** — Pure, Angular-free view-model builders (`BuildContractObligationRows`, `ResolveRenewalStatusBadge`, `ResolveObligationBadge`, `BuildRenewalSummaryTiles`, `StripMarkdownToPlainTextSingleLine`) driving the dashboard KPI strip, Renewal & Obligation Watch rows, and Renewals summary metric tiles.
- **`src/public-api.ts`** — Anti-tree-shake anchors inside `LoadMjBizappsContractsClient()` ensuring every generated form (all 7 Contracts entities), section, contributed panel, and dashboard widget remains registered in `MJGlobal.Instance.ClassFactory`.

## Pluggable Dashboard Widgets (`BaseDashboardPart` / MJ P13)

- **Renewal Pipeline Widget (`ContractsRenewalPipelineWidgetComponent`):** Registered via `@RegisterClass(BaseDashboardPart, 'ContractsRenewalPipelineWidget')` and anchored in `LoadMjBizappsContractsClient()`, exposing `WidgetDiscoveryMetadata` (`icon: 'fa-solid fa-file-contract'`, `kind: 'compiled-angular'`, `supportedSurfaces: ['home', 'dashboard', 'desktop-widget']`, `sourceApp: 'Contracts'`, `defaultSpan: { colSpan: 6, rowSpan: 2 }`) alongside configurable `maxItems` and `horizonDays` placement settings (`settingsSchema`).
- **Pending Signatures Widget (`ContractsPendingSignaturesWidgetComponent`):** Registered via `@RegisterClass(BaseDashboardPart, 'ContractsPendingSignaturesWidget')` and anchored in `LoadMjBizappsContractsClient()`, exposing `WidgetDiscoveryMetadata` (`icon: 'fa-solid fa-file-signature'`, `kind: 'compiled-angular'`, `supportedSurfaces: ['home', 'dashboard', 'mobile', 'tray']`, `sourceApp: 'Contracts'`, `defaultSpan: { colSpan: 4, rowSpan: 2 }`) with configurable `maxItems` and `overdueDays` placement settings (`settingsSchema`). Adapts compactly on `mobile` and `tray` surfaces using `<mj-stat-tile>` awaiting/overdue counters and interactive `<mj-row>` signer items with `<mj-badge>` urgency pills, backed by a single batched `RunViews` request combining `ResultType: 'simple'` rows (`PENDING_SIGNATURES_FIELDS`) with `ResultType: 'count_only'` pending and overdue totals.
- **UI Primitives Composition:** Composed exclusively from `@memberjunction/ui-primitives-core/angular` (`<mj-surface Level="bare" [Frameless]="true" Padding="none">` outer container, `<mj-stat-tile>` metric cards, `<mj-badge>` count/status pills, `<mj-row>` contract items, and `<mj-icon>`), using semantic `--mj-*` CSS design tokens with zero colored left-borders.
- **Provider-Scoped Batched Reads:** Queries `MJ_BizApps_Contracts: Contracts` once per refresh via `RunView.FromMetadataProvider(provider).RunViews([...])` with `ResultType: 'simple'`, narrow field projections, and batched `ExtraFilter` expressions (guarded by `CanRead` permissions and sequence cancellation).

## MJ UI Primitives Adoption (Dashboards & Section Shells)

`packages/Angular/package.json` declares `@memberjunction/ui-primitives-core` (`^6.3.0-edge.1`) and `@memberjunction/ng-dashboard-viewer` (`^6.3.0-edge.1`) as `peerDependencies` (preserving a single host instance without altering `pnpm-lock.yaml`).

- **Section Shells (`MJCSectionShellComponent` & `ContractsSectionResource` / `ContractsTemplatesSectionResource` / `ContractsConfigurationSectionResource`):** Wrap projected page content inside `<mj-surface Level="base" Padding="none" Radius="none">` (within `<mj-page-body-interior [Padding]="false">` to preserve vertical scrolling) and surface an active sub-page `<mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">` inside `<mj-page-header>` `[meta]`, while retaining `<mj-page-layout>`, `@RegisterClass(BaseResourceComponent, ...)`, `NotifyLoadComplete()`, and `UserInfoEngine.Instance`.
- **Overview Dashboard (`MJCContractsDashboardPageComponent`):** Replaces bespoke stat-row wrappers with `<mj-surface Level="sunken">` + `<mj-stat-tile>` KPI cards, adds a **Renewal & Obligation Watch** `<mj-card>` rendering interactive `<mj-row>` items with `<mj-badge>` renewal/obligation status pills (loaded via `ResultType: 'simple'` narrow field projections with clean loading, empty, and error states), and frames the book of agreements grid inside `<mj-card>`.
- **Renewals, Worklists & Admin Grids (`MJCContractGridPageBase`, `MJCRenewalsPageComponent`, `MJCModificationsPageComponent`, `templates.page.ts`, `configuration.page.ts`):** Compose `<mj-surface>` intro/pill headers, `<mj-badge>` count pills, interactive `<mj-stat-tile Size="xs">` renewal status summary tiles on `MJCRenewalsPageComponent`, and `<mj-card>` grid containers using semantic `--mj-*` CSS design tokens exclusively. Contract entity forms (`src/lib/generated/`) and form/redline panels (`src/lib/form-panels/`) remain untouched.

## Optional MJ Doc Preview (`@memberjunction/ng-artifacts`)

Per [`docs/architecture/mj-docs-rubric.md`](../../docs/architecture/mj-docs-rubric.md) and [`.mj/specs/mj-docs-contract-draft-integration.md`](../../.mj/specs/mj-docs-contract-draft-integration.md):

- **Assembled Contract Draft Preview (`MJCContractDocumentPreviewPanel` / `ContractDocumentPreviewComponent`):** When `Contract.DocumentArtifactID` is set on a saved contract, the contributed `BaseFormPanel` (`slot: 'after-related'`, `contributionKey: 'documentPreview'`) loads `MJ: Artifacts` and `MJ: Artifact Versions` metadata in a single batched `ScopedRunView(provider).RunViews([...])` call (`ResultType: 'simple'`, skipping `Content` blobs) and renders the linked document inline via `@memberjunction/ng-artifacts@6.3.0-edge.1` (`ArtifactsModule` + `<mj-artifact-viewer-panel>` + `ArtifactIconService`). `@memberjunction/ng-artifacts` is declared as a `^6.3.0-edge.1` peerDependency + `6.3.0-edge.1` devDependency (never in `dependencies`).
- **Dual Form Registration Parity:** The generated `@RegisterClass(BaseFormComponent, 'MJ_BizApps_Contracts: Contracts')` host form (and all other generated entity forms) remain active and registered; the preview panel augments the Contract form without replacing it.
- **Backward-Compatible & Resilient States:**
  - `DocumentArtifactID === null` → clean unlinked empty state keeping `Contract.Notes`, relational clause modifications, and Executed Agreement file attachment controls (`MJ: Files` `'Executed Agreement'`) fully usable.
  - Zero accessible `ArtifactVersion` rows or RLS/permission-restricted artifacts → non-fatal graceful fallback (`no-versions` / `restricted`) with zero uncaught errors.
  - Rapid Contract record switching → monotonically increasing `loadSequence` token cancels/ignores stale async completions under `ChangeDetectionStrategy.OnPush`.
- **UI Architecture & OpenApp v3 Standards:** No data-access service layer ([`docs/ui-architecture.md`](../../docs/ui-architecture.md)); bind directly to `BaseEntity`, `ContractsEngineBase` (never caching unbounded artifacts), and provider-scoped `RunView`/`RunViews`. Enforced by `src/__tests__/ContractDocumentPreview.spec.ts` and `src/__tests__/ContractOpenAppParity.spec.ts`: `ChangeDetectionStrategy.OnPush`, modern `@if`/`@for`/`@switch` + `inject()`, `UserInfoEngine.Instance` (zero `localStorage`), semantic `--mj-*` CSS design tokens (zero raw `#hex`/`rgb()`/`rgba()`/`hsl()` literals), `Object.prototype.hasOwnProperty.call` null-prototype safety, and zero `window.print()`.

## Build & Test

```bash
pnpm --filter @mj-biz-apps/contracts-ng build
pnpm --filter @mj-biz-apps/contracts-ng test
node e2e/harness/verify-playwright.mjs
```

`e2e/harness/serve-harness.mjs` (exporting `StartHarnessServer()`) and `e2e/harness/verify-playwright.mjs` bundle and mount the real compiled Angular section shells and dashboard/worklist pages in headless Chromium across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) viewports with `@axe-core/playwright` WCAG 2.1 AA verification.
