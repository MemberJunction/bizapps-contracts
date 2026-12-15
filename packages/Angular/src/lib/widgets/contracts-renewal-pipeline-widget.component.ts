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
    CompositeKey,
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
import {
    BuildContractObligationRow,
    CONTRACT_WATCH_FIELDS,
    type ContractObligationRowViewModel,
    type ContractPrimitiveIcon,
    type ContractWatchRow,
} from '../data/dashboard-primitives';
import { MJC_ENTITIES } from '../data/entity-names';

/** Host contract derived from MJ's compiled-widget interface. */
export type ContractsWidgetHostProps = NonNullable<CompiledWidgetComponentInstance['WidgetHostProps']>;
export type ContractsWidgetSurface = ContractsWidgetHostProps['surface'];
export type ContractsWidgetSizeClass = ContractsWidgetHostProps['sizeClass'];
export type ContractsWidgetHostContext = ContractsWidgetHostProps['hostContext'];
export type ContractsWidgetJsonObject = Parameters<ContractsWidgetHostProps['onSaveUserSettings']>[0];
export type ContractsWidgetJsonValue = ContractsWidgetJsonObject[string];
export type ContractsWidgetSettingsSchema = NonNullable<ContractsWidgetHostProps['settingsSchema']>;
export type ContractsWidgetOpenRecordRequest = Parameters<ContractsWidgetHostProps['onOpenRecord']>[0];
export type ContractsWidgetInvokeActionRequest = Parameters<ContractsWidgetHostProps['onInvokeAction']>[0];
export type ContractsWidgetInvokeActionResult = Awaited<
    ReturnType<ContractsWidgetHostProps['onInvokeAction']>
>;
export type ContractsWidgetNotifyRequest = Parameters<ContractsWidgetHostProps['onNotify']>[0];

/** Registered `BaseDashboardPart` ClassFactory key for {@link ContractsRenewalPipelineWidgetComponent}. */
export const CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS = 'ContractsRenewalPipelineWidget';

/** Source application identifier declared in widget discovery metadata. */
export const CONTRACTS_WIDGET_SOURCE_APP = 'Contracts';

/** Default renewal lookahead horizon in days. */
export const DEFAULT_RENEWAL_HORIZON_DAYS = 120;

/** Minimum allowed configurable horizon in days. */
export const MIN_RENEWAL_HORIZON_DAYS = 30;

/** Maximum allowed configurable horizon in days. */
export const MAX_RENEWAL_HORIZON_DAYS = 365;

/** Default maximum contract rows rendered inside the widget list. */
export const DEFAULT_MAX_RENEWAL_ITEMS = 6;

/** Upper bound on configurable `maxItems` per-placement setting. */
export const MAX_RENEWAL_ITEMS_CAP = 20;

/** Maximum rows fetched in the single batched `RunViews` query. */
export const RENEWAL_PIPELINE_QUERY_LIMIT = 100;

/** Canonical stage identifiers in the Contracts Renewal Pipeline. */
export type RenewalPipelineStageId = 'notice-missed' | 'due-30' | 'due-60' | 'due-120';

/** View model for one stage `<mj-stat-tile>` in the renewal pipeline. */
export interface RenewalPipelineStageViewModel {
    Id: RenewalPipelineStageId;
    Label: string;
    Count: number;
    Tone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
    BadgeText: string;
    Hint: string;
}

/** Single classified contract item in the renewal pipeline list. */
export interface RenewalPipelineItem {
    StageId: RenewalPipelineStageId;
    SortOrderDays: number;
    Row: ContractObligationRowViewModel;
}

/** Computed renewal pipeline summary across all four stages and visible rows. */
export interface RenewalPipelineSummary {
    HorizonDays: number;
    TotalCount: number;
    Stages: readonly RenewalPipelineStageViewModel[];
    AllItems: readonly RenewalPipelineItem[];
    VisibleItems: readonly RenewalPipelineItem[];
}

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface ContractsWidgetDiscoveryMetadata extends WidgetDiscoveryMetadata {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: 'Contracts';
    readonly icon: 'fa-solid fa-file-contract';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS;
    readonly supportedSurfaces: readonly ContractsWidgetSurface[];
    readonly defaultSizeClass: 'sm' | 'md' | 'lg' | 'wide' | 'tall';
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof CONTRACTS_WIDGET_SOURCE_APP;
}

const SUPPORTED_SURFACES: readonly ContractsWidgetSurface[] = [
    'home',
    'dashboard',
    'desktop-widget',
];

const RENEWAL_PIPELINE_SETTINGS_SCHEMA: ContractsWidgetSettingsSchema = {
    type: 'object',
    title: 'Renewal Pipeline Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum contracts shown',
            description: 'Caps the number of upcoming renewal contracts rendered in the list.',
            minimum: 1,
            maximum: MAX_RENEWAL_ITEMS_CAP,
            default: DEFAULT_MAX_RENEWAL_ITEMS,
        },
        horizonDays: {
            type: 'integer',
            title: 'Lookahead horizon (days)',
            description: 'Number of days ahead included in the renewal pipeline window.',
            minimum: MIN_RENEWAL_HORIZON_DAYS,
            maximum: MAX_RENEWAL_HORIZON_DAYS,
            default: DEFAULT_RENEWAL_HORIZON_DAYS,
        },
    },
    additionalProperties: false,
};

const BASE_DISCOVERY_METADATA = BuildWidgetDiscoveryFromCompiledClass(
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    {
        Name: 'ContractsRenewalPipeline',
        Title: 'Renewal Pipeline',
        Description:
            'Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.',
        Icon: 'fa-solid fa-file-contract',
        SupportedSurfaces: SUPPORTED_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_MAX_RENEWAL_ITEMS,
                description: 'Maximum number of renewal contracts displayed.',
            },
            {
                name: 'horizonDays',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_RENEWAL_HORIZON_DAYS,
                description: 'Lookahead horizon in days for upcoming renewals.',
            },
        ],
        SettingsSchema: RENEWAL_PIPELINE_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link ContractsRenewalPipelineWidgetComponent}. */
export const CONTRACTS_RENEWAL_PIPELINE_WIDGET_METADATA: ContractsWidgetDiscoveryMetadata = {
    ...BASE_DISCOVERY_METADATA,
    id: CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    title: 'Renewal Pipeline',
    description:
        'Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.',
    category: 'Contracts',
    icon: 'fa-solid fa-file-contract',
    kind: 'compiled-angular',
    classRegistrationKey: CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    supportedSurfaces: SUPPORTED_SURFACES,
    defaultSizeClass: 'md',
    defaultSpan: {
        colSpan: 6,
        rowSpan: 2,
    },
    sourceApp: CONTRACTS_WIDGET_SOURCE_APP,
};

/** Narrow field projection requested with `ResultType: 'simple'`. */
export const RENEWAL_PIPELINE_FIELDS: readonly (keyof ContractWatchRow)[] = CONTRACT_WATCH_FIELDS;

/** Default urgency sort: overdue/earliest notice deadline first, then earliest end date. */
export const RENEWAL_PIPELINE_ORDER =
    'CASE WHEN RenewalNoticeDeadline IS NULL THEN 1 ELSE 0 END, RenewalNoticeDeadline ASC, EndDate ASC';

/**
 * Clamps a numeric setting into an integer within `[min, max]`.
 */
export function ClampBoundedInteger(
    value: number | undefined,
    fallback: number,
    min: number,
    max: number,
): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    const floored = Math.floor(value);
    return Math.max(min, Math.min(floored, max));
}

/**
 * Builds the single batched `ExtraFilter` covering all renewal pipeline stages in one `RunView`
 * query rather than issuing per-stage queries.
 */
export function BuildRenewalPipelineFilter(options?: {
    horizonDays?: number;
    organizationId?: string | null;
}): string {
    const horizon = ClampBoundedInteger(
        options?.horizonDays,
        DEFAULT_RENEWAL_HORIZON_DAYS,
        MIN_RENEWAL_HORIZON_DAYS,
        MAX_RENEWAL_HORIZON_DAYS,
    );
    const clauses: string[] = [
        `State IN ('Active','Executed')`,
        `(${NOTICE_WINDOW_PASSED} OR ${NoticeWindowWithin(horizon)} OR (DaysToEnd BETWEEN 0 AND ${horizon}))`,
    ];
    const orgId = options?.organizationId?.trim() ?? '';
    if (orgId && IsValidUUID(orgId)) {
        clauses.push(`CustomerOrganizationID = '${orgId}'`);
    }
    return clauses.join(' AND ');
}

function finiteDayOrNull(value: number | null | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Classifies a contract row into one of the four mutually exclusive renewal pipeline stages.
 * Returns `null` when the contract is not live or falls outside the active lookahead horizon.
 */
export function ResolveRenewalPipelineStage(
    row: ContractWatchRow,
    horizonDays: number = DEFAULT_RENEWAL_HORIZON_DAYS,
): { StageId: RenewalPipelineStageId; SortOrderDays: number } | null {
    if (row.State !== 'Active' && row.State !== 'Executed') {
        return null;
    }

    const horizon = ClampBoundedInteger(
        horizonDays,
        DEFAULT_RENEWAL_HORIZON_DAYS,
        MIN_RENEWAL_HORIZON_DAYS,
        MAX_RENEWAL_HORIZON_DAYS,
    );

    const noticeDays = finiteDayOrNull(row.DaysUntilNoticeDeadline);
    if (noticeDays !== null && noticeDays < 0) {
        return { StageId: 'notice-missed', SortOrderDays: noticeDays };
    }

    const endDays = finiteDayOrNull(row.DaysToEnd);
    const effectiveDays = noticeDays !== null ? noticeDays : endDays;
    if (effectiveDays === null || effectiveDays < 0 || effectiveDays > horizon) {
        return null;
    }

    if (effectiveDays <= 30) {
        return { StageId: 'due-30', SortOrderDays: effectiveDays };
    }
    if (effectiveDays <= 60) {
        return { StageId: 'due-60', SortOrderDays: effectiveDays };
    }
    return { StageId: 'due-120', SortOrderDays: effectiveDays };
}

/**
 * Pure deterministic builder computing stage counts and sorted visible items for
 * {@link ContractsRenewalPipelineWidgetComponent}.
 */
export function BuildRenewalPipelineSummary(params: {
    rows: readonly ContractWatchRow[];
    horizonDays?: number;
    maxItems?: number;
    activeStage?: RenewalPipelineStageId | null;
}): RenewalPipelineSummary {
    const horizon = ClampBoundedInteger(
        params.horizonDays,
        DEFAULT_RENEWAL_HORIZON_DAYS,
        MIN_RENEWAL_HORIZON_DAYS,
        MAX_RENEWAL_HORIZON_DAYS,
    );
    const maxItems = ClampBoundedInteger(
        params.maxItems,
        DEFAULT_MAX_RENEWAL_ITEMS,
        1,
        MAX_RENEWAL_ITEMS_CAP,
    );

    const stageCounts: Record<RenewalPipelineStageId, number> = {
        'notice-missed': 0,
        'due-30': 0,
        'due-60': 0,
        'due-120': 0,
    };
    const items: RenewalPipelineItem[] = [];

    for (const row of params.rows) {
        const classified = ResolveRenewalPipelineStage(row, horizon);
        if (!classified) {
            continue;
        }
        stageCounts[classified.StageId] += 1;
        items.push({
            StageId: classified.StageId,
            SortOrderDays: classified.SortOrderDays,
            Row: BuildContractObligationRow(row),
        });
    }

    items.sort((a, b) => a.SortOrderDays - b.SortOrderDays);

    const stages: RenewalPipelineStageViewModel[] = [
        {
            Id: 'notice-missed',
            Label: 'Notice Missed',
            Count: stageCounts['notice-missed'],
            Tone: stageCounts['notice-missed'] > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
            BadgeText: stageCounts['notice-missed'] > 0 ? 'Overdue' : 'Clear',
            Hint: 'Contracts whose renewal notice deadline has passed',
        },
        {
            Id: 'due-30',
            Label: '0–30 Days',
            Count: stageCounts['due-30'],
            Tone: stageCounts['due-30'] > 0 ? 'warning' : 'neutral',
            IconName: 'activity',
            BadgeText: 'Immediate',
            Hint: 'Notice deadline or term end within 0 to 30 days',
        },
        {
            Id: 'due-60',
            Label: '31–60 Days',
            Count: stageCounts['due-60'],
            Tone: stageCounts['due-60'] > 0 ? 'info' : 'neutral',
            IconName: 'chart-line',
            BadgeText: 'Upcoming',
            Hint: 'Notice deadline or term end within 31 to 60 days',
        },
        {
            Id: 'due-120',
            Label: `61–${horizon} Days`,
            Count: stageCounts['due-120'],
            Tone: stageCounts['due-120'] > 0 ? 'success' : 'neutral',
            IconName: 'check',
            BadgeText: 'Horizon',
            Hint: `Notice deadline or term end within 61 to ${horizon} days`,
        },
    ];

    const filtered = params.activeStage
        ? items.filter((item) => item.StageId === params.activeStage)
        : items;

    return {
        HorizonDays: horizon,
        TotalCount: items.length,
        Stages: stages,
        AllItems: items,
        VisibleItems: filtered.slice(0, maxItems),
    };
}

/**
 * Compiled Angular dashboard widget rendering the Contracts Renewal Pipeline across `home`,
 * `dashboard`, and `desktop-widget` surfaces using `@memberjunction/ui-primitives-core/angular`
 * components on a bare, frameless, padding-none `<mj-surface>`.
 */
@RegisterClass(BaseDashboardPart, CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS)
@Component({
    selector: 'mjc-contracts-renewal-pipeline-widget',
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
            class="crpw-surface"
            [class.crpw-compact]="IsCompactSurface"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            Radius="none"
            [attr.data-surface]="surface"
            [attr.data-size]="sizeClass"
            aria-label="Contracts Renewal Pipeline">
            <header mjSurfaceHeader class="crpw-header">
                <div class="crpw-title-group">
                    <mj-icon Name="chart-line" Size="sm" Tone="info" [Decorative]="true" />
                    <h3 class="crpw-title">Renewal Pipeline</h3>
                    <mj-badge
                        Tone="info"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [AriaLabel]="Summary.TotalCount + ' contracts in renewal pipeline'">
                        {{ Summary.TotalCount }}
                    </mj-badge>
                </div>
                <div class="crpw-header-actions">
                    @if (ActiveStageLabel; as stageLabel) {
                        <mj-badge
                            Tone="info"
                            Variant="outline"
                            Size="xs"
                            [Pill]="true"
                            [Interactive]="true"
                            [AriaLabel]="'Clear stage filter: ' + stageLabel"
                            (Activated)="ClearStageFilter()">
                            {{ stageLabel }} ×
                        </mj-badge>
                    }
                    <mj-badge
                        Tone="neutral"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [Interactive]="!IsLoading"
                        AriaLabel="Refresh Renewal Pipeline"
                        (Activated)="loadContent()">
                        {{ IsLoading ? 'Refreshing…' : 'Refresh' }}
                    </mj-badge>
                </div>
            </header>

            <div mjSurfaceBody class="crpw-body">
                <div class="crpw-stage-grid" role="group" aria-label="Renewal pipeline stages">
                    @for (stage of Summary.Stages; track stage.Id) {
                        <mj-stat-tile
                            class="crpw-stage-tile"
                            [Label]="stage.Label"
                            [Value]="stage.Count"
                            [IconName]="stage.IconName"
                            [IconTone]="stage.Tone"
                            [Tone]="stage.Tone"
                            [BadgeText]="IsCompactSurface ? null : stage.BadgeText"
                            [BadgeTone]="stage.Tone"
                            BadgeVariant="subtle"
                            [Interactive]="true"
                            [Selected]="ActiveStage === stage.Id"
                            [AriaLabel]="stage.Hint + ': ' + stage.Count"
                            [Size]="IsCompactSurface ? 'xs' : 'sm'"
                            Level="elevated"
                            Elevation="sm"
                            (AfterActivate)="ToggleStage(stage.Id)" />
                    }
                </div>

                @if (IsLoading && Summary.TotalCount === 0) {
                    <mj-surface class="crpw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crpw-state-text">Loading renewal pipeline…</span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (ErrorMessage) {
                    <mj-surface class="crpw-list-surface" Level="sunken" Padding="sm" Radius="surface" Tone="error">
                        <div mjSurfaceBody>
                            <mj-row Density="sm" Tone="error">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crpw-state-text">{{ ErrorMessage }}</span>
                                <span mjRowTrailing>
                                    <mj-badge
                                        Tone="error"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true"
                                        [Interactive]="true"
                                        AriaLabel="Retry loading renewal pipeline"
                                        (Activated)="loadContent()">
                                        Retry
                                    </mj-badge>
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (Summary.VisibleItems.length === 0) {
                    <mj-surface class="crpw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crpw-state-text">
                                    {{ ActiveStage ? 'No contracts in this renewal stage.' : 'No upcoming contract renewals in this horizon.' }}
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else {
                    <mj-surface class="crpw-list-surface" Level="sunken" Padding="xs" Radius="surface">
                        <div mjSurfaceBody class="crpw-row-list" role="listbox" aria-label="Upcoming renewal contracts">
                            @for (item of Summary.VisibleItems; track item.Row.ID) {
                                <mj-row
                                    class="crpw-contract-row"
                                    [Density]="IsCompactSurface ? 'xs' : 'sm'"
                                    [Interactive]="true"
                                    ItemRole="option"
                                    [Tone]="item.Row.RowTone"
                                    (AfterSelect)="OnOpenContract(item.Row.ID)">
                                    <span mjRowLeading class="crpw-contract-num">{{ item.Row.ContractNumber }}</span>
                                    <div mjRowContent class="crpw-contract-content">
                                        <span class="crpw-contract-customer">{{ item.Row.CustomerOrganization }}</span>
                                        @if (!IsCompactSurface) {
                                            <span class="crpw-contract-meta">{{ item.Row.SummaryLine }}</span>
                                        }
                                    </div>
                                    <div mjRowTrailing class="crpw-contract-badges">
                                        <mj-badge
                                            [Tone]="item.Row.RenewalStatusTone"
                                            Variant="subtle"
                                            Size="xs"
                                            [Pill]="true">
                                            {{ item.Row.RenewalStatusLabel }}
                                        </mj-badge>
                                        @if (item.Row.ObligationBadgeLabel && !IsCompactSurface) {
                                            <mj-badge
                                                [Tone]="item.Row.ObligationBadgeTone"
                                                Variant="outline"
                                                Size="xs"
                                                [Pill]="true">
                                                {{ item.Row.ObligationBadgeLabel }}
                                            </mj-badge>
                                        }
                                    </div>
                                </mj-row>
                            }
                        </div>
                    </mj-surface>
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

            .crpw-surface {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                width: 100%;
                min-width: 0;
            }

            .crpw-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--mj-space-2);
                flex-wrap: wrap;
            }

            .crpw-title-group {
                display: flex;
                align-items: center;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .crpw-title {
                margin: 0;
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                line-height: 1.3;
            }

            .crpw-header-actions {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
            }

            .crpw-body {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                min-width: 0;
            }

            .crpw-stage-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .crpw-compact .crpw-stage-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .crpw-list-surface {
                width: 100%;
                min-width: 0;
            }

            .crpw-row-list {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .crpw-contract-num {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                white-space: nowrap;
            }

            .crpw-contract-content {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-0-5);
                min-width: 0;
            }

            .crpw-contract-customer {
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .crpw-contract-meta {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .crpw-contract-badges {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
                justify-content: flex-end;
                flex-shrink: 0;
            }

            .crpw-state-text {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
            }

            @media (max-width: 640px) {
                .crpw-contract-row {
                    flex-wrap: wrap;
                    align-items: flex-start;
                    row-gap: var(--mj-space-2);
                }

                .crpw-contract-content {
                    flex: 1 1 100%;
                    min-width: 0;
                }

                .crpw-contract-customer,
                .crpw-contract-meta {
                    white-space: normal;
                    overflow-wrap: anywhere;
                }

                .crpw-contract-badges {
                    flex: 1 1 100%;
                    flex-shrink: 1;
                    max-width: 100%;
                    justify-content: flex-start;
                }
            }

            @media (max-width: 380px) {
                .crpw-compact .crpw-stage-grid {
                    grid-template-columns: 1fr;
                }
            }
        `,
    ],
})
export class ContractsRenewalPipelineWidgetComponent
    extends BaseDashboardPart
    implements ContractsWidgetHostProps, CompiledWidgetComponentInstance
{
    /** Canonical MJ P13 {@link WidgetDiscoveryMetadata} + catalog descriptor. */
    public static readonly WidgetDiscoveryMetadata: ContractsWidgetDiscoveryMetadata =
        CONTRACTS_RENEWAL_PIPELINE_WIDGET_METADATA;

    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: ContractsWidgetHostProps | null = null;
    private hasInitialized = false;
    private isDestroyed = false;
    private loadSequence = 0;
    private loadedRows: ContractWatchRow[] = [];

    @Input() public componentRole: 'widget' = 'widget';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public surface: ContractsWidgetSurface = 'dashboard';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public placementId = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public sizeClass: ContractsWidgetSizeClass = 'md';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public hostContext: ContractsWidgetHostContext = {};  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public userSettings: Readonly<ContractsWidgetJsonObject> = {};  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public settingsSchema?: ContractsWidgetSettingsSchema =  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        RENEWAL_PIPELINE_SETTINGS_SCHEMA;

    @Input() public onOpenRecord: (request: ContractsWidgetOpenRecordRequest) => void | Promise<void> =  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        () => undefined;
    @Input() public onInvokeAction: (  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        request: ContractsWidgetInvokeActionRequest,
    ) => Promise<ContractsWidgetInvokeActionResult> = async () => ({
        success: false,
        message: 'No action host handler attached.',
    });
    @Input() public onNotify: (request: ContractsWidgetNotifyRequest) => void = () => undefined;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public onSaveUserSettings: (  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        settings: ContractsWidgetJsonObject,
    ) => Promise<void> | void = () => undefined;

    @Input() public MaxItems: number = DEFAULT_MAX_RENEWAL_ITEMS;
    @Input() public HorizonDays: number = DEFAULT_RENEWAL_HORIZON_DAYS;
    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<ContractsWidgetJsonObject> =
        new EventEmitter<ContractsWidgetJsonObject>();

    public ActiveStage: RenewalPipelineStageId | null = null;
    public Summary: RenewalPipelineSummary = BuildRenewalPipelineSummary({
        rows: [],
        horizonDays: DEFAULT_RENEWAL_HORIZON_DAYS,
        maxItems: DEFAULT_MAX_RENEWAL_ITEMS,
        activeStage: null,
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
            this.settingsSchema = value.settingsSchema ?? RENEWAL_PIPELINE_SETTINGS_SCHEMA;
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

    /** True when mounted in a compact host container (`desktop-widget`, `tray`, `companion`, `sm`, or `hostContext.isCompact`). */
    public get IsCompactSurface(): boolean {
        return (
            this.surface === 'desktop-widget' ||
            this.surface === 'tray' ||
            this.surface === 'companion' ||
            this.sizeClass === 'sm' ||
            this.hostContext?.isCompact === true
        );
    }

    /** Effective item cap resolved from `WidgetHostProps.userSettings`, `userSettings`, `Panel.config.props`, or `@Input() MaxItems`. */
    public get EffectiveMaxItems(): number {
        return this.readNumericSetting(
            'maxItems',
            this.MaxItems,
            DEFAULT_MAX_RENEWAL_ITEMS,
            1,
            MAX_RENEWAL_ITEMS_CAP,
        );
    }

    /** Effective lookahead horizon in days resolved from settings or `@Input() HorizonDays`. */
    public get EffectiveHorizonDays(): number {
        return this.readNumericSetting(
            'horizonDays',
            this.HorizonDays,
            DEFAULT_RENEWAL_HORIZON_DAYS,
            MIN_RENEWAL_HORIZON_DAYS,
            MAX_RENEWAL_HORIZON_DAYS,
        );
    }

    /** Human-readable label for the active stage filter badge, or `null` when unfiltered. */
    public get ActiveStageLabel(): string | null {
        if (!this.ActiveStage) {
            return null;
        }
        return this.Summary.Stages.find((s) => s.Id === this.ActiveStage)?.Label ?? null;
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

    /** Toggles filtering the visible contract list to a single pipeline stage. */
    public ToggleStage(stageId: RenewalPipelineStageId): void {
        this.ActiveStage = this.ActiveStage === stageId ? null : stageId;
        this.rebuildSummary();
    }

    /** Clears the active stage filter so all pipeline stages appear. */
    public ClearStageFilter(): void {
        if (this.ActiveStage !== null) {
            this.ActiveStage = null;
            this.rebuildSummary();
        }
    }

    /** Loads all qualifying renewal pipeline rows in a single batched `RunViews` request. */
    public override async loadContent(): Promise<void> {
        const seq = ++this.loadSequence;
        this.ErrorMessage = null;

        const provider: IMetadataProvider | null = this.ProviderToUse ?? null;
        if (!provider || !this.canReadContracts(provider)) {
            this.loadedRows = [];
            this.rebuildSummary();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = RunView.FromMetadataProvider(provider);
            const queryParams: RunViewParams = {
                EntityName: MJC_ENTITIES.Contract,
                Fields: [...RENEWAL_PIPELINE_FIELDS],
                ExtraFilter: BuildRenewalPipelineFilter({
                    horizonDays: this.EffectiveHorizonDays,
                    organizationId: this.hostContext?.organizationId ?? null,
                }),
                OrderBy: RENEWAL_PIPELINE_ORDER,
                MaxRows: RENEWAL_PIPELINE_QUERY_LIMIT,
                ResultType: 'simple',
            };

            const results = await rv.RunViews<ContractWatchRow>([queryParams]);
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }

            const contractResult = results?.[0];
            if (!contractResult || !contractResult.Success) {
                throw new Error(
                    contractResult?.ErrorMessage || 'Unable to load contract renewal pipeline.',
                );
            }

            this.loadedRows = contractResult.Results ?? [];
            this.rebuildSummary();
        } catch (err) {
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load contract renewal pipeline.';
            this.loadedRows = [];
            this.rebuildSummary();
        } finally {
            if (!this.isDestroyed && seq === this.loadSequence) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    /** Emits an upward open-record intent for the selected contract row. */
    public OnOpenContract(contractId: string): void {
        if (!contractId) {
            return;
        }
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord(MJC_ENTITIES.Contract, contractId, 'view');
            return;
        }
        const request: ContractsWidgetOpenRecordRequest = {
            entityName: MJC_ENTITIES.Contract,
            primaryKey: [{ fieldName: 'ID', value: contractId }],
            openMode: 'default',
        };
        if (this._widgetHostProps?.onOpenRecord) {
            void this._widgetHostProps.onOpenRecord(request);
            return;
        }
        if (this.navigationService && typeof this.navigationService.OpenEntityRecord === 'function') {
            this.navigationService.OpenEntityRecord(
                MJC_ENTITIES.Contract,
                CompositeKey.FromID(contractId),
            );
            return;
        }
        void this.onOpenRecord(request);
    }

    private rebuildSummary(): void {
        this.Summary = BuildRenewalPipelineSummary({
            rows: this.loadedRows,
            horizonDays: this.EffectiveHorizonDays,
            maxItems: this.EffectiveMaxItems,
            activeStage: this.ActiveStage,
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
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'ContractsRenewalPipelineWidget')`
 * stays intact in production ESBuild bundles.
 */
export function LoadContractsRenewalPipelineWidget(): void {
    void ContractsRenewalPipelineWidgetComponent;
}
