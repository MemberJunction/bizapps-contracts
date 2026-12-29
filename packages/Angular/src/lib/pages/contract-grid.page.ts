/**
 * @fileoverview The contract list, and the two worklists that are the same list with a filter.
 *
 * ONE BASE, THREE PAGES. "All contracts", "Renewals & expiry" and "Awaiting documents" are the same
 * grid over the same view with different `ExtraFilter`s and different default pills. Three separate
 * implementations would be three places to fix a column, and they would drift — this is exactly the
 * 2-to-4-locations-of-similar-logic case the workspace guide says to unify, parameterised by context
 * (Template Method: shared skeleton, overridden hooks).
 *
 * THE GRID IS MJ'S OWN (`mj-explorer-entity-data-grid`), not a bespoke table. D-21 keeps the watchlist
 * deliberately thin — stock grid plus filter pills, no saved views — and D-23 requires selecting the
 * BASE VIEW so foreign keys render as names. Both are satisfied by construction here: `vwContracts` is
 * what the entity's `BaseView` resolves to, and it already carries `ContractType`, `Company`,
 * `CustomerOrganization`, `ContractTemplate` and `ParentContract` as joined name columns, plus the six
 * derived columns from the layered wrapper. Showing a UUID would take extra work.
 *
 * WHY THE FILTERS ARE VIEW COLUMNS AND NOT DATE ARITHMETIC IN TYPESCRIPT. `RenewalNoticeDeadline`,
 * `DaysToEnd`, `IsAwaitingDocument` and `State` are computed in the wrapper view (item 12), so a filter
 * here is a comparison against a column rather than a re-derivation. That is the whole payoff of
 * deriving them in SQL: the rule renders once, and a worklist cannot disagree with a form.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import { CompositeKey } from '@memberjunction/core';
import type { RunViewParams } from '@memberjunction/core';
import { BaseFormsModule } from '@memberjunction/ng-base-forms';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJStatTileComponent,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { MJC_ENTITIES } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';
import { BuildOpenTaskFilters } from '../data/task-filters';
import { NOTICE_WINDOW_OPEN, NOTICE_WINDOW_PASSED } from '../data/business-day';
import { ApplyGridPreset, FlushPendingGridPreset } from '../data/grid-preset';
import { BuildGridAgentContext } from '../data/agent-context';
import { RunContractCounts, type ContractCountQuery } from '../data/contract-counts';
import { BuildRenewalSummaryTiles, type RenewalSummaryTileViewModel } from '../data/dashboard-primitives';
import { MJCFkNavigateDirective } from '../directives/fk-navigate.directive';

/** One filter pill: a label, the SQL it contributes, and a live count. */
export interface MJCFilterPill {
    Id: string;
    Label: string;
    /** SQL fragment ANDed into the grid's ExtraFilter. Empty means "no restriction". */
    Filter: string;
    /** Populated by a count query; omitted from the UI when zero or unknown. */
    Count?: number;
    /** One line explaining what the pill means, for its title attribute. */
    Hint?: string;
    /** Optional semantic tone for the count `<mj-badge>`. */
    BadgeTone?: PrimitiveTone;
}

/**
 * Shared skeleton. A concrete page supplies its title, its pills, and which pill starts active.
 *
 * `standalone: false` is wrong for these — they are created dynamically by the section via
 * `createComponent`, so they must be standalone and self-sufficient in their imports.
 */
@Component({ template: '' })
export abstract class MJCContractGridPageBase implements OnInit {
    protected readonly cdr = inject(ChangeDetectorRef);
    protected readonly navigation = inject(NavigationService);

    /** Set by the hosting section so agent context and client tools attach to the cached resource (issue 154). */
    public HostResource: BaseResourceComponent | null = null;


    /** Pills for this page, in display order. The first is the default. */
    public Pills: MJCFilterPill[] = [];

    /** Optional compact `<mj-stat-tile>` strip shown on renewal-focused pages. */
    public RenewalMetricTiles: RenewalSummaryTileViewModel[] = [];

    /** Which pill is active. Null means "no pill" — the unfiltered list. */
    public ActivePillId: string | null = null;

    /** What the grid runs. Rebuilt whenever the active pill changes. */
    public Params: RunViewParams | null = null;

    public IsLoading = false;
    public LoadError: string | null = null;

    /** Free-text restriction the user typed, ANDed with the pill. */
    public SearchText = '';

    /**
     * Toolbar affordances that actually work, and one that does not.
     *
     * ⚠ `showFilterToggle` IS A NO-OP, and this comment used to claim the opposite. It is declared on
     * `GridToolbarConfig` (`grid-types.ts:249`) and documented in the entity-viewer README, and it is
     * **read nowhere in MJ** — no template branch renders a filter button. Three sibling hooks are dead
     * the same way: the `AllowColumnFilters` input stores `_allowColumnFilters` and nothing reads it,
     * `_filterState` is declared and never touched, and `defaultColDef.filter` is hardcoded `false`, so
     * AG Grid's per-column filters are off with no input to turn them on. It is left set to `true` here
     * because it costs nothing and is the flag to keep passing if MJ ever wires it up.
     *
     * So the ONLY filtering this page has beyond the pills is `showSearch` — which sets AG Grid's
     * `quickFilterText`, a client-side substring match over the rows already loaded. It is not
     * structured and not server-side. Filtering by date range / category / derived State needs a real
     * filter popover (see `design-docs/ui-design/mockups-v2/renewal-watchlist.html`), which is ours to
     * build; the pills stay regardless, because they encode the QUESTIONS people ask rather than
     * predicates a user would assemble by hand.
     */
    public readonly GridToolbar = {
        showSearch: true,
        showFilterToggle: true,
        showColumnChooser: true,
        showRefresh: true,
        showExport: true,
        showRowCount: true,
    };



    /**
     * Open the double-clicked record.
     *
     * THE GRID DOES NOT NAVIGATE ITSELF. `NavigateOnDoubleClick` only controls whether it EMITS
     * `Navigate`; acting on it is the HOST's job. Without this, a double-click merely selected the row
     * — measured in a real browser, where it looked exactly like the grid being broken. Explorer's own
     * host wires this for generated forms; a page hosting the grid inside a BaseResourceComponent must
     * do it itself.
     */
    public OnNavigate(event: {
        Kind?: string;
        EntityName?: string;
        PrimaryKey?: CompositeKey;
        DefaultValues?: Record<string, unknown>;
    }): void {
        if (!event?.EntityName) return;
        if (event.Kind === 'record' && event.PrimaryKey) {
            this.navigation.OpenEntityRecord(event.EntityName, event.PrimaryKey);
            return;
        }
        if (event.Kind === 'new-record') {
            // TWO kinds, and missing this one meant the toolbar's New button did NOTHING on every grid
            // page — found in the browser, after the double-click bug had already taught me the same
            // lesson about this component. Handling only 'record' silently dropped it.
            //
            // ⚠ `event.DefaultValues` is DISCARDED here, and it has nowhere to go: NavigationOptions
            // carries no default-values field, so `OpenNewEntityRecord` cannot pre-populate. Harmless on
            // these pages (nothing sets NewRecordValues), but it means the Organization agreements
            // panel's pre-linking to the customer will NOT survive a New click routed through here —
            // that panel needs its own affordance, or MJ needs the option.
            //
            // Filed upstream in ~/MJDev/MJ-UPSTREAM.md, because it is a PLATFORM gap every family app
            // hosting a grid in a resource page will hit, and a comment here only reaches readers of
            // this repo.
            this.navigation.OpenNewEntityRecord(event.EntityName);
        }
    }

    protected abstract get pills(): MJCFilterPill[];

    /** Stable identifier for this grid surface in agent context (issue 154). */
    protected get agentPageKey(): string {
        return 'contracts-grid';
    }

    /**
     * A restriction that applies to EVERY pill on this page — what makes a worklist a worklist.
     *
     * Kept separate from the pills rather than baked into each one: the page-level scope is the
     * page's identity ("contracts awaiting documents"), while a pill narrows within it. Merging them
     * would mean repeating the scope in every pill and being able to forget it in one.
     */
    protected get pageFilter(): string {
        return '';
    }

    /**
     * ⚠ A PRESET ARRIVES BEFORE THIS RUNS. The section calls `ApplyPreset` on the freshly created
     * component and only then runs change detection — which is what invokes this hook. So on a
     * first visit the preset lands on an empty `Pills` list, parks itself in `pendingPresetId`, and
     * without the flush below is overwritten here by the default pill. The symptom was a tile that
     * worked on the second click and not the first: tile 3 landed on Renewals showing the default
     * "next 120 days" instead of the notice window, and tile 4 never reached "Special terms" at all
     * on a host without bizapps-tasks, because the only other flush is the one after All Contracts'
     * async task-pill read succeeds.
     *
     * Flushed BEFORE `rebuild()` rather than after, so the grid's first `Params` is already the one
     * the user asked for — flushing afterwards would run the default filter and replace it a tick
     * later, which is a visible flash and a wasted read.
     */
    /** Whether this page surfaces a compact `<mj-stat-tile>` summary strip above the grid. */
    protected get showRenewalMetrics(): boolean {
        return false;
    }

    public ngOnInit(): void {
        this.Pills = this.pills;
        this.RenewalMetricTiles = this.showRenewalMetrics ? BuildRenewalSummaryTiles(this.Pills) : [];
        this.ActivePillId = this.Pills[0]?.Id ?? null;
        this.registerAgentClientTools();
        if (!this.applyPendingPreset()) this.rebuild();
        void this.refreshCounts();
    }

    /** Pill click. Re-selecting the active pill CLEARS it, which is how a user gets back to unfiltered. */
    public SelectPill(id: string): void {
        this.ActivePillId = this.ActivePillId === id ? null : id;
        this.rebuild();
    }

    /**
     * A preset requested by the HOST rather than clicked by the user — how a dashboard tile lands on
     * the list it just counted.
     *
     * SETS rather than toggles, which is the whole reason this is not `SelectPill`. Arriving from a
     * tile whose pill happens to be active already must leave it active; toggling would clear the
     * filter and show the user everything, which is precisely the opposite of what they asked for.
     *
     * ⚠ MUST WORK ON A CACHED PAGE. The section detaches rather than destroys sub-pages, so the
     * second visit reuses an instance whose `ngOnInit` has long since run — a preset read at init
     * would be ignored on every visit after the first. `rebuild()` ends in `detectChanges()`, which
     * is what makes the re-inserted view actually repaint.
     */
    public ApplyPreset(pillId: string | null): void {
        const next = ApplyGridPreset(this.Pills, this.ActivePillId, pillId);
        this.pendingPresetId = next.pendingPresetId;
        this.ActivePillId = next.activePillId;
        if (next.applied) {
            this.rebuild();
        }
    }

    /** Set when a preset arrived before its pill existed. */
    protected pendingPresetId: string | null = null;

    /**
     * Flush a preset that arrived before its pill existed. Called from `ngOnInit` once the declared
     * pills are in place, and again by subclasses that add a pill asynchronously.
     *
     * Returns whether a preset was actually applied, which `ngOnInit` uses to avoid rebuilding
     * twice — `ApplyPreset` rebuilds on its own.
     */
    protected applyPendingPreset(): boolean {
        const next = FlushPendingGridPreset(this.Pills, this.ActivePillId, this.pendingPresetId);
        this.pendingPresetId = next.pendingPresetId;
        this.ActivePillId = next.activePillId;
        if (next.applied) {
            this.rebuild();
        }
        return next.applied;
    }

    public ApplySearch(text: string): void {
        this.SearchText = text ?? '';
        this.rebuild();
    }

    /** Compose page scope + active pill + search into one ExtraFilter. */
    protected rebuild(): void {
        const clauses: string[] = [];
        if (this.pageFilter) clauses.push(`(${this.pageFilter})`);

        const pill = this.Pills.find((p) => p.Id === this.ActivePillId);
        if (pill?.Filter) clauses.push(`(${pill.Filter})`);

        const search = this.SearchText.trim();
        if (search) {
            // Single quotes doubled — the only escaping this needs, and it must not be skipped: the
            // string reaches SQL. Searching the NAME columns rather than the ids is the point of D-23.
            const safe = search.replace(/'/g, "''");
            clauses.push(
                `(ContractNumber LIKE '%${safe}%' OR CustomerOrganization LIKE '%${safe}%' ` +
                    `OR ContractType LIKE '%${safe}%')`,
            );
        }

        this.Params = {
            EntityName: MJC_ENTITIES.Contract,
            ExtraFilter: clauses.join(' AND '),
            OrderBy: this.orderBy,
        };
        this.publishAgentContext();
        this.cdr.detectChanges();
    }

    /** Default ordering. Worklists override — a worklist sorts by urgency, not by identity. */
    protected get orderBy(): string {
        return 'ContractNumber DESC';
    }

    /**
     * Count each pill, so the rail and the pills agree about how much work there is.
     *
     * Batched via RunContractCounts with ResultType: 'count_only'. Failures are swallowed to an
     * undefined count rather than surfaced: a missing badge is a cosmetic loss, and a page that
     * refuses to render because a count query failed is not.
     */
    protected async refreshCounts(pillsToCount: readonly MJCFilterPill[] = this.Pills): Promise<void> {
        const queries: ContractCountQuery[] = pillsToCount.map((pill) => ({
            Key: pill.Id,
            ExtraFilter: [this.pageFilter, pill.Filter].filter(Boolean).map((c) => `(${c})`).join(' AND '),
            Label: pill.Label,
        }));
        const { Counts } = await RunContractCounts(ScopedRunView(), queries);
        for (const pill of pillsToCount) {
            pill.Count = Counts[pill.Id] ?? undefined;
        }
        this.RenewalMetricTiles = this.showRenewalMetrics ? BuildRenewalSummaryTiles(this.Pills) : [];
        this.publishAgentContext();
        this.cdr.detectChanges();
    }

    /** Re-publish agent context and client tools when this page is shown or reattached (issue 154). */
    public PublishAgentState(): void {
        this.registerAgentClientTools();
        this.publishAgentContext();
    }

    /** Agent context is keyed by the hosting resource; a page rendered without one has nothing to publish. */
    protected publishAgentContext(): void {
        const caller = this.HostResource;
        if (!caller) return;
        this.navigation.SetAgentContext(
            caller,
            BuildGridAgentContext({
                PageKey: this.agentPageKey,
                ActivePillId: this.ActivePillId,
                PendingPresetId: this.pendingPresetId,
                SearchText: this.SearchText,
                PageFilter: this.pageFilter,
                ExtraFilter: typeof this.Params?.ExtraFilter === 'string' ? this.Params.ExtraFilter : '',
                OrderBy: this.orderBy,
                Pills: this.Pills,
            }),
        );
    }

    protected registerAgentClientTools(): void {
        const caller = this.HostResource;
        if (!caller) return;
        this.navigation.SetAgentClientTools(caller, [
            {
                Name: 'SelectContractFilterPill',
                Description: 'Select a filter pill on the current contracts grid page (or pass null to clear the active pill).',
                ParameterSchema: {
                    type: 'object',
                    properties: { pillId: { type: ['string', 'null'] } },
                    required: ['pillId'],
                },
                Handler: async (params: Record<string, unknown>) => {
                    const raw = params?.['pillId'];
                    const pillId = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
                    this.ApplyPreset(pillId);
                    return { Success: true, ActivePillId: this.ActivePillId };
                },
            },
            {
                Name: 'SearchContractsGrid',
                Description: 'Apply a free-text search across ContractNumber, CustomerOrganization, and ContractType on the current contracts grid.',
                ParameterSchema: {
                    type: 'object',
                    properties: { searchText: { type: 'string' } },
                    required: ['searchText'],
                },
                Handler: async (params: Record<string, unknown>) => {
                    const searchText = typeof params?.['searchText'] === 'string' ? params['searchText'] : '';
                    this.ApplySearch(searchText);
                    return { Success: true, SearchText: this.SearchText };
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
                    if (!contractId) {
                        return { Success: false, ErrorMessage: 'contractId is required.' };
                    }
                    this.navigation.OpenEntityRecord(MJC_ENTITIES.Contract, CompositeKey.FromID(contractId));
                    return { Success: true };
                },
            },
            {
                Name: 'RefreshContractsGridCounts',
                Description: 'Refresh the filter-pill badge counts on the current contracts grid.',
                ParameterSchema: { type: 'object', properties: {} },
                Handler: async () => {
                    await this.refreshCounts();
                    return { Success: true };
                },
            },
        ]);
    }
}

/* ────────────────────────────────────────────────────────────────────────────
 * The three pages
 * ──────────────────────────────────────────────────────────────────────────── */

const GRID_IMPORTS = [
    CommonModule,
    BaseFormsModule,
    MJCFkNavigateDirective,
    MJSurfaceComponent,
    MJSurfaceBodyDirective,
    MJCardComponent,
    MJCardBodyDirective,
    MJStatTileComponent,
    MJBadgeComponent,
] as const;

/** Markup shared by all three. Hoisted so a column or a pill row is styled in one place. */
const GRID_TEMPLATE = `
    <div class="mjc-page mjc-page--grid">
        <mj-surface class="mjc-grid-toolbar-surface" Level="base" Padding="sm" Radius="surface">
            <div mjSurfaceBody class="mjc-grid-toolbar-body">
                <p class="mjc-page__intro">{{ Intro }}</p>

                <div class="mjc-pills">
                    @for (pill of Pills; track pill.Id) {
                        <button
                            type="button"
                            class="mjc-pill"
                            [class.mjc-pill--active]="pill.Id === ActivePillId"
                            [attr.aria-pressed]="pill.Id === ActivePillId"
                            [title]="pill.Hint ?? ''"
                            (click)="SelectPill(pill.Id)">
                            {{ pill.Label }}
                            @if (pill.Count) {
                                <mj-badge
                                    [Tone]="pill.Id === ActivePillId ? 'info' : (pill.BadgeTone ?? 'neutral')"
                                    Variant="subtle"
                                    Size="xs"
                                    [Pill]="true">
                                    {{ pill.Count }}
                                </mj-badge>
                            }
                        </button>
                    }
                </div>
            </div>
        </mj-surface>

        @if (RenewalMetricTiles.length) {
            <mj-surface class="mjc-kpi-surface" Level="sunken" Padding="xs" Radius="surface" aria-label="Renewal status summary">
                <div mjSurfaceBody class="mjc-renewal-metrics-grid">
                    @for (metric of RenewalMetricTiles; track metric.Id) {
                        <mj-stat-tile
                            [Label]="metric.Label"
                            [Value]="metric.Value"
                            [IconName]="metric.IconName"
                            [IconTone]="metric.Tone"
                            [Tone]="metric.Tone"
                            [Interactive]="true"
                            [Selected]="metric.Id === ActivePillId"
                            [AriaLabel]="metric.Hint"
                            Size="xs"
                            Level="elevated"
                            Elevation="sm"
                            (AfterActivate)="SelectPill(metric.Id)" />
                    }
                </div>
            </mj-surface>
        }

        <mj-card class="mjc-grid-card" Level="elevated" Elevation="sm" Padding="none" Gap="none">
            <div mjCardBody class="mjc-card-body-fill">
                <div class="mjc-grid-fill">
                    <mj-explorer-entity-data-grid mjcFkNavigate
                        [Params]="Params"
                        [ShowToolbar]="true"
                        [ToolbarConfig]="GridToolbar"
                        [NavigateOnDoubleClick]="true"
                        (Navigate)="OnNavigate($event)" />
                </div>
            </div>
        </mj-card>
    </div>
`;

/** Every contract, newest number first. */
@Component({
    selector: 'mjc-all-contracts-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [...GRID_IMPORTS],
    template: GRID_TEMPLATE,
})
export class MJCAllContractsPageComponent extends MJCContractGridPageBase {
    public Intro = 'Every agreement on record. Double-click a row to open it.';

    protected override get agentPageKey(): string {
        return 'contracts-all';
    }

    /**
     * The "Has open task" pill is added AFTER init, not declared with the others, because its filter
     * has to be built from live metadata — the Tasks entity ids and the CONTRACT_PROCESSING type id
     * are database values, not constants (see `data/task-filters.ts`).
     *
     * When bizapps-tasks is absent the pill is NOT ADDED AT ALL. A pill whose filter matches nothing
     * would render "Has open task 0" and read as "there is no work", which is a claim this page has
     * no business making on a host where tasks do not exist. Absent beats wrong.
     */
    public override ngOnInit(): void {
        super.ngOnInit();
        void this.addOpenTaskPill();
    }

    private async addOpenTaskPill(): Promise<void> {
        const filters = await BuildOpenTaskFilters();
        if (!filters) return;

        const openTaskPill: MJCFilterPill = {
            Id: 'has-open-task',
            Label: 'Has open task',
            Filter: filters.HasOpenTask,
            Hint: 'Finance has an open Contract Processing task on this contract',
        };
        this.Pills = [
            ...this.Pills,
            openTaskPill,
        ];
        // A tile may have navigated here before this pill existed.
        this.applyPendingPreset();
        void this.refreshCounts([openTaskPill]);
    }

    /**
     * The active pill decides the ordering, because each of these pills asks a different question and
     * a question implies its own "most important first".
     *
     * Task-first: the oldest untouched contract is the one to chase. Special terms: BY CUSTOMER, which
     * is what the dashboard tile counts — it counts clients, so its landing list groups a client's
     * agreements together rather than scattering them through a number-ordered list.
     *
     * ⚠ DEPARTURE FROM #30, stated rather than silent. The issue asks the "to process" list to sort by
     * TASK DUE DATE; this sorts by effective date. Due date is not a column on `vwContracts` — it lives
     * on the Task row, which this page never reads (the pill is an `EXISTS` subquery, deliberately, so
     * the grid stays a single-entity read). Ordering by it would mean either a third wrapper view
     * projecting a foreign app's column, or joining Tasks into the grid's own query — the first is the
     * migration the issue itself rules out, the second couples this list to bizapps-tasks being present.
     * Oldest-effective-date-first answers the same question the due date is a proxy for: which
     * agreement has been sitting unprocessed longest.
     */
    protected override get orderBy(): string {
        switch (this.ActivePillId) {
            case 'has-open-task':
                return 'CASE WHEN EffectiveDate IS NULL THEN 1 ELSE 0 END, EffectiveDate ASC';
            case 'special-terms':
                return 'CustomerOrganization ASC, EffectiveDate DESC';
            default:
                return super.orderBy;
        }
    }

    protected get pills(): MJCFilterPill[] {
        return [
            { Id: 'open', Label: 'Open', Filter: `State IN ('Draft','Executed','Active')`, Hint: 'Not expired, terminated or superseded' },
            { Id: 'active', Label: 'In force', Filter: `State = 'Active'`, Hint: 'Started and not yet ended' },
            { Id: 'executed', Label: 'Signed, not started', Filter: `State = 'Executed'`, Hint: 'Executed with a future effective date' },
            { Id: 'modified', Label: 'Modified', Filter: 'HasModifications = 1', Hint: 'Deviates from the standard agreement' },
            {
                /**
                 * WHERE THE DASHBOARD'S "Clients with special terms" TILE LANDS.
                 *
                 * ⚠ THIS PREDICATE IS ALSO WRITTEN IN SQL, in
                 * `metadata/queries/SQL/contracts-special-terms.sql`, which is what produces the tile's
                 * count. The two cannot be collapsed — one runs server-side as a stored query because
                 * it counts DISTINCT customers, the other is a client filter over the same view — so
                 * they are paired by comment at both ends and each names the other.
                 *
                 * There is deliberately NO test asserting the two strings match. This repo already
                 * tried mirroring a rule across TypeScript and SQL with a text-comparing guard
                 * (`contract-state.ts`), and it failed exactly where a text guard is blind: the two
                 * renderings diverged SEMANTICALLY while still looking similar. A guard that has to be
                 * right about two implementations is a third thing to get wrong. If these drift, the
                 * tile's footnote and this list's row count disagree — which is visible on screen, and
                 * is a better detector than a green test.
                 *
                 * Narrower than 'modified' above on purpose: that pill is every modified agreement
                 * including expired ones, which is a real question; this one is agreements IN FORCE
                 * that deviate, which is what the tile counts.
                 */
                Id: 'special-terms',
                Label: 'Special terms',
                Filter: `HasModifications = 1 AND State IN ('Active','Executed')`,
                Hint: 'In force and deviating from the standard agreement — the dashboard tile lands here',
            },
            { Id: 'all', Label: 'All', Filter: '', Hint: 'Including expired, terminated and superseded' },
        ];
    }
}

/**
 * Renewals & expiry — item 12's screen.
 *
 * Sorted by `RenewalNoticeDeadline`, not `EndDate`, because the date that matters is when our chance to
 * act ends rather than when the contract does. Nulls last: a contract with no notice period recorded
 * has no deadline to miss, so it should not head a list of deadlines.
 *
 * The four defaults are exactly D-21's, and there is deliberately no Save-as-view: users drive filters
 * in-session, and persisting custom watchlists is phase 2 or never.
 */
@Component({
    selector: 'mjc-renewals-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [...GRID_IMPORTS],
    template: GRID_TEMPLATE,
})
export class MJCRenewalsPageComponent extends MJCContractGridPageBase {
    public Intro =
        'What finance must act on. Sorted by the renewal-notice deadline — the day our chance to act ends, ' +
        'which is earlier than the day the contract does.';

    protected override get showRenewalMetrics(): boolean {
        return true;
    }

    protected override get agentPageKey(): string {
        return 'contracts-renewals';
    }

    /** Only live agreements can be renewed or allowed to expire. */
    protected override get pageFilter(): string {
        return `State IN ('Active','Executed')`;
    }

    protected override get orderBy(): string {
        // CASE rather than NULLS LAST — T-SQL has no NULLS LAST, and sorting nulls first would put
        // every contract with no notice period at the top of a deadline list.
        return 'CASE WHEN RenewalNoticeDeadline IS NULL THEN 1 ELSE 0 END, RenewalNoticeDeadline ASC';
    }

    protected get pills(): MJCFilterPill[] {
        return [
            {
                Id: 'next120',
                Label: 'Ends in 120 days',
                Filter: 'DaysToEnd IS NOT NULL AND DaysToEnd BETWEEN 0 AND 120',
                Hint: 'The quarter-ahead view',
                BadgeTone: 'info',
            },
            {
                Id: 'notice-open',
                Label: 'Notice window open',
                // THE VIEW'S OWN DAY-COUNT, like `next120` above it (bc-aidp-next-golive issue 168).
                // This compared the deadline against `CAST(GETUTCDATE() AS date)` — the server's UTC
                // day, already tomorrow for the whole American evening — so from 6 PM Central the pill
                // dropped a contract whose record still said there was notice time left.
                // `DaysUntilNoticeDeadline` is derived from `bt.Today` in the same row, so the pill
                // and the row it hides can no longer disagree. NULL (no end date or no notice period)
                // fails the comparison, which is the `IS NOT NULL` this used to spell out.
                Filter: NOTICE_WINDOW_OPEN,
                Hint: 'We can still give notice in time',
                BadgeTone: 'warning',
            },
            {
                Id: 'notice-missed',
                Label: 'Notice window passed',
                Filter: NOTICE_WINDOW_PASSED,
                Hint: 'The deadline to give notice has gone by — surfaced rather than hidden',
                BadgeTone: 'error',
            },
            {
                Id: 'auto',
                Label: 'Auto-renewing',
                Filter: 'AutoRenew = 1',
                Hint: 'Renews unless someone acts',
                BadgeTone: 'success',
            },
            {
                Id: 'cancellation',
                Label: 'In cancellation window',
                Filter: 'IsInCancellationWindow = 1',
                Hint: "Inside the customer's notice period",
                BadgeTone: 'info',
            },
        ];
    }
}

/**
 * Awaiting documents — the other half of item 12's work group.
 *
 * `IsAwaitingDocument` is derived (the contract TYPE expects paper and no file is linked), which is why
 * this page is a filter rather than a stored worklist: a Payment Link never appears here, because its
 * type says paper was never expected. Nothing has to remember to clear a flag.
 */
@Component({
    selector: 'mjc-awaiting-documents-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [...GRID_IMPORTS],
    template: GRID_TEMPLATE,
})
export class MJCAwaitingDocumentsPageComponent extends MJCContractGridPageBase {
    public Intro =
        'Contracts whose type expects an executed document, with none attached. Payment Links never appear ' +
        'here — their type says no signature was ever expected.';

    protected override get agentPageKey(): string {
        return 'contracts-awaiting-documents';
    }

    protected override get pageFilter(): string {
        return 'IsAwaitingDocument = 1';
    }

    protected override get orderBy(): string {
        // Oldest signature first: a contract executed months ago with no filed paper is the one to chase.
        return 'CASE WHEN ExecutedDate IS NULL THEN 1 ELSE 0 END, ExecutedDate ASC';
    }

    protected get pills(): MJCFilterPill[] {
        return [
            { Id: 'in-force', Label: 'Already in force', Filter: `State = 'Active'`, Hint: 'Operating without filed paper — the urgent ones' },
            { Id: 'signed', Label: 'Signed, awaiting file', Filter: 'ExecutedDate IS NOT NULL', Hint: 'Executed but the document is not attached' },
            { Id: 'unsigned', Label: 'Not signed yet', Filter: 'ExecutedDate IS NULL', Hint: 'Nothing to file yet — expected' },
            { Id: 'all', Label: 'All awaiting', Filter: '', Hint: 'Everything missing expected paper' },
        ];
    }
}
