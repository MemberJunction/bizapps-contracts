/**
 * @fileoverview The Contracts dashboard — four numbers and the book of agreements.
 *
 * WHO OPENS THIS. Finance, to see what needs processing: the Draft contracts a Closed-Won deal
 * created, the agreements still missing signed paper, the notice deadlines coming up. Leadership and
 * sales, to answer one question before a client call — *does this client have special terms?*
 *
 * DELIBERATELY SMALL. Four tiles and one grid. Renewals, awaiting-documents, modifications and tasks
 * each keep their own worklist a click away; this page does not reproduce them. It also shows COUNTS
 * ONLY and never money — pricing and billing are Orders' domain (plan §1).
 *
 * A COUNT THAT FAILS IS "—", NEVER "0". Every tile is a query that can fail, and a zero is a specific
 * claim: "nothing to do here". Telling finance their queue is empty when it is merely unreadable is
 * the one failure this page must not have. Tiles read the layered view's DERIVED columns
 * (`IsAwaitingDocument`, `RenewalNoticeDeadline`, `HasModifications`, `State`), so they cannot
 * disagree with the worklists they link to.
 *
 * WHY IT EXTENDS BaseDashboard. This page is mounted by {@link MJCSectionBaseComponent} into a
 * left-nav shell, which is the exact shape MJ's own Admin container uses — a `BaseResourceComponent`
 * container hosting `BaseDashboard` sub-pages (see `Explorer/dashboards/CLAUDE.md`, "Exception:
 * dynamically-loaded sub-pages of a left-nav shell", and `explorer-settings`' UserManagement /
 * RoleManagement / EntityPermissions). What that buys: `initDashboard()` / `loadData()`, a real
 * `Refresh()`, an `Error` output the section renders, and a guarded load that GUARANTEES
 * `NotifyLoadComplete()` — which this page previously never called at all, relying on the section's
 * 15-second fail-open watchdog.
 *
 * ⚠ `BaseDashboard` does NOT run change detection. The section creates this page and calls
 * `detectChanges()` once, synchronously, long before the counts resolve; `loadData()` must end with
 * `detectChanges()` itself or the page renders its pre-fetch state forever — a dashboard of em
 * dashes against a database full of rows, which reads as a quiet day rather than a bug.
 *
 * CHROME: no `mj-page-layout` / `mj-page-header` here. A sub-page of a left-nav shell must not carry
 * page identity — the shell owns it — so the toolbar is `mj-page-header-interior` instead, with the
 * company filter behind one `mj-filter-popover` per the §3 concise filter model.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Output, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CompositeKey, RunQuery, type RunViewParams } from '@memberjunction/core';
import { BaseDashboard, BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import type { ResourceData } from '@memberjunction/core-entities';
import { EntityViewerModule, type AfterRowClickEventArgs, type GridColumnConfig } from '@memberjunction/ng-entity-viewer';
import {
    MJFilterPanelComponent,
    MJFilterPopoverComponent,
    MJPageHeaderInteriorComponent,
    type FilterFieldConfig,
} from '@memberjunction/ng-ui-components';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { MJC_ENTITIES, MJC_FOREIGN_ENTITIES, MJC_QUERIES, MJC_QUERY_CATEGORY } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';
import { BuildOpenTaskFilters } from '../data/task-filters';
import { NOTICE_WINDOW_PASSED, NoticeWindowWithin } from '../data/business-day';
import { BuildDashboardAgentContext } from '../data/agent-context';
import { RunContractCounts, type ContractCountQuery } from '../data/contract-counts';
import {
    BuildContractObligationRows,
    CONTRACT_WATCH_FIELDS,
    type ContractObligationRowViewModel,
    type ContractPrimitiveIcon,
    type ContractWatchRow,
} from '../data/dashboard-primitives';

/**
 * Where a tile click goes. `Preset` names a filter pill on the destination page, because a tile that
 * lands on an unfiltered list has not answered the question it was just asked.
 */
export interface MJCDashboardNavigation {
    PageId: string;
    Preset?: string;
}

/** One tile: its identity, what it shows, and where it goes. */
interface DashboardTile {
    Id: string;
    Label: string;
    Icon: ContractPrimitiveIcon;
    /** `null` means "could not be read" and renders an em dash. Never coerce a failure to 0. */
    Count: number | null;
    Detail: string | null;
    Tone: PrimitiveTone;
    /** `null` for a tile with nowhere to land — see the note on `special-terms`. */
    GoTo: MJCDashboardNavigation | null;
}

/**
 * The grid's ten columns, in the order the issue specifies.
 *
 * ⚠ THIS IS WHY THE PAGE USES `mj-entity-data-grid` DIRECTLY rather than the
 * `mj-explorer-entity-data-grid` wrapper the three list pages use. The wrapper has no `[Columns]`
 * input and passes none through, so its columns come from each field's `DefaultInView` flag and are
 * then re-sorted by a hardcoded importance heuristic (name fields, then status/type, then
 * descriptions, then dates, then foreign keys). That heuristic cannot express "contract number,
 * description, customer, company, type, state, dates, auto-renew, modified" — and on this page the
 * order IS the design: it is a book of agreements read left to right, newest first.
 *
 * The cost of going direct is that row navigation is wired by hand below rather than inherited.
 * Filed upstream: the wrapper should pass `[Columns]` through.
 */
const GRID_COLUMNS: GridColumnConfig[] = [
    { field: 'ContractNumber', title: 'Contract #', width: 140 },
    { field: 'Description', title: 'Description', width: 260 },
    { field: 'CustomerOrganization', title: 'Customer', width: 200 },
    { field: 'Company', title: 'Company', width: 160 },
    { field: 'ContractType', title: 'Type', width: 150 },
    { field: 'State', title: 'State', width: 110 },
    { field: 'EffectiveDate', title: 'Effective', width: 120 },
    { field: 'EndDate', title: 'Term ends', width: 120 },
    { field: 'AutoRenew', title: 'Auto-renew', width: 110 },
    { field: 'HasModifications', title: 'Modified', width: 100 },
];

/** Rows in force or about to be. Executed-with-a-future-date sorts to the top: it is the newest news. */
const GRID_SCOPE = `State IN ('Active','Executed')`;
const GRID_ORDER = 'EffectiveDate DESC, ContractNumber DESC';
const WATCH_SCOPE =
    `State IN ('Active','Executed') AND ` +
    `(DaysUntilNoticeDeadline IS NOT NULL OR IsAwaitingDocument = 1 OR HasModifications = 1 OR DaysToEnd BETWEEN 0 AND 120)`;
const WATCH_ORDER = 'CASE WHEN RenewalNoticeDeadline IS NULL THEN 1 ELSE 0 END, RenewalNoticeDeadline ASC, EndDate ASC';

@Component({
    selector: 'mjc-contracts-dashboard-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [
        CommonModule,
        EntityViewerModule,
        MJPageHeaderInteriorComponent,
        MJFilterPopoverComponent,
        MJFilterPanelComponent,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJStatTileComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
    ],
    template: `
        <div class="mjc-page mjc-page--grid">
            <mj-page-header-interior AriaLabel="Filter the contracts dashboard">
                <div toolbar>
                    <mj-filter-popover
                        Label="Company"
                        Icon="fa-solid fa-building"
                        [ActiveCount]="SelectedCompanyIDs.length"
                        [ShowClearAll]="SelectedCompanyIDs.length > 0"
                        (ClearAllRequested)="ClearCompanies()">
                        <mj-filter-panel
                            [Fields]="FilterFields"
                            [Values]="FilterValues"
                            [ShowReset]="false"
                            (ValuesChange)="OnFilterChanged($event)" />
                    </mj-filter-popover>
                </div>
            </mj-page-header-interior>

            <mj-surface class="mjc-kpi-surface" Level="sunken" Padding="sm" Radius="surface" aria-label="Contracts portfolio KPIs">
                <div mjSurfaceBody class="mjc-kpi-grid">
                    @for (tile of Tiles; track tile.Id) {
                        <mj-stat-tile
                            [Label]="tile.Label"
                            [Value]="tile.Count"
                            [IconName]="tile.Icon"
                            [IconTone]="tile.Tone"
                            [Tone]="tile.Tone"
                            [BadgeText]="tile.Detail"
                            [BadgeTone]="tile.Tone === 'neutral' ? 'info' : tile.Tone"
                            BadgeVariant="subtle"
                            [Interactive]="!!tile.GoTo"
                            Size="sm"
                            Level="elevated"
                            Elevation="sm"
                            (AfterActivate)="Open(tile)" />
                    }
                </div>
                @if (CountError) {
                    <div class="mjc-count-error" role="status">
                        <mj-badge Tone="error" Variant="subtle" Size="sm" Icon="alert-triangle" [Pill]="true">
                            Incomplete counts
                        </mj-badge>
                        <span>{{ CountError }}</span>
                    </div>
                }
            </mj-surface>

            <div class="mjc-dash-stack">
                <mj-card class="mjc-obligation-card" Level="elevated" Elevation="sm" Padding="md" Gap="sm">
                    <div mjCardHeader class="mjc-card-header-bar">
                        <div class="mjc-card-header-title">
                            <h3 class="mjc-card__title">Renewal &amp; obligation watch</h3>
                            <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                                {{ ObligationRows.length }}
                            </mj-badge>
                        </div>
                        <button type="button" class="mjc-btn mjc-btn--flat mjc-btn--sm" (click)="OpenWorklist('renewals')">
                            View renewals
                        </button>
                    </div>
                    <div mjCardBody class="mjc-obligation-list mjc-obligation-list--grid" role="listbox" aria-label="Upcoming contract renewals and obligations">
                        @if (WatchError) {
                            <div class="mjc-count-error" role="status">
                                <mj-badge Tone="error" Variant="subtle" Size="xs" Icon="alert-triangle" [Pill]="true">
                                    Unavailable
                                </mj-badge>
                                <span>{{ WatchError }}</span>
                            </div>
                        } @else if (IsWatchLoading && ObligationRows.length === 0) {
                            <div class="mjc-empty">
                                <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                                <span>Loading renewal deadlines and obligations…</span>
                            </div>
                        } @else if (ObligationRows.length === 0) {
                            <div class="mjc-empty">
                                <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                <span>No urgent renewal deadlines or pending obligations for this scope.</span>
                            </div>
                        } @else {
                            @for (item of ObligationRows; track item.ID) {
                                <mj-row
                                    Density="sm"
                                    [Interactive]="true"
                                    ItemRole="option"
                                    [Tone]="item.RowTone"
                                    (AfterSelect)="OpenContractById(item.ID)">
                                    <span mjRowLeading class="mjc-mono">{{ item.ContractNumber }}</span>
                                    <div mjRowContent class="mjc-obligation-content">
                                        <span class="mjc-obligation-title">{{ item.CustomerOrganization }}</span>
                                        <span class="mjc-obligation-sub">{{ item.SummaryLine }}</span>
                                    </div>
                                    <div mjRowTrailing class="mjc-obligation-badges">
                                        <mj-badge [Tone]="item.RenewalStatusTone" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ item.RenewalStatusLabel }}
                                        </mj-badge>
                                        @if (item.ObligationBadgeLabel) {
                                            <mj-badge [Tone]="item.ObligationBadgeTone" Variant="outline" Size="xs" [Pill]="true">
                                                {{ item.ObligationBadgeLabel }}
                                            </mj-badge>
                                        }
                                    </div>
                                </mj-row>
                            }
                        }
                    </div>
                </mj-card>

                <mj-card class="mjc-dashboard-grid-card" Level="elevated" Elevation="sm" Padding="none" Gap="none">
                    <div mjCardHeader class="mjc-card-header-bar">
                        <h3 class="mjc-card__title">Active and executed contracts</h3>
                        <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">
                            {{ SelectedCompanyIDs.length ? SelectedCompanyIDs.length + ' selected' : 'All companies' }}
                        </mj-badge>
                    </div>
                    <div mjCardBody class="mjc-card-body-fill">
                        <div class="mjc-grid-fill">
                            <mj-entity-data-grid
                                [Params]="GridParams"
                                [Columns]="GridColumns"
                                [ShowToolbar]="false"
                                [NavigateOnDoubleClick]="false"
                                (AfterRowClick)="OnRowClick($event)" />
                        </div>
                    </div>
                </mj-card>
            </div>
        </div>
    `,
})
export class MJCContractsDashboardPageComponent extends BaseDashboard {
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly navigation = inject(NavigationService);

    /** Set by the hosting section so agent context and client tools attach to the cached resource (issue 154). */
    public HostResource: BaseResourceComponent | null = null;
    private availableCompanies: Array<{ ID: string; Name: string }> = [];

    /**
     * Asks the host section to switch rails, carrying which pill to select on arrival. The dashboard
     * does not route itself — Explorer resources are not routed components, so page switching inside
     * a section is the section's local state.
     */
    @Output() NavigateToPage = new EventEmitter<MJCDashboardNavigation>();

    public readonly GridColumns = GRID_COLUMNS;
    public GridParams: RunViewParams | null = null;

    /** One sentence under the tile row when a count could not be read. Null when everything read. */
    public CountError: string | null = null;

    /** Upcoming renewal deadlines and pending obligations rendered via `<mj-row>`. */
    public ObligationRows: ContractObligationRowViewModel[] = [];
    public IsWatchLoading = false;
    public WatchError: string | null = null;

    /** Companies to restrict to. Empty means All — session-only, deliberately not persisted. */
    public SelectedCompanyIDs: string[] = [];
    public FilterFields: FilterFieldConfig[] = [];
    public FilterValues: Record<string, unknown> = { company: [] };

    public Tiles: DashboardTile[] = [
        {
            Id: 'to-process',
            Label: 'To process',
            Icon: 'activity',
            Count: null,
            Detail: null,
            Tone: 'neutral',
            GoTo: { PageId: 'list', Preset: 'has-open-task' },
        },
        {
            Id: 'awaiting-document',
            Label: 'Awaiting executed document',
            Icon: 'alert-triangle',
            Count: null,
            Detail: null,
            Tone: 'neutral',
            GoTo: { PageId: 'awaiting' },
        },
        {
            Id: 'notice-deadlines',
            Label: 'Notice deadlines — next 60 days',
            Icon: 'chart-line',
            Count: null,
            Detail: null,
            Tone: 'neutral',
            GoTo: { PageId: 'renewals', Preset: 'notice-open' },
        },
        {
            /**
             * LANDS ON ALL CONTRACTS, NOT ON MODIFICATIONS, and that is a deliberate departure from
             * the issue's wording.
             *
             * The issue asks this to open the Modifications worklist "sorted by customer, add a
             * customer name column if absent" — while also declaring "Schema / migration impact:
             * None". Those cannot both hold: the modification entity exposes no customer, and unlike
             * Contracts and Contract Templates it has no wrapper view to add one to, so the column
             * costs a new view plus virtual field registrations. Ordering by a column the view lacks
             * simply fails.
             *
             * So it lands on All Contracts under a pill filtered to exactly what this tile counts,
             * ordered BY CUSTOMER — which honours the intent ("show me these clients' special
             * terms") at no schema cost, and arguably reads better: the tile counts CLIENTS, and this
             * groups each client's agreements together.
             */
            Id: 'special-terms',
            Label: 'Clients with special terms',
            Icon: 'info',
            Count: null,
            Detail: null,
            Tone: 'neutral',
            GoTo: { PageId: 'list', Preset: 'special-terms' },
        },
    ];

    /* ── lifecycle ────────────────────────────────────────────────────────── */

    /** Runs once, before the first load. Cheap, synchronous setup only. */
    protected initDashboard(): void {
        this.registerAgentClientTools();
        this.rebuildGrid();
        this.publishAgentContext();
    }

    /**
     * Called by `BaseDashboard` on mount and on every `Refresh()`, inside a guard that emits `Error`
     * and signals load-complete whatever happens here.
     */
    protected async loadData(): Promise<void> {
        await Promise.all([this.loadCompanies(), this.refreshCounts(), this.loadObligationWatch()]);
        this.rebuildGrid();
        this.publishAgentContext();
        // See the file header: the base class does not do this, and without it the page renders its
        // pre-fetch state forever.
        this.cdr.detectChanges();
    }

    /** Re-publish agent context and client tools when this page is shown or reattached (issue 154). */
    public PublishAgentState(): void {
        this.registerAgentClientTools();
        this.publishAgentContext();
    }

    private publishAgentContext(): void {
        const caller = this.HostResource ?? this;
        this.navigation.SetAgentContext(
            caller,
            BuildDashboardAgentContext({
                SelectedCompanyIDs: this.SelectedCompanyIDs,
                AvailableCompanies: this.availableCompanies,
                Tiles: this.Tiles,
                CountError: this.CountError,
                GridExtraFilter: typeof this.GridParams?.ExtraFilter === 'string' ? this.GridParams.ExtraFilter : '',
            }),
        );
    }

    private registerAgentClientTools(): void {
        const caller = this.HostResource ?? this;
        this.navigation.SetAgentClientTools(caller, [
            {
                Name: 'FilterDashboardByCompanies',
                Description: 'Filter the Contracts dashboard by one or more Company UUIDs.',
                ParameterSchema: {
                    type: 'object',
                    properties: {
                        companyIds: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['companyIds'],
                },
                Handler: async (params: Record<string, unknown>) => {
                    const raw = Array.isArray(params?.['companyIds']) ? params['companyIds'] : [];
                    this.OnFilterChanged({ company: raw });
                    return { Success: true, SelectedCompanyIDs: this.SelectedCompanyIDs };
                },
            },
            {
                Name: 'ClearDashboardCompanyFilter',
                Description: 'Clear the Company filter on the Contracts dashboard so all companies are shown.',
                ParameterSchema: { type: 'object', properties: {} },
                Handler: async () => {
                    this.ClearCompanies();
                    return { Success: true };
                },
            },
            {
                Name: 'OpenDashboardWorklist',
                Description: 'Navigate from the Contracts dashboard to one of its four worklists by tile ID (to-process, awaiting-document, notice-deadlines, special-terms).',
                ParameterSchema: {
                    type: 'object',
                    properties: {
                        tileId: {
                            type: 'string',
                            enum: ['to-process', 'awaiting-document', 'notice-deadlines', 'special-terms'],
                        },
                    },
                    required: ['tileId'],
                },
                Handler: async (params: Record<string, unknown>) => {
                    const tileId = typeof params?.['tileId'] === 'string' ? params['tileId'] : '';
                    const found = this.Tiles.find((t) => t.Id === tileId);
                    if (!found?.GoTo) {
                        return { Success: false, ErrorMessage: `Unknown dashboard tile "${tileId}".` };
                    }
                    this.Open(found);
                    return { Success: true, Target: found.GoTo };
                },
            },
            {
                Name: 'OpenContractRecord',
                Description: 'Open a contract record by ID in Explorer.',
                ParameterSchema: {
                    type: 'object',
                    properties: { contractId: { type: 'string' } },
                    required: ['contractId'],
                },
                Handler: async (params: Record<string, unknown>) => {
                    const contractId = typeof params?.['contractId'] === 'string' ? params['contractId'].trim() : '';
                    if (!isUUID(contractId)) {
                        return { Success: false, ErrorMessage: 'A valid contract UUID is required.' };
                    }
                    this.navigation.OpenEntityRecord(MJC_ENTITIES.Contract, CompositeKey.FromID(contractId));
                    return { Success: true };
                },
            },
            {
                Name: 'RefreshContractsDashboard',
                Description: 'Reload the Contracts dashboard counts and agreement grid.',
                ParameterSchema: { type: 'object', properties: {} },
                Handler: async () => {
                    await this.Refresh();
                    return { Success: true };
                },
            },
        ]);
    }

    /* ── filter ───────────────────────────────────────────────────────────── */

    public OnFilterChanged(values: Record<string, unknown>): void {
        this.FilterValues = values;
        const raw = Array.isArray(values['company']) ? (values['company'] as unknown[]) : [];
        // Validated as UUIDs before they can reach SQL text — these are interpolated into an
        // ExtraFilter, and "it came from our own dropdown" is not a guarantee, it is an assumption.
        this.SelectedCompanyIDs = raw.map(String).filter(isUUID);
        void this.Refresh();
    }

    public ClearCompanies(): void {
        this.FilterValues = { company: [] };
        this.SelectedCompanyIDs = [];
        void this.Refresh();
    }

    /* ── navigation ───────────────────────────────────────────────────────── */

    public Open(tile: DashboardTile): void {
        if (tile.GoTo) this.NavigateToPage.emit(tile.GoTo);
    }

    public OpenWorklist(pageId: string, preset?: string): void {
        this.NavigateToPage.emit(preset ? { PageId: pageId, Preset: preset } : { PageId: pageId });
    }

    public OpenContractById(contractId: string): void {
        if (contractId) {
            this.navigation.OpenEntityRecord(MJC_ENTITIES.Contract, CompositeKey.FromID(contractId));
        }
    }

    /**
     * Single click opens the contract, which is what the issue asks for.
     *
     * ⚠ The three list pages open on DOUBLE click (`NavigateOnDoubleClick` + `Navigate`), so this
     * page behaves differently from every other grid in the app. That is a deliberate, flagged
     * deviation rather than an oversight — the dashboard grid is a reading surface with no
     * selection, multi-select or toolbar to compete with a single click.
     */
    public OnRowClick(event: AfterRowClickEventArgs): void {
        const id = (event?.row?.['ID'] ?? event?.rowKey) as string | undefined;
        if (id) this.OpenContractById(id);
    }

    /* ── reads ────────────────────────────────────────────────────────────── */

    /** Company scope, ANDed into every read. Empty selection means All and contributes nothing. */
    private get companyFilter(): string {
        if (!this.SelectedCompanyIDs.length) return '';
        return `CompanyID IN (${this.SelectedCompanyIDs.map((id) => `'${id}'`).join(',')})`;
    }

    private scoped(filter: string): string {
        const company = this.companyFilter;
        return company ? `(${filter}) AND (${company})` : filter;
    }

    private rebuildGrid(): void {
        this.GridParams = {
            EntityName: MJC_ENTITIES.Contract,
            ExtraFilter: this.scoped(GRID_SCOPE),
            OrderBy: GRID_ORDER,
        };
    }

    /**
     * Every selling company, for the chip group.
     *
     * A failure here leaves the chips empty rather than raising: with no chips the page shows All,
     * which is the correct default anyway — losing the ability to narrow is a smaller loss than a
     * dashboard that will not render.
     */
    private async loadCompanies(): Promise<void> {
        try {
            const result = await ScopedRunView(this.ProviderToUse).RunView<{ ID: string; Name: string }>({
                EntityName: MJC_FOREIGN_ENTITIES.Company,
                ResultType: 'simple',
                Fields: ['ID', 'Name'],
                OrderBy: 'Name ASC',
            });
            const rows = result?.Success ? (result.Results ?? []) : [];
            this.availableCompanies = rows.map((r) => ({ ID: r.ID, Name: r.Name }));
            this.FilterFields = [
                {
                    key: 'company',
                    type: 'chips',
                    label: 'Company',
                    multi: true,
                    chipOptions: rows.map((r) => ({ text: r.Name, value: r.ID })),
                },
            ];
        } catch {
            this.availableCompanies = [];
            this.FilterFields = [];
        }
    }

    /**
     * Count everything concurrently, then compose one error sentence for whatever failed.
     *
     * Batches all contract count queries across the first three tiles into a single RunContractCounts
     * call with ResultType: 'count_only', running concurrently with the special-terms stored query.
     */
    private async refreshCounts(): Promise<void> {
        const failures: string[] = [];

        await Promise.all([
            this.countContractBatches(failures),
            this.countSpecialTerms(failures),
        ]);

        this.CountError = failures.length
            ? `${failures.join(', ')} could not be read — a “—” means unknown, not zero.`
            : null;
    }

    private async countContractBatches(failures: string[]): Promise<void> {
        const toProcessTile = this.tile('to-process');
        const awaitingTile = this.tile('awaiting-document');
        const noticeTile = this.tile('notice-deadlines');

        const filters = await BuildOpenTaskFilters(this.ProviderToUse);
        const queries: ContractCountQuery[] = [];

        if (filters) {
            queries.push(
                { Key: 'to-process:open', Label: 'To process', ExtraFilter: this.scoped(`State = 'Draft' AND ${filters.HasOpenTask}`) },
                { Key: 'to-process:overdue', Label: 'Overdue tasks', ExtraFilter: this.scoped(`State = 'Draft' AND ${filters.HasOverdueTask}`) },
            );
        } else {
            toProcessTile.Count = null;
            toProcessTile.Detail = null;
            failures.push('Open tasks');
        }

        const live = `State IN ('Active','Executed')`;
        queries.push(
            { Key: 'awaiting:total', Label: 'Awaiting documents', ExtraFilter: this.scoped(`IsAwaitingDocument = 1 AND State IN ('Draft','Executed','Active')`) },
            { Key: 'awaiting:inForce', Label: 'In force without paper', ExtraFilter: this.scoped(`IsAwaitingDocument = 1 AND State = 'Active'`) },
            { Key: 'notice:upcoming', Label: 'Notice deadlines', ExtraFilter: this.scoped(`${live} AND ${NoticeWindowWithin(60)}`) },
            { Key: 'notice:missed', Label: 'Missed deadlines', ExtraFilter: this.scoped(`State = 'Active' AND ${NOTICE_WINDOW_PASSED}`) },
        );

        const { Counts, FailedLabels } = await RunContractCounts(ScopedRunView(this.ProviderToUse), queries);
        failures.push(...FailedLabels);

        if (filters) {
            const open = Counts['to-process:open'];
            const overdue = Counts['to-process:overdue'];
            toProcessTile.Count = open;
            toProcessTile.Detail = overdue ? `${overdue} overdue` : null;
            toProcessTile.Tone = overdue ? 'warning' : 'neutral';
        }

        const awaiting = Counts['awaiting:total'];
        const inForce = Counts['awaiting:inForce'];
        awaitingTile.Count = awaiting;
        awaitingTile.Detail = inForce ? `${inForce} already in force` : null;
        awaitingTile.Tone = inForce ? 'error' : 'neutral';

        const upcoming = Counts['notice:upcoming'];
        const missed = Counts['notice:missed'];
        noticeTile.Count = upcoming;
        noticeTile.Detail = missed ? `${missed} missed` : null;
        noticeTile.Tone = missed ? 'warning' : 'neutral';
    }

    /**
     * Loads the top 6 live contracts with upcoming renewal notice deadlines or pending obligations
     * using `ResultType: 'simple'` and a narrow column projection (skipping `nvarchar(max)` blobs).
     */
    private async loadObligationWatch(): Promise<void> {
        this.IsWatchLoading = true;
        this.WatchError = null;
        try {
            const result = await ScopedRunView(this.ProviderToUse).RunView<ContractWatchRow>({
                EntityName: MJC_ENTITIES.Contract,
                ExtraFilter: this.scoped(WATCH_SCOPE),
                OrderBy: WATCH_ORDER,
                MaxRows: 6,
                Fields: [...CONTRACT_WATCH_FIELDS],
                ResultType: 'simple',
            });
            if (!result?.Success) {
                this.ObligationRows = [];
                this.WatchError = result?.ErrorMessage || 'Could not load renewal & obligation watch items.';
                return;
            }
            this.ObligationRows = BuildContractObligationRows(result.Results ?? []);
        } catch {
            this.ObligationRows = [];
            this.WatchError = 'Could not load renewal & obligation watch items.';
        } finally {
            this.IsWatchLoading = false;
        }
    }

    /**
     * Distinct customers carrying at least one modified agreement.
     *
     * A STORED QUERY, not a `RunView`. The tile counts CUSTOMERS while every other tile counts
     * contracts, and a distinct count is not a shape `RunView` returns — doing it client-side would
     * mean paging every modified contract into the browser purely to de-duplicate an id.
     *
     * The value and its "across N contracts" footnote come back in ONE ROW of one query. Read as two
     * queries they could disagree by whatever write landed between them, and a footnote that
     * contradicts the number above it is worse than no footnote.
     *
     * The company chips travel as a parameter rather than as SQL text: `CompanyIDs` is quoted and
     * escaped by the template's `sqlIn` filter (see `metadata/queries/SQL/contracts-special-terms.sql`).
     */
    private async countSpecialTerms(failures: string[]): Promise<void> {
        const tile = this.tile('special-terms');
        try {
            const result = await new RunQuery(this.RunQueryToUse).RunQuery({
                QueryName: MJC_QUERIES.SpecialTerms,
                CategoryPath: MJC_QUERY_CATEGORY,
                Parameters: { CompanyIDs: this.SelectedCompanyIDs },
            });
            const row = result?.Success ? (result.Results?.[0] as Record<string, unknown> | undefined) : undefined;
            const customers = numberFrom(row, 'CustomerCount');
            const contracts = numberFrom(row, 'ContractCount');
            if (customers === null) {
                failures.push('Clients with special terms');
                tile.Count = null;
                tile.Detail = null;
                return;
            }
            tile.Count = customers;
            tile.Detail =
                contracts === null ? null : `across ${contracts} contract${contracts === 1 ? '' : 's'}`;
        } catch {
            failures.push('Clients with special terms');
            tile.Count = null;
            tile.Detail = null;
        }
    }

    private tile(id: string): DashboardTile {
        const found = this.Tiles.find((t) => t.Id === id);
        if (!found) throw new Error(`Dashboard tile "${id}" is not defined.`);
        return found;
    }

    /* ── resource identity ────────────────────────────────────────────────── */

    public async GetResourceDisplayName(_data: ResourceData): Promise<string> {
        return 'Dashboard';
    }

    public override async GetResourceIconClass(_data: ResourceData): Promise<string> {
        return 'fa-solid fa-gauge-high';
    }
}

/**
 * One numeric column out of a query row.
 *
 * Case-insensitive by fallback because column casing is the DRIVER's to decide, not the query
 * author's — the same statement can come back `CustomerCount`, `customercount` or `CUSTOMERCOUNT`
 * depending on platform, and a tile that renders "—" because of letter case is the most annoying
 * possible bug to find.
 */
function numberFrom(row: Record<string, unknown> | undefined, column: string): number | null {
    if (!row) return null;
    const raw = row[column] ?? row[column.toLowerCase()] ?? row[column.toUpperCase()];
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

/** These ids are interpolated into SQL text; anything that is not a UUID does not get to try. */
function isUUID(value: string): boolean {
    return /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/.test(value);
}
