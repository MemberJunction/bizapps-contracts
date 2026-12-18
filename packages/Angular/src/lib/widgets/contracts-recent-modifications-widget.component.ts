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
import type { mjBizAppsContractsContractTemplateModificationEntity } from '@mj-biz-apps/contracts-entities';
import { RegisterClass } from '@memberjunction/global';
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
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
    MJSurfaceHeaderDirective,
} from '@memberjunction/ui-primitives-core/angular';
import { BUSINESS_TODAY_SQL } from '../data/business-day';
import { StripMarkdownToPlainTextSingleLine } from '../data/dashboard-primitives';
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

/** Registered `BaseDashboardPart` ClassFactory key for {@link ContractsRecentModificationsWidgetComponent}. */
export const CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS = 'ContractsRecentModificationsWidget';

/** Default maximum modification rows rendered inside the widget list. */
export const DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS = 6;

/** Upper bound on configurable `maxItems` per-placement setting. */
export const MAX_RECENT_MODIFICATIONS_ITEMS_CAP = 20;

/** Default lookback window in days used for the recent-modifications counter badge. */
export const DEFAULT_RECENT_MODIFICATIONS_DAYS = 30;

/** Minimum configurable recent window in days. */
export const MIN_RECENT_MODIFICATIONS_DAYS = 7;

/** Maximum configurable recent window in days. */
export const MAX_RECENT_MODIFICATIONS_DAYS = 365;

/** Maximum rows fetched in the narrow `ResultType: 'simple'` list query. */
export const RECENT_MODIFICATIONS_QUERY_LIMIT = 100;

/** Maximum number of top-modified provision filter chips displayed. */
export const MAX_TOP_PROVISION_CHIPS = 5;

/**
 * Narrow projection of `Contract Template Modifications` base view requested with `ResultType: 'simple'`.
 * Deliberately skips `ModificationText` and `Notes` (`nvarchar(max)` blobs).
 */
export interface RecentModificationRow {
    ID: mjBizAppsContractsContractTemplateModificationEntity['ID'];
    ContractID: mjBizAppsContractsContractTemplateModificationEntity['ContractID'];
    Contract: mjBizAppsContractsContractTemplateModificationEntity['Contract'];
    ContractTemplateProvisionID: mjBizAppsContractsContractTemplateModificationEntity['ContractTemplateProvisionID'];
    ContractTemplateProvision: mjBizAppsContractsContractTemplateModificationEntity['ContractTemplateProvision'];
    __mj_CreatedAt?: mjBizAppsContractsContractTemplateModificationEntity['__mj_CreatedAt'] | string;
    __mj_UpdatedAt?: mjBizAppsContractsContractTemplateModificationEntity['__mj_UpdatedAt'] | string;
}

/** Tally of how often a template provision has been modified across the loaded batch. */
export interface ProvisionModificationTally {
    ProvisionID: string;
    Label: string;
    Count: number;
}

/** View model for one modification `<mj-row>` inside the Recent Modifications widget. */
export interface RecentModificationItemViewModel {
    ID: string;
    ContractID: string;
    ContractLabel: string;
    ProvisionID: string;
    ProvisionLabel: string;
    AgeLabel: string;
    CompactMetaLine: string;
}

/** Computed summary rendered by {@link ContractsRecentModificationsWidgetComponent}. */
export interface RecentModificationsSummary {
    RecentDays: number;
    TotalCount: number;
    RecentCount: number;
    TopProvisions: readonly ProvisionModificationTally[];
    AllItems: readonly RecentModificationItemViewModel[];
    VisibleItems: readonly RecentModificationItemViewModel[];
}

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface ContractsRecentModificationsWidgetDiscoveryMetadata
    extends WidgetDiscoveryMetadata {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: 'Contracts';
    readonly icon: 'fa-solid fa-pen-to-square';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS;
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

const RECENT_MODIFICATIONS_SETTINGS_SCHEMA: ContractsWidgetSettingsSchema = {
    type: 'object',
    title: 'Recent Modifications Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum modifications shown',
            description: 'Caps the number of recent modification records displayed in the queue.',
            minimum: 1,
            maximum: MAX_RECENT_MODIFICATIONS_ITEMS_CAP,
            default: DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
        },
        recentDays: {
            type: 'integer',
            title: 'Recent window (days)',
            description: 'Lookback window in days used to count recently recorded deviations.',
            minimum: MIN_RECENT_MODIFICATIONS_DAYS,
            maximum: MAX_RECENT_MODIFICATIONS_DAYS,
            default: DEFAULT_RECENT_MODIFICATIONS_DAYS,
        },
    },
    additionalProperties: false,
};

const BASE_DISCOVERY_METADATA = BuildWidgetDiscoveryFromCompiledClass(
    CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
    {
        Name: 'ContractsRecentModifications',
        Title: 'Recent Modifications',
        Description:
            'Latest negotiated deviations from standard contract provisions, highlighting the most frequently modified clauses.',
        Icon: 'fa-solid fa-pen-to-square',
        SupportedSurfaces: SUPPORTED_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
                description: 'Maximum number of recent modification records displayed.',
            },
            {
                name: 'recentDays',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_RECENT_MODIFICATIONS_DAYS,
                description: 'Days included in the recent modifications count.',
            },
        ],
        SettingsSchema: RECENT_MODIFICATIONS_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link ContractsRecentModificationsWidgetComponent}. */
export const CONTRACTS_RECENT_MODIFICATIONS_WIDGET_METADATA: ContractsRecentModificationsWidgetDiscoveryMetadata =
    {
        ...BASE_DISCOVERY_METADATA,
        id: CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
        title: 'Recent Modifications',
        description:
            'Latest negotiated deviations from standard contract provisions, highlighting the most frequently modified clauses.',
        category: 'Contracts',
        icon: 'fa-solid fa-pen-to-square',
        kind: 'compiled-angular',
        classRegistrationKey: CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
        supportedSurfaces: SUPPORTED_SURFACES,
        defaultSizeClass: 'md',
        defaultSpan: {
            colSpan: 6,
            rowSpan: 2,
        },
        sourceApp: CONTRACTS_WIDGET_SOURCE_APP,
    };

/** Narrow field projection requested with `ResultType: 'simple'`. */
export const RECENT_MODIFICATIONS_FIELDS: ReadonlyArray<keyof RecentModificationRow> = [
    'ID',
    'ContractID',
    'Contract',
    'ContractTemplateProvisionID',
    'ContractTemplateProvision',
    '__mj_CreatedAt',
    '__mj_UpdatedAt',
];

/** Default sort: newest recorded modification first. */
export const RECENT_MODIFICATIONS_ORDER = '__mj_CreatedAt DESC';

const MS_PER_DAY = 86_400_000;

/**
 * Builds the `ExtraFilter` counting modifications created within the last `recentDays` business days.
 */
export function BuildRecentModificationsWindowFilter(options?: {
    recentDays?: number;
}): string {
    const recentDays = ClampBoundedInteger(
        options?.recentDays,
        DEFAULT_RECENT_MODIFICATIONS_DAYS,
        MIN_RECENT_MODIFICATIONS_DAYS,
        MAX_RECENT_MODIFICATIONS_DAYS,
    );
    return `DATEDIFF(day, CAST(__mj_CreatedAt AS date), ${BUSINESS_TODAY_SQL}) BETWEEN 0 AND ${recentDays}`;
}

function toUtcDayNumber(value: Date | string | null | undefined): number | null {
    if (value == null) {
        return null;
    }
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }
    return Math.floor(
        Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()) / MS_PER_DAY,
    );
}

function formatAgeLabel(createdAt: Date | string | null | undefined, todayDay: number | null): string {
    const createdDay = toUtcDayNumber(createdAt);
    if (createdDay === null || todayDay === null) {
        return 'Recorded';
    }
    const ageDays = Math.max(0, todayDay - createdDay);
    if (ageDays === 0) {
        return 'Today';
    }
    if (ageDays === 1) {
        return '1d ago';
    }
    return `${ageDays}d ago`;
}

/**
 * Pure deterministic builder tallying most-modified provisions and shaping the visible queue
 * for {@link ContractsRecentModificationsWidgetComponent}.
 */
export function BuildRecentModificationsSummary(params: {
    rows: readonly RecentModificationRow[];
    maxItems?: number;
    recentDays?: number;
    activeProvisionId?: string | null;
    totalCountOverride?: number | null;
    recentCountOverride?: number | null;
    referenceDate?: Date;
}): RecentModificationsSummary {
    const recentDays = ClampBoundedInteger(
        params.recentDays,
        DEFAULT_RECENT_MODIFICATIONS_DAYS,
        MIN_RECENT_MODIFICATIONS_DAYS,
        MAX_RECENT_MODIFICATIONS_DAYS,
    );
    const maxItems = ClampBoundedInteger(
        params.maxItems,
        DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
        1,
        MAX_RECENT_MODIFICATIONS_ITEMS_CAP,
    );

    const todayDay = toUtcDayNumber(params.referenceDate ?? new Date());
    const tallies = new Map<string, ProvisionModificationTally>();
    const items: RecentModificationItemViewModel[] = [];
    let derivedRecentCount = 0;

    for (const row of params.rows) {
        const provisionId = row.ContractTemplateProvisionID?.trim() ?? '';
        const provisionLabel =
            StripMarkdownToPlainTextSingleLine(row.ContractTemplateProvision) || 'Standard provision';
        const contractLabel = StripMarkdownToPlainTextSingleLine(row.Contract) || 'Contract';
        const createdDay = toUtcDayNumber(row.__mj_CreatedAt);
        if (createdDay !== null && todayDay !== null) {
            const age = todayDay - createdDay;
            if (age >= 0 && age <= recentDays) {
                derivedRecentCount += 1;
            }
        }

        if (provisionId) {
            const existing = tallies.get(provisionId);
            if (existing) {
                existing.Count += 1;
            } else {
                tallies.set(provisionId, {
                    ProvisionID: provisionId,
                    Label: provisionLabel,
                    Count: 1,
                });
            }
        }

        const ageLabel = formatAgeLabel(row.__mj_CreatedAt, todayDay);
        items.push({
            ID: row.ID,
            ContractID: row.ContractID,
            ContractLabel: contractLabel,
            ProvisionID: provisionId,
            ProvisionLabel: provisionLabel,
            AgeLabel: ageLabel,
            CompactMetaLine: `${contractLabel} · ${ageLabel}`,
        });
    }

    const topProvisions = [...tallies.values()]
        .sort((a, b) => b.Count - a.Count || a.Label.localeCompare(b.Label))
        .slice(0, MAX_TOP_PROVISION_CHIPS);

    const activeProvisionId = params.activeProvisionId?.trim() || null;
    const filtered = activeProvisionId
        ? items.filter((item) => item.ProvisionID === activeProvisionId)
        : items;

    const totalCount =
        typeof params.totalCountOverride === 'number' && Number.isFinite(params.totalCountOverride)
            ? Math.max(0, Math.floor(params.totalCountOverride))
            : items.length;
    const recentCount =
        typeof params.recentCountOverride === 'number' && Number.isFinite(params.recentCountOverride)
            ? Math.max(0, Math.floor(params.recentCountOverride))
            : derivedRecentCount;

    return {
        RecentDays: recentDays,
        TotalCount: totalCount,
        RecentCount: recentCount,
        TopProvisions: topProvisions,
        AllItems: items,
        VisibleItems: filtered.slice(0, maxItems),
    };
}

/**
 * Compiled Angular dashboard widget surfacing recent negotiated contract modifications and top
 * deviated provisions across `home`, `dashboard`, and `desktop-widget` surfaces.
 */
@RegisterClass(BaseDashboardPart, CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS)
@Component({
    selector: 'mjc-contracts-recent-modifications-widget',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MJSurfaceComponent,
        MJSurfaceHeaderDirective,
        MJSurfaceBodyDirective,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
    ],
    template: `
        <mj-surface
            class="crmw-surface"
            [class.crmw-compact]="IsCompactSurface"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            Radius="none"
            [attr.data-surface]="surface"
            [attr.data-size]="sizeClass"
            aria-label="Recent Contract Modifications">
            <header mjSurfaceHeader class="crmw-header">
                <div class="crmw-title-group">
                    <mj-icon Name="info" Size="sm" Tone="info" [Decorative]="true" />
                    <h3 class="crmw-title">Recent Modifications</h3>
                    <mj-badge
                        Tone="info"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [AriaLabel]="Summary.RecentCount + ' modifications in the last ' + Summary.RecentDays + ' days'">
                        {{ Summary.RecentCount }} / {{ Summary.RecentDays }}d
                    </mj-badge>
                </div>
                <div class="crmw-header-actions">
                    @if (ActiveProvisionLabel; as label) {
                        <mj-badge
                            Tone="info"
                            Variant="outline"
                            Size="xs"
                            [Pill]="true"
                            [Interactive]="true"
                            [AriaLabel]="'Clear provision filter: ' + label"
                            (Activated)="ClearProvisionFilter()">
                            {{ label }} ×
                        </mj-badge>
                    }
                    <mj-badge
                        Tone="neutral"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [Interactive]="!IsLoading"
                        AriaLabel="Refresh Recent Modifications"
                        (Activated)="loadContent()">
                        {{ IsLoading ? 'Refreshing…' : 'Refresh' }}
                    </mj-badge>
                </div>
            </header>

            <div mjSurfaceBody class="crmw-body">
                @if (Summary.TopProvisions.length > 0 && !IsCompactSurface) {
                    <div class="crmw-chip-row" role="group" aria-label="Most-modified provisions">
                        @for (prov of Summary.TopProvisions; track prov.ProvisionID) {
                            <mj-badge
                                [Tone]="ActiveProvisionID === prov.ProvisionID ? 'info' : 'neutral'"
                                [Variant]="ActiveProvisionID === prov.ProvisionID ? 'solid' : 'subtle'"
                                Size="xs"
                                [Pill]="true"
                                [Interactive]="true"
                                [AriaLabel]="'Filter by ' + prov.Label + ' (' + prov.Count + ')'"
                                (Activated)="ToggleProvision(prov.ProvisionID)">
                                {{ prov.Label }} · {{ prov.Count }}
                            </mj-badge>
                        }
                    </div>
                }

                @if (IsLoading && Summary.TotalCount === 0) {
                    <mj-surface class="crmw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crmw-state-text">Loading recent modifications…</span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (ErrorMessage) {
                    <mj-surface class="crmw-list-surface" Level="sunken" Padding="sm" Radius="surface" Tone="error">
                        <div mjSurfaceBody>
                            <mj-row Density="sm" Tone="error">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crmw-state-text">{{ ErrorMessage }}</span>
                                <span mjRowTrailing>
                                    <mj-badge
                                        Tone="error"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true"
                                        [Interactive]="true"
                                        AriaLabel="Retry loading recent modifications"
                                        (Activated)="loadContent()">
                                        Retry
                                    </mj-badge>
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (Summary.VisibleItems.length === 0) {
                    <mj-surface class="crmw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="crmw-state-text">
                                    {{ ActiveProvisionID ? 'No modifications match this provision.' : 'No contract modifications recorded yet.' }}
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else {
                    <mj-surface class="crmw-list-surface" Level="sunken" Padding="xs" Radius="surface">
                        <div mjSurfaceBody class="crmw-row-list" role="listbox" aria-label="Recent contract modifications">
                            @for (item of Summary.VisibleItems; track item.ID) {
                                <mj-row
                                    class="crmw-mod-row"
                                    [Density]="IsCompactSurface ? 'xs' : 'sm'"
                                    [Interactive]="true"
                                    ItemRole="option"
                                    Tone="neutral"
                                    (AfterSelect)="OnOpenModification(item.ID)">
                                    <span mjRowLeading aria-hidden="true">
                                        <mj-icon Name="info" Size="sm" Tone="info" [Decorative]="true" />
                                    </span>
                                    <div mjRowContent class="crmw-mod-content">
                                        <span class="crmw-mod-provision">{{ item.ProvisionLabel }}</span>
                                        <span class="crmw-mod-contract">
                                            {{ IsCompactSurface ? item.CompactMetaLine : item.ContractLabel }}
                                        </span>
                                    </div>
                                    <div mjRowTrailing class="crmw-mod-trailing">
                                        <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ item.AgeLabel }}
                                        </mj-badge>
                                    </div>
                                </mj-row>
                            }
                        </div>
                    </mj-surface>
                }

                @if (Summary.TotalCount > 0 && !ErrorMessage) {
                    <p class="crmw-footer-note">
                        {{ Summary.TotalCount }} total deviation{{ Summary.TotalCount === 1 ? '' : 's' }} recorded across standard terms.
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

            .crmw-surface {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                width: 100%;
                min-width: 0;
            }

            .crmw-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--mj-space-2);
                flex-wrap: wrap;
            }

            .crmw-title-group {
                display: flex;
                align-items: center;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .crmw-title {
                margin: 0;
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                line-height: 1.3;
            }

            .crmw-header-actions {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
            }

            .crmw-body {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .crmw-chip-row {
                display: flex;
                flex-wrap: wrap;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .crmw-list-surface {
                width: 100%;
                min-width: 0;
            }

            .crmw-row-list {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .crmw-mod-content {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-0-5);
                min-width: 0;
            }

            .crmw-mod-provision {
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .crmw-mod-contract {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .crmw-mod-trailing {
                flex-shrink: 0;
            }

            .crmw-state-text,
            .crmw-footer-note {
                margin: 0;
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
            }

            @media (max-width: 640px) {
                .crmw-mod-row {
                    flex-wrap: wrap;
                    align-items: flex-start;
                    row-gap: var(--mj-space-1);
                }

                .crmw-mod-provision,
                .crmw-mod-contract {
                    white-space: normal;
                    overflow-wrap: anywhere;
                }
            }
        `,
    ],
})
export class ContractsRecentModificationsWidgetComponent
    extends BaseDashboardPart
    implements ContractsWidgetHostProps, CompiledWidgetComponentInstance
{
    /** Canonical MJ P13 {@link WidgetDiscoveryMetadata} + catalog descriptor. */
    public static readonly WidgetDiscoveryMetadata: ContractsRecentModificationsWidgetDiscoveryMetadata =
        CONTRACTS_RECENT_MODIFICATIONS_WIDGET_METADATA;

    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: ContractsWidgetHostProps | null = null;
    private hasInitialized = false;
    private isDestroyed = false;
    private loadSequence = 0;
    private loadedRows: RecentModificationRow[] = [];
    private loadedTotalCount: number | null = null;
    private loadedRecentCount: number | null = null;

    @Input() public componentRole: 'widget' = 'widget';
    @Input() public surface: ContractsWidgetSurface = 'dashboard';
    @Input() public placementId = '';
    @Input() public sizeClass: ContractsWidgetSizeClass = 'md';
    @Input() public hostContext: ContractsWidgetHostContext = {};
    @Input() public userSettings: Readonly<ContractsWidgetJsonObject> = {};
    @Input() public settingsSchema?: ContractsWidgetSettingsSchema =
        RECENT_MODIFICATIONS_SETTINGS_SCHEMA;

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

    @Input() public MaxItems: number = DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS;
    @Input() public RecentDays: number = DEFAULT_RECENT_MODIFICATIONS_DAYS;
    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<ContractsWidgetJsonObject> =
        new EventEmitter<ContractsWidgetJsonObject>();

    public ActiveProvisionID: string | null = null;
    public Summary: RecentModificationsSummary = BuildRecentModificationsSummary({
        rows: [],
        maxItems: DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
        recentDays: DEFAULT_RECENT_MODIFICATIONS_DAYS,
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
            this.settingsSchema = value.settingsSchema ?? RECENT_MODIFICATIONS_SETTINGS_SCHEMA;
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

    /** True when mounted in a compact host container. */
    public get IsCompactSurface(): boolean {
        return (
            this.surface === 'desktop-widget' ||
            this.surface === 'tray' ||
            this.surface === 'companion' ||
            this.sizeClass === 'sm' ||
            this.hostContext?.isCompact === true
        );
    }

    /** Effective item cap resolved from settings or `@Input() MaxItems`. */
    public get EffectiveMaxItems(): number {
        return this.readNumericSetting(
            'maxItems',
            this.MaxItems,
            DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
            1,
            MAX_RECENT_MODIFICATIONS_ITEMS_CAP,
        );
    }

    /** Effective recent window in days resolved from settings or `@Input() RecentDays`. */
    public get EffectiveRecentDays(): number {
        return this.readNumericSetting(
            'recentDays',
            this.RecentDays,
            DEFAULT_RECENT_MODIFICATIONS_DAYS,
            MIN_RECENT_MODIFICATIONS_DAYS,
            MAX_RECENT_MODIFICATIONS_DAYS,
        );
    }

    /** Human-readable label for the active provision filter chip, or `null` when unfiltered. */
    public get ActiveProvisionLabel(): string | null {
        if (!this.ActiveProvisionID) {
            return null;
        }
        return (
            this.Summary.TopProvisions.find((p) => p.ProvisionID === this.ActiveProvisionID)
                ?.Label ?? null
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

    /** Toggles filtering the modification queue to a specific template provision. */
    public ToggleProvision(provisionId: string): void {
        this.ActiveProvisionID = this.ActiveProvisionID === provisionId ? null : provisionId;
        this.rebuildSummary();
    }

    /** Clears the active provision filter chip. */
    public ClearProvisionFilter(): void {
        if (this.ActiveProvisionID !== null) {
            this.ActiveProvisionID = null;
            this.rebuildSummary();
        }
    }

    /**
     * Loads recent modification rows (narrow projection, no `nvarchar(max)` blobs) plus total
     * and recent-window counts in a single batched `RunViews` request.
     */
    public override async loadContent(): Promise<void> {
        const seq = ++this.loadSequence;
        this.ErrorMessage = null;

        const provider: IMetadataProvider | null = this.ProviderToUse ?? null;
        if (!provider || !this.canReadModifications(provider)) {
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.loadedRecentCount = null;
            this.rebuildSummary();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const batchParams: RunViewParams[] = [
                {
                    EntityName: MJC_ENTITIES.ContractTemplateModification,
                    Fields: [...RECENT_MODIFICATIONS_FIELDS],
                    OrderBy: RECENT_MODIFICATIONS_ORDER,
                    MaxRows: RECENT_MODIFICATIONS_QUERY_LIMIT,
                    ResultType: 'simple',
                },
                {
                    EntityName: MJC_ENTITIES.ContractTemplateModification,
                    ResultType: 'count_only',
                },
                {
                    EntityName: MJC_ENTITIES.ContractTemplateModification,
                    ExtraFilter: BuildRecentModificationsWindowFilter({
                        recentDays: this.EffectiveRecentDays,
                    }),
                    ResultType: 'count_only',
                },
            ];

            const rv = RunView.FromMetadataProvider(provider);
            const results = await rv.RunViews<RecentModificationRow>(batchParams);
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }

            const rowsResult = results?.[0];
            if (!rowsResult || !rowsResult.Success) {
                throw new Error(
                    rowsResult?.ErrorMessage || 'Unable to load recent contract modifications.',
                );
            }

            const totalResult = results?.[1];
            const recentResult = results?.[2];
            this.loadedRows = rowsResult.Results ?? [];
            this.loadedTotalCount =
                totalResult?.Success && typeof totalResult.TotalRowCount === 'number'
                    ? totalResult.TotalRowCount
                    : null;
            this.loadedRecentCount =
                recentResult?.Success && typeof recentResult.TotalRowCount === 'number'
                    ? recentResult.TotalRowCount
                    : null;
            this.rebuildSummary();
        } catch (err) {
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }
            this.ErrorMessage =
                err instanceof Error
                    ? err.message
                    : 'Unable to load recent contract modifications.';
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.loadedRecentCount = null;
            this.rebuildSummary();
        } finally {
            if (!this.isDestroyed && seq === this.loadSequence) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    /** Emits an upward open-record intent for the selected modification row. */
    public OnOpenModification(modificationId: string): void {
        if (!modificationId) {
            return;
        }
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord(
                MJC_ENTITIES.ContractTemplateModification,
                modificationId,
                'view',
            );
            return;
        }
        const request: ContractsWidgetOpenRecordRequest = {
            entityName: MJC_ENTITIES.ContractTemplateModification,
            primaryKey: [{ fieldName: 'ID', value: modificationId }],
            openMode: 'default',
        };
        if (this._widgetHostProps?.onOpenRecord) {
            void this._widgetHostProps.onOpenRecord(request);
            return;
        }
        if (this.navigationService && typeof this.navigationService.OpenEntityRecord === 'function') {
            this.navigationService.OpenEntityRecord(
                MJC_ENTITIES.ContractTemplateModification,
                CompositeKey.FromID(modificationId),
            );
            return;
        }
        void this.onOpenRecord(request);
    }

    private rebuildSummary(): void {
        this.Summary = BuildRecentModificationsSummary({
            rows: this.loadedRows,
            maxItems: this.EffectiveMaxItems,
            recentDays: this.EffectiveRecentDays,
            activeProvisionId: this.ActiveProvisionID,
            totalCountOverride: this.loadedTotalCount,
            recentCountOverride: this.loadedRecentCount,
        });
        this.cdr.markForCheck();
    }

    private canReadModifications(provider: IMetadataProvider): boolean {
        const entities = Array.isArray(provider.Entities) ? provider.Entities : [];
        if (entities.length === 0) {
            return true;
        }
        const entityInfo =
            typeof provider.EntityByName === 'function'
                ? provider.EntityByName(MJC_ENTITIES.ContractTemplateModification)
                : entities.find((e) => e.Name === MJC_ENTITIES.ContractTemplateModification);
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
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'ContractsRecentModificationsWidget')`
 * stays intact in production ESBuild bundles.
 */
export function LoadContractsRecentModificationsWidget(): void {
    void ContractsRecentModificationsWidgetComponent;
}
