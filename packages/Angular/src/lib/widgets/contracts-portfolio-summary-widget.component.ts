import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    Output,
    inject,
} from '@angular/core';
import {
    RunView,
    type IMetadataProvider,
    type RunViewParams,
} from '@memberjunction/core';
import { IsValidUUID, RegisterClass } from '@memberjunction/global';
import {
    BaseDashboardPart,
    BuildWidgetDiscoveryFromCompiledClass,
    type CompiledWidgetComponentInstance,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    MJBadgeComponent,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
    MJSurfaceHeaderDirective,
} from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { NOTICE_WINDOW_PASSED, NoticeWindowWithin } from '../data/business-day';
import type { ContractPrimitiveIcon } from '../data/dashboard-primitives';
import { MJC_ENTITIES } from '../data/entity-names';
import {
    CONTRACTS_WIDGET_SOURCE_APP,
    ClampBoundedInteger,
    type ContractsWidgetHostContext,
    type ContractsWidgetHostProps,
    type ContractsWidgetInvokeActionRequest,
    type ContractsWidgetInvokeActionResult,
    type ContractsWidgetJsonObject,
    type ContractsWidgetJsonValue,
    type ContractsWidgetNotifyRequest,
    type ContractsWidgetOpenRecordRequest,
    type ContractsWidgetSettingsSchema,
    type ContractsWidgetSizeClass,
    type ContractsWidgetSurface,
} from './contracts-renewal-pipeline-widget.component';

/** Registered `BaseDashboardPart` ClassFactory key for {@link ContractsPortfolioSummaryWidgetComponent}. */
export const CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS = 'ContractsPortfolioSummaryWidget';

/** Default notice-deadline lookahead horizon in days for the portfolio health breakdown. */
export const DEFAULT_PORTFOLIO_NOTICE_DAYS = 60;

/** Minimum configurable notice horizon in days. */
export const MIN_PORTFOLIO_NOTICE_DAYS = 14;

/** Maximum configurable notice horizon in days. */
export const MAX_PORTFOLIO_NOTICE_DAYS = 180;

/** Supported surface identifiers declared by {@link ContractsPortfolioSummaryWidgetComponent}. */
export type PortfolioSummaryWidgetSurface = ContractsWidgetSurface | 'mobile';

/** Canonical keys for every batched `count_only` query issued by the Portfolio Summary widget. */
export type PortfolioMetricKey =
    | 'active'
    | 'executed'
    | 'draft'
    | 'awaitingDocument'
    | 'noticeOpen'
    | 'noticeMissed'
    | 'cancellationWindow'
    | 'autoRenew'
    | 'modified'
    | 'highRisk';

/** View model for one top-level KPI `<mj-stat-tile>` in the Portfolio Summary widget. */
export interface PortfolioKpiTileViewModel {
    Id: 'active' | 'executed' | 'draft' | 'awaitingDocument';
    Label: string;
    Value: number | null;
    Tone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
    BadgeText: string;
    Hint: string;
}

/** View model for one health-breakdown `<mj-row>` inside the Portfolio Summary widget. */
export interface PortfolioHealthRowViewModel {
    Id: 'noticeOpen' | 'noticeMissed' | 'cancellationWindow' | 'autoRenew' | 'modified' | 'highRisk';
    Label: string;
    Description: string;
    Count: number | null;
    BadgeLabel: string;
    Tone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
}

/** Computed counts map returned from the single batched `RunViews` call (`null` = failed/unknown). */
export type PortfolioMetricCounts = Record<PortfolioMetricKey, number | null>;

/** Descriptor for one batched `count_only` query. */
export interface PortfolioCountDescriptor {
    Key: PortfolioMetricKey;
    Label: string;
    ExtraFilter: string;
}

/** Computed summary view model rendered by {@link ContractsPortfolioSummaryWidgetComponent}. */
export interface PortfolioSummaryViewModel {
    NoticeDays: number;
    TotalLive: number | null;
    HasPartialFailure: boolean;
    FailedCount: number;
    KpiTiles: readonly PortfolioKpiTileViewModel[];
    HealthRows: readonly PortfolioHealthRowViewModel[];
}

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface ContractsPortfolioSummaryWidgetDiscoveryMetadata
    extends Omit<WidgetDiscoveryMetadata, 'SupportedSurfaces'> {
    readonly SupportedSurfaces: readonly PortfolioSummaryWidgetSurface[];
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: 'Contracts';
    readonly icon: 'fa-solid fa-chart-pie';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS;
    readonly supportedSurfaces: readonly PortfolioSummaryWidgetSurface[];
    readonly defaultSizeClass: 'sm' | 'md' | 'lg' | 'wide' | 'tall';
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof CONTRACTS_WIDGET_SOURCE_APP;
}

const BASE_WIDGET_SURFACES: readonly ContractsWidgetSurface[] = [
    'home',
    'dashboard',
    'tray',
];

const SUPPORTED_SURFACES: readonly PortfolioSummaryWidgetSurface[] = [
    'home',
    'dashboard',
    'mobile',
    'tray',
];

const PORTFOLIO_SUMMARY_SETTINGS_SCHEMA: ContractsWidgetSettingsSchema = {
    type: 'object',
    title: 'Portfolio Summary Settings',
    properties: {
        noticeDays: {
            type: 'integer',
            title: 'Notice window (days)',
            description: 'Days ahead included when counting upcoming renewal notice deadlines.',
            minimum: MIN_PORTFOLIO_NOTICE_DAYS,
            maximum: MAX_PORTFOLIO_NOTICE_DAYS,
            default: DEFAULT_PORTFOLIO_NOTICE_DAYS,
        },
    },
    additionalProperties: false,
};

const BASE_DISCOVERY_METADATA = BuildWidgetDiscoveryFromCompiledClass(
    CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
    {
        Name: 'ContractsPortfolioSummary',
        Title: 'Portfolio Summary',
        Description:
            'At-a-glance contract counts by lifecycle state alongside obligation health indicators.',
        Icon: 'fa-solid fa-chart-pie',
        SupportedSurfaces: BASE_WIDGET_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'noticeDays',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_PORTFOLIO_NOTICE_DAYS,
                description: 'Lookahead window in days for upcoming renewal notice deadlines.',
            },
        ],
        SettingsSchema: PORTFOLIO_SUMMARY_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link ContractsPortfolioSummaryWidgetComponent}. */
export const CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_METADATA: ContractsPortfolioSummaryWidgetDiscoveryMetadata =
    {
        ...BASE_DISCOVERY_METADATA,
        SupportedSurfaces: SUPPORTED_SURFACES,
        id: CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
        title: 'Portfolio Summary',
        description:
            'At-a-glance contract counts by lifecycle state alongside obligation health indicators.',
        category: 'Contracts',
        icon: 'fa-solid fa-chart-pie',
        kind: 'compiled-angular',
        classRegistrationKey: CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
        supportedSurfaces: SUPPORTED_SURFACES,
        defaultSizeClass: 'md',
        defaultSpan: {
            colSpan: 6,
            rowSpan: 2,
        },
        sourceApp: CONTRACTS_WIDGET_SOURCE_APP,
    };

/** Creates a blank counts map where every metric is unknown (`null`), never a misleading zero. */
export function CreateEmptyPortfolioCounts(): PortfolioMetricCounts {
    return {
        active: null,
        executed: null,
        draft: null,
        awaitingDocument: null,
        noticeOpen: null,
        noticeMissed: null,
        cancellationWindow: null,
        autoRenew: null,
        modified: null,
        highRisk: null,
    };
}

/**
 * Builds the single batched list of `count_only` queries powering the Portfolio Summary widget.
 * Optionally scopes every predicate to `hostContext.organizationId` after UUID validation.
 */
export function BuildPortfolioCountQueries(options?: {
    noticeDays?: number;
    organizationId?: string | null;
}): PortfolioCountDescriptor[] {
    const noticeDays = ClampBoundedInteger(
        options?.noticeDays,
        DEFAULT_PORTFOLIO_NOTICE_DAYS,
        MIN_PORTFOLIO_NOTICE_DAYS,
        MAX_PORTFOLIO_NOTICE_DAYS,
    );
    const orgId = options?.organizationId?.trim() ?? '';
    const orgClause = orgId && IsValidUUID(orgId) ? `CustomerOrganizationID = '${orgId}'` : '';
    const scope = (filter: string): string => (orgClause ? `(${filter}) AND ${orgClause}` : filter);

    const live = `State IN ('Active','Executed')`;
    return [
        { Key: 'active', Label: 'Active', ExtraFilter: scope(`State = 'Active'`) },
        { Key: 'executed', Label: 'Executed', ExtraFilter: scope(`State = 'Executed'`) },
        { Key: 'draft', Label: 'Draft', ExtraFilter: scope(`State = 'Draft'`) },
        {
            Key: 'awaitingDocument',
            Label: 'Awaiting document',
            ExtraFilter: scope(`IsAwaitingDocument = 1 AND State IN ('Draft','Executed','Active')`),
        },
        {
            Key: 'noticeOpen',
            Label: 'Notice open',
            ExtraFilter: scope(`${live} AND ${NoticeWindowWithin(noticeDays)}`),
        },
        {
            Key: 'noticeMissed',
            Label: 'Notice missed',
            ExtraFilter: scope(`${live} AND ${NOTICE_WINDOW_PASSED}`),
        },
        {
            Key: 'cancellationWindow',
            Label: 'Cancellation window',
            ExtraFilter: scope(`${live} AND IsInCancellationWindow = 1`),
        },
        {
            Key: 'autoRenew',
            Label: 'Auto-renewing',
            ExtraFilter: scope(`${live} AND AutoRenew = 1`),
        },
        {
            Key: 'modified',
            Label: 'Special terms',
            ExtraFilter: scope(`${live} AND HasModifications = 1`),
        },
        {
            Key: 'highRisk',
            Label: 'High or critical risk',
            ExtraFilter: scope(`${live} AND PredictedRenewalRiskBand IN ('High','Critical')`),
        },
    ];
}

function formatCountBadge(value: number | null, fallbackZero: string, suffix: string): string {
    if (value === null) {
        return '—';
    }
    if (value === 0) {
        return fallbackZero;
    }
    return `${value} ${suffix}`;
}

/**
 * Pure deterministic builder converting batched `count_only` results into KPI tiles and obligation
 * health rows for {@link ContractsPortfolioSummaryWidgetComponent}.
 */
export function BuildPortfolioSummaryViewModel(params: {
    counts: PortfolioMetricCounts;
    noticeDays?: number;
}): PortfolioSummaryViewModel {
    const noticeDays = ClampBoundedInteger(
        params.noticeDays,
        DEFAULT_PORTFOLIO_NOTICE_DAYS,
        MIN_PORTFOLIO_NOTICE_DAYS,
        MAX_PORTFOLIO_NOTICE_DAYS,
    );
    const c = params.counts;
    const allValues = Object.values(c);
    const failedCount = allValues.filter((val) => val === null).length;

    const totalLive =
        c.active !== null && c.executed !== null
            ? c.active + c.executed
            : c.active !== null
              ? c.active
              : c.executed !== null
                ? c.executed
                : null;

    const kpiTiles: PortfolioKpiTileViewModel[] = [
        {
            Id: 'active',
            Label: 'Active',
            Value: c.active,
            Tone: c.active !== null && c.active > 0 ? 'success' : 'neutral',
            IconName: 'check',
            BadgeText: 'In force',
            Hint: 'Contracts currently active and in force',
        },
        {
            Id: 'executed',
            Label: 'Executed',
            Value: c.executed,
            Tone: c.executed !== null && c.executed > 0 ? 'info' : 'neutral',
            IconName: 'activity',
            BadgeText: 'Upcoming',
            Hint: 'Signed contracts awaiting their effective start date',
        },
        {
            Id: 'draft',
            Label: 'Draft',
            Value: c.draft,
            Tone: c.draft !== null && c.draft > 0 ? 'warning' : 'neutral',
            IconName: 'info',
            BadgeText: 'In progress',
            Hint: 'Draft agreements not yet executed',
        },
        {
            Id: 'awaitingDocument',
            Label: 'Awaiting Paper',
            Value: c.awaitingDocument,
            Tone: c.awaitingDocument !== null && c.awaitingDocument > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
            BadgeText: c.awaitingDocument !== null && c.awaitingDocument > 0 ? 'Missing doc' : 'Complete',
            Hint: 'Draft, executed, or active contracts missing executed documentation',
        },
    ];

    const healthRows: PortfolioHealthRowViewModel[] = [
        {
            Id: 'noticeMissed',
            Label: 'Notice Deadlines Missed',
            Description: 'Live agreements past their renewal notice cutoff',
            Count: c.noticeMissed,
            BadgeLabel: formatCountBadge(c.noticeMissed, 'Clear', 'overdue'),
            Tone: c.noticeMissed !== null && c.noticeMissed > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
        },
        {
            Id: 'noticeOpen',
            Label: `Notice Open (0–${noticeDays}d)`,
            Description: `Upcoming notice cutoffs within ${noticeDays} days`,
            Count: c.noticeOpen,
            BadgeLabel: formatCountBadge(c.noticeOpen, 'None', 'open'),
            Tone: c.noticeOpen !== null && c.noticeOpen > 0 ? 'warning' : 'neutral',
            IconName: 'chart-line',
        },
        {
            Id: 'cancellationWindow',
            Label: 'Cancellation Window',
            Description: 'Live agreements currently inside their cancellation window',
            Count: c.cancellationWindow,
            BadgeLabel: formatCountBadge(c.cancellationWindow, 'None', 'in window'),
            Tone: c.cancellationWindow !== null && c.cancellationWindow > 0 ? 'warning' : 'neutral',
            IconName: 'activity',
        },
        {
            Id: 'highRisk',
            Label: 'High / Critical Renewal Risk',
            Description: 'Agreements scored High or Critical for non-renewal risk',
            Count: c.highRisk,
            BadgeLabel: formatCountBadge(c.highRisk, 'Clear', 'flagged'),
            Tone: c.highRisk !== null && c.highRisk > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
        },
        {
            Id: 'autoRenew',
            Label: 'Auto-Renewing',
            Description: 'Live agreements configured to renew automatically',
            Count: c.autoRenew,
            BadgeLabel: formatCountBadge(c.autoRenew, 'None', 'active'),
            Tone: c.autoRenew !== null && c.autoRenew > 0 ? 'success' : 'neutral',
            IconName: 'check',
        },
        {
            Id: 'modified',
            Label: 'With Special Terms',
            Description: 'Live agreements carrying negotiated provision modifications',
            Count: c.modified,
            BadgeLabel: formatCountBadge(c.modified, 'Standard', 'modified'),
            Tone: c.modified !== null && c.modified > 0 ? 'info' : 'neutral',
            IconName: 'info',
        },
    ];

    return {
        NoticeDays: noticeDays,
        TotalLive: totalLive,
        HasPartialFailure: failedCount > 0,
        FailedCount: failedCount,
        KpiTiles: kpiTiles,
        HealthRows: healthRows,
    };
}

/**
 * Compiled Angular dashboard widget summarizing the Contracts portfolio lifecycle state counts
 * and obligation health indicators in a single batched `RunViews` (`ResultType: 'count_only'`) call.
 */
@RegisterClass(BaseDashboardPart, CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS)
@Component({
    selector: 'mjc-contracts-portfolio-summary-widget',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MJSurfaceComponent,
        MJSurfaceHeaderDirective,
        MJSurfaceBodyDirective,
        MJStatTileComponent,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
    ],
    template: `
        <mj-surface
            class="cpsm-surface"
            [class.cpsm-compact]="IsCompactSurface"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            Radius="none"
            [attr.data-surface]="surface"
            [attr.data-size]="sizeClass"
            aria-label="Contracts Portfolio Summary">
            <header mjSurfaceHeader class="cpsm-header">
                <div class="cpsm-title-group">
                    <mj-icon Name="chart-line" Size="sm" Tone="info" [Decorative]="true" />
                    <h3 class="cpsm-title">Portfolio Summary</h3>
                    <mj-badge
                        Tone="info"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [AriaLabel]="(Summary.TotalLive ?? 0) + ' live contracts'">
                        {{ Summary.TotalLive !== null ? Summary.TotalLive + ' live' : '—' }}
                    </mj-badge>
                </div>
                <div class="cpsm-header-actions">
                    <mj-badge
                        Tone="neutral"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [Interactive]="!IsLoading"
                        AriaLabel="Refresh Portfolio Summary"
                        (Activated)="loadContent()">
                        {{ IsLoading ? 'Refreshing…' : 'Refresh' }}
                    </mj-badge>
                </div>
            </header>

            <div mjSurfaceBody class="cpsm-body">
                <div class="cpsm-kpi-grid" role="group" aria-label="Contract lifecycle counts">
                    @for (tile of Summary.KpiTiles; track tile.Id) {
                        <mj-stat-tile
                            class="cpsm-kpi-tile"
                            [Label]="tile.Label"
                            [Value]="tile.Value"
                            [IconName]="tile.IconName"
                            [IconTone]="tile.Tone"
                            [Tone]="tile.Tone"
                            [BadgeText]="IsCompactSurface ? null : tile.BadgeText"
                            [BadgeTone]="tile.Tone"
                            BadgeVariant="subtle"
                            [AriaLabel]="tile.Hint + ': ' + (tile.Value ?? 'unavailable')"
                            [Size]="IsCompactSurface ? 'xs' : 'sm'"
                            Level="elevated"
                            Elevation="sm" />
                    }
                </div>

                @if (ErrorMessage) {
                    <mj-surface class="cpsm-list-surface" Level="sunken" Padding="sm" Radius="surface" Tone="error">
                        <div mjSurfaceBody>
                            <mj-row Density="sm" Tone="error">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cpsm-state-text">{{ ErrorMessage }}</span>
                                <span mjRowTrailing>
                                    <mj-badge
                                        Tone="error"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true"
                                        [Interactive]="true"
                                        AriaLabel="Retry loading portfolio summary"
                                        (Activated)="loadContent()">
                                        Retry
                                    </mj-badge>
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else {
                    <mj-surface class="cpsm-list-surface" Level="sunken" Padding="xs" Radius="surface">
                        <div mjSurfaceBody class="cpsm-row-list" role="list" aria-label="Portfolio health indicators">
                            @for (row of Summary.HealthRows; track row.Id) {
                                <mj-row
                                    class="cpsm-health-row"
                                    [Density]="IsCompactSurface ? 'xs' : 'sm'"
                                    [Tone]="row.Tone">
                                    <span mjRowLeading aria-hidden="true">
                                        <mj-icon
                                            [Name]="row.IconName"
                                            Size="sm"
                                            [Tone]="row.Tone"
                                            [Decorative]="true" />
                                    </span>
                                    <div mjRowContent class="cpsm-health-content">
                                        <span class="cpsm-health-label">{{ row.Label }}</span>
                                        @if (!IsCompactSurface) {
                                            <span class="cpsm-health-desc">{{ row.Description }}</span>
                                        }
                                    </div>
                                    <span mjRowTrailing class="cpsm-health-trailing">
                                        <mj-badge
                                            [Tone]="row.Tone"
                                            Variant="subtle"
                                            Size="xs"
                                            [Pill]="true">
                                            {{ row.BadgeLabel }}
                                        </mj-badge>
                                    </span>
                                </mj-row>
                            }
                        </div>
                    </mj-surface>
                }

                @if (Summary.HasPartialFailure && !ErrorMessage && !IsLoading) {
                    <p class="cpsm-partial-note" role="status">
                        {{ Summary.FailedCount }} indicator{{ Summary.FailedCount === 1 ? '' : 's' }} could not be read — a “—” means unavailable, not zero.
                    </p>
                }
            </div>
        </mj-surface>
    `,
    styles: [
        `
            :host {
                display: block;
                min-width: 0;
            }

            .cpsm-surface {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                width: 100%;
                min-width: 0;
            }

            .cpsm-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--mj-space-2);
                flex-wrap: wrap;
            }

            .cpsm-title-group {
                display: flex;
                align-items: center;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsm-title {
                margin: 0;
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                line-height: 1.3;
            }

            .cpsm-header-actions {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
            }

            .cpsm-body {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                min-width: 0;
            }

            .cpsm-kpi-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsm-compact .cpsm-kpi-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .cpsm-list-surface {
                width: 100%;
                min-width: 0;
            }

            .cpsm-row-list {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .cpsm-health-content {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-0-5);
                min-width: 0;
            }

            .cpsm-health-label {
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cpsm-health-desc {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cpsm-health-trailing {
                flex-shrink: 0;
            }

            .cpsm-state-text,
            .cpsm-partial-note {
                margin: 0;
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
            }

            @media (max-width: 640px) {
                .cpsm-health-row {
                    flex-wrap: wrap;
                    align-items: flex-start;
                    row-gap: var(--mj-space-1);
                }

                .cpsm-health-label,
                .cpsm-health-desc {
                    white-space: normal;
                    overflow-wrap: anywhere;
                }
            }

            @media (max-width: 380px) {
                .cpsm-compact .cpsm-kpi-grid {
                    grid-template-columns: 1fr;
                }
            }
        `,
    ],
})
export class ContractsPortfolioSummaryWidgetComponent
    extends BaseDashboardPart
    implements ContractsWidgetHostProps, CompiledWidgetComponentInstance
{
    /** Canonical MJ P13 {@link WidgetDiscoveryMetadata} + catalog descriptor. */
    public static readonly WidgetDiscoveryMetadata: ContractsPortfolioSummaryWidgetDiscoveryMetadata =
        CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_METADATA;

    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: ContractsWidgetHostProps | null = null;
    private hasInitialized = false;
    private isDestroyed = false;
    private loadSequence = 0;
    private loadedCounts: PortfolioMetricCounts = CreateEmptyPortfolioCounts();

    @Input() public componentRole: 'widget' = 'widget';
    @Input() public surface: ContractsWidgetSurface = 'dashboard';
    @Input() public placementId = '';
    @Input() public sizeClass: ContractsWidgetSizeClass = 'md';
    @Input() public hostContext: ContractsWidgetHostContext = {};
    @Input() public userSettings: Readonly<ContractsWidgetJsonObject> = {};
    @Input() public settingsSchema?: ContractsWidgetSettingsSchema =
        PORTFOLIO_SUMMARY_SETTINGS_SCHEMA;

    @Input() public onOpenRecord: (request: ContractsWidgetOpenRecordRequest) => void | Promise<void> =
        () => undefined;
    @Input() public onInvokeAction: (
        request: ContractsWidgetInvokeActionRequest,
    ) => Promise<ContractsWidgetInvokeActionResult> = async () => ({
        success: false,
        message: 'No action host handler attached.',
    });
    @Input() public onNotify: (request: ContractsWidgetNotifyRequest) => void = () => undefined;
    @Input() public onSaveUserSettings: (
        settings: ContractsWidgetJsonObject,
    ) => Promise<void> | void = () => undefined;

    @Input() public NoticeDays: number = DEFAULT_PORTFOLIO_NOTICE_DAYS;
    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<ContractsWidgetJsonObject> =
        new EventEmitter<ContractsWidgetJsonObject>();

    public Summary: PortfolioSummaryViewModel = BuildPortfolioSummaryViewModel({
        counts: CreateEmptyPortfolioCounts(),
        noticeDays: DEFAULT_PORTFOLIO_NOTICE_DAYS,
    });

    /**
     * Unified P13 host contract bound by `ComponentPartComponent`.
     */
    @Input()
    public set WidgetHostProps(value: ContractsWidgetHostProps | null) {
        this._widgetHostProps = value;
        if (value) {
            this.componentRole = value.componentRole;
            this.surface = value.surface;
            this.placementId = value.placementId;
            this.sizeClass = value.sizeClass;
            this.hostContext = value.hostContext;
            this.userSettings = value.userSettings;
            this.settingsSchema = value.settingsSchema ?? PORTFOLIO_SUMMARY_SETTINGS_SCHEMA;
            this.onOpenRecord = value.onOpenRecord;
            this.onInvokeAction = value.onInvokeAction;
            this.onNotify = value.onNotify;
            this.onSaveUserSettings = value.onSaveUserSettings;
            if (this.hasInitialized && !this.isDestroyed) {
                void this.loadContent();
            }
        }
    }
    public get WidgetHostProps(): ContractsWidgetHostProps | null {
        return this._widgetHostProps;
    }

    constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    /** True when mounted in a compact surface (`mobile`, `tray`, `desktop-widget`, `companion`, `sm`, or `hostContext.isCompact`). */
    public get IsCompactSurface(): boolean {
        const activeSurface: string = this.surface;
        return (
            activeSurface === 'mobile' ||
            activeSurface === 'tray' ||
            activeSurface === 'desktop-widget' ||
            activeSurface === 'companion' ||
            this.sizeClass === 'sm' ||
            this.hostContext?.isCompact === true
        );
    }

    /** Effective notice lookahead window resolved from settings or `@Input() NoticeDays`. */
    public get EffectiveNoticeDays(): number {
        return this.readNumericSetting(
            'noticeDays',
            this.NoticeDays,
            DEFAULT_PORTFOLIO_NOTICE_DAYS,
            MIN_PORTFOLIO_NOTICE_DAYS,
            MAX_PORTFOLIO_NOTICE_DAYS,
        );
    }

    protected override initialize(): void {
        this.hasInitialized = true;
        // Defer async RunViews load out of synchronous ngOnInit to avoid NG0100.
        queueMicrotask(() => {
            if (!this.isDestroyed) {
                void this.loadContent();
            }
        });
    }

    protected override cleanup(): void {
        this.isDestroyed = true;
        this.loadSequence += 1;
    }

    /**
     * Loads all portfolio lifecycle and obligation health counts in a single batched `RunViews`
     * request using `ResultType: 'count_only'`.
     */
    public override async loadContent(): Promise<void> {
        const seq = ++this.loadSequence;
        this.ErrorMessage = null;

        const provider: IMetadataProvider | null = this.ProviderToUse ?? null;
        if (!provider || !this.canReadContracts(provider)) {
            this.loadedCounts = CreateEmptyPortfolioCounts();
            this.rebuildSummary();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const descriptors = BuildPortfolioCountQueries({
                noticeDays: this.EffectiveNoticeDays,
                organizationId: this.hostContext?.organizationId ?? null,
            });
            const batchParams: RunViewParams[] = descriptors.map((d) => ({
                EntityName: MJC_ENTITIES.Contract,
                ExtraFilter: d.ExtraFilter,
                ResultType: 'count_only',
            }));

            const rv = RunView.FromMetadataProvider(provider);
            const results = await rv.RunViews(batchParams);
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }

            const nextCounts = CreateEmptyPortfolioCounts();
            let succeededCount = 0;

            for (let i = 0; i < descriptors.length; i += 1) {
                const desc = descriptors[i];
                const res = results?.[i];
                if (res && res.Success && typeof res.TotalRowCount === 'number') {
                    nextCounts[desc.Key] = res.TotalRowCount;
                    succeededCount += 1;
                }
            }

            if (succeededCount === 0) {
                const firstErr = results?.[0]?.ErrorMessage;
                throw new Error(firstErr || 'Unable to load contracts portfolio summary.');
            }

            this.loadedCounts = nextCounts;
            this.rebuildSummary();
        } catch (err) {
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load contracts portfolio summary.';
            this.loadedCounts = CreateEmptyPortfolioCounts();
            this.rebuildSummary();
        } finally {
            if (!this.isDestroyed && seq === this.loadSequence) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    /** Optional hook to avoid unused import warnings if navigation wiring is extended later. */
    public get HasNavigationHost(): boolean {
        return Boolean(this._widgetHostProps?.onOpenRecord || this.navigationService);
    }

    private rebuildSummary(): void {
        this.Summary = BuildPortfolioSummaryViewModel({
            counts: this.loadedCounts,
            noticeDays: this.EffectiveNoticeDays,
        });
        this.cdr.markForCheck();
    }

    private canReadContracts(provider: IMetadataProvider): boolean {
        const entities = Array.isArray(provider.Entities) ? provider.Entities : [];
        if (entities.length === 0) {
            return true;
        }
        const entityInfo =
            typeof provider.EntityByName === 'function'
                ? provider.EntityByName(MJC_ENTITIES.Contract)
                : entities.find((e) => e.Name === MJC_ENTITIES.Contract);
        if (!entityInfo) {
            return false;
        }
        if (typeof entityInfo.GetUserPermisions === 'function') {
            const perms = entityInfo.GetUserPermisions(provider.CurrentUser);
            if (perms && perms.CanRead === false) {
                return false;
            }
        }
        return true;
    }

    private readNumericSetting(
        key: string,
        fallbackInput: number,
        defaultValue: number,
        min: number,
        max: number,
    ): number {
        const candidates: Array<ContractsWidgetJsonValue | number | undefined> = [
            this._widgetHostProps?.userSettings?.[key],
            this.userSettings?.[key],
            this.readPanelProp(key),
            fallbackInput,
        ];
        for (const candidate of candidates) {
            if (typeof candidate === 'number' && Number.isFinite(candidate)) {
                return ClampBoundedInteger(candidate, defaultValue, min, max);
            }
        }
        return ClampBoundedInteger(defaultValue, defaultValue, min, max);
    }

    private readPanelProp(key: string): ContractsWidgetJsonValue | undefined {
        const config = this.Panel?.config;
        if (!config || typeof config !== 'object') {
            return undefined;
        }
        const props = config['props'];
        if (!props || typeof props !== 'object' || Array.isArray(props)) {
            return undefined;
        }
        const val = Reflect.get(props, key);
        if (
            val === null ||
            typeof val === 'string' ||
            typeof val === 'number' ||
            typeof val === 'boolean'
        ) {
            return val;
        }
        return undefined;
    }
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'ContractsPortfolioSummaryWidget')`
 * stays intact in production ESBuild bundles.
 */
export function LoadContractsPortfolioSummaryWidget(): void {
    void ContractsPortfolioSummaryWidgetComponent;
}
