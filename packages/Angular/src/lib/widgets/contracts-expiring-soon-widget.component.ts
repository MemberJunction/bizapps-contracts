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
import {
    CONTRACT_WATCH_FIELDS,
    StripMarkdownToPlainTextSingleLine,
    type ContractPrimitiveIcon,
    type ContractWatchRow,
} from '../data/dashboard-primitives';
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

/** Registered `BaseDashboardPart` ClassFactory key for {@link ContractsExpiringSoonWidgetComponent}. */
export const CONTRACTS_EXPIRING_SOON_WIDGET_CLASS = 'ContractsExpiringSoonWidget';

/** Default term-end lookahead window in days. */
export const DEFAULT_EXPIRING_SOON_WINDOW_DAYS = 90;

/** Minimum configurable term-end window in days. */
export const MIN_EXPIRING_SOON_WINDOW_DAYS = 14;

/** Maximum configurable term-end window in days. */
export const MAX_EXPIRING_SOON_WINDOW_DAYS = 365;

/** Default maximum expiring contract rows rendered inside the widget list. */
export const DEFAULT_MAX_EXPIRING_SOON_ITEMS = 6;

/** Upper bound on configurable `maxItems` per-placement setting. */
export const MAX_EXPIRING_SOON_ITEMS_CAP = 20;

/** Maximum rows fetched in the `ResultType: 'simple'` list query. */
export const EXPIRING_SOON_QUERY_LIMIT = 100;

/** Supported surface identifiers declared by {@link ContractsExpiringSoonWidgetComponent}. */
export type ExpiringSoonWidgetSurface = ContractsWidgetSurface | 'mobile';

/** Interactive filter bucket for {@link ContractsExpiringSoonWidgetComponent}. */
export type ExpiringSoonFilterId = 'all' | 'manual' | 'auto-renew' | 'cancellation';

/** View model for one expiring contract `<mj-row>`. */
export interface ExpiringSoonItemViewModel {
    ID: string;
    ContractNumber: string;
    CustomerOrganization: string;
    MetaLine: string;
    CompactMetaLine: string;
    DaysToEnd: number;
    EndLabel: string;
    EndTone: PrimitiveTone;
    RenewalModeLabel: 'Auto-Renew' | 'Manual';
    RenewalModeTone: PrimitiveTone;
    SecondaryBadgeLabel: string | null;
    SecondaryBadgeTone: PrimitiveTone;
    IsAutoRenew: boolean;
    IsInCancellationWindow: boolean;
    RowTone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
}

/** View model for one filterable KPI tile inside the Expiring Soon widget. */
export interface ExpiringSoonTileViewModel {
    Id: ExpiringSoonFilterId;
    Label: string;
    Count: number;
    Tone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
    Hint: string;
}

/** Computed summary rendered by {@link ContractsExpiringSoonWidgetComponent}. */
export interface ExpiringSoonSummary {
    WindowDays: number;
    TotalCount: number;
    ManualCount: number;
    AutoRenewCount: number;
    CancellationCount: number;
    Tiles: readonly ExpiringSoonTileViewModel[];
    AllItems: readonly ExpiringSoonItemViewModel[];
    VisibleItems: readonly ExpiringSoonItemViewModel[];
}

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface ContractsExpiringSoonWidgetDiscoveryMetadata
    extends Omit<WidgetDiscoveryMetadata, 'SupportedSurfaces'> {
    readonly SupportedSurfaces: readonly ExpiringSoonWidgetSurface[];
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: 'Contracts';
    readonly icon: 'fa-solid fa-hourglass-half';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof CONTRACTS_EXPIRING_SOON_WIDGET_CLASS;
    readonly supportedSurfaces: readonly ExpiringSoonWidgetSurface[];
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
    'desktop-widget',
];

const SUPPORTED_SURFACES: readonly ExpiringSoonWidgetSurface[] = [
    'home',
    'dashboard',
    'mobile',
    'desktop-widget',
];

const EXPIRING_SOON_SETTINGS_SCHEMA: ContractsWidgetSettingsSchema = {
    type: 'object',
    title: 'Expiring Soon Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum contracts shown',
            description: 'Caps the number of expiring contracts rendered in the list.',
            minimum: 1,
            maximum: MAX_EXPIRING_SOON_ITEMS_CAP,
            default: DEFAULT_MAX_EXPIRING_SOON_ITEMS,
        },
        windowDays: {
            type: 'integer',
            title: 'Expiry window (days)',
            description: 'Number of days ahead included when scanning contract term end dates.',
            minimum: MIN_EXPIRING_SOON_WINDOW_DAYS,
            maximum: MAX_EXPIRING_SOON_WINDOW_DAYS,
            default: DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
        },
    },
    additionalProperties: false,
};

const BASE_DISCOVERY_METADATA = BuildWidgetDiscoveryFromCompiledClass(
    CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
    {
        Name: 'ContractsExpiringSoon',
        Title: 'Expiring Soon',
        Description:
            'Live contracts reaching term end soon, separated by manual versus auto-renewal and cancellation windows.',
        Icon: 'fa-solid fa-hourglass-half',
        SupportedSurfaces: BASE_WIDGET_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_MAX_EXPIRING_SOON_ITEMS,
                description: 'Maximum number of expiring contracts displayed.',
            },
            {
                name: 'windowDays',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
                description: 'Lookahead window in days for expiring term end dates.',
            },
        ],
        SettingsSchema: EXPIRING_SOON_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link ContractsExpiringSoonWidgetComponent}. */
export const CONTRACTS_EXPIRING_SOON_WIDGET_METADATA: ContractsExpiringSoonWidgetDiscoveryMetadata = {
    ...BASE_DISCOVERY_METADATA,
    SupportedSurfaces: SUPPORTED_SURFACES,
    id: CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
    title: 'Expiring Soon',
    description:
        'Live contracts reaching term end soon, separated by manual versus auto-renewal and cancellation windows.',
    category: 'Contracts',
    icon: 'fa-solid fa-hourglass-half',
    kind: 'compiled-angular',
    classRegistrationKey: CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
    supportedSurfaces: SUPPORTED_SURFACES,
    defaultSizeClass: 'md',
    defaultSpan: {
        colSpan: 6,
        rowSpan: 2,
    },
    sourceApp: CONTRACTS_WIDGET_SOURCE_APP,
};

/** Narrow field projection requested with `ResultType: 'simple'`. */
export const EXPIRING_SOON_FIELDS: readonly (keyof ContractWatchRow)[] = CONTRACT_WATCH_FIELDS;

/** Default sort: soonest term end first. */
export const EXPIRING_SOON_ORDER = 'DaysToEnd ASC, EndDate ASC, ContractNumber ASC';

/**
 * Builds the `ExtraFilter` selecting live contracts whose term ends within `windowDays`.
 */
export function BuildExpiringSoonFilter(options?: {
    windowDays?: number;
    organizationId?: string | null;
}): string {
    const windowDays = ClampBoundedInteger(
        options?.windowDays,
        DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
        MIN_EXPIRING_SOON_WINDOW_DAYS,
        MAX_EXPIRING_SOON_WINDOW_DAYS,
    );
    const clauses: string[] = [
        `State IN ('Active','Executed')`,
        `DaysToEnd IS NOT NULL`,
        `DaysToEnd BETWEEN 0 AND ${windowDays}`,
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
 * Converts a single `ContractWatchRow` into an {@link ExpiringSoonItemViewModel}.
 * Returns `null` when the contract is not live or falls outside `[0, windowDays]`.
 */
export function BuildExpiringSoonItem(
    row: ContractWatchRow,
    windowDays: number = DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
): ExpiringSoonItemViewModel | null {
    if (row.State !== 'Active' && row.State !== 'Executed') {
        return null;
    }
    const boundedWindow = ClampBoundedInteger(
        windowDays,
        DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
        MIN_EXPIRING_SOON_WINDOW_DAYS,
        MAX_EXPIRING_SOON_WINDOW_DAYS,
    );
    const daysToEnd = finiteDayOrNull(row.DaysToEnd);
    if (daysToEnd === null || daysToEnd < 0 || daysToEnd > boundedWindow) {
        return null;
    }

    const contractNumber = StripMarkdownToPlainTextSingleLine(row.ContractNumber) || 'Pending #';
    const customer = StripMarkdownToPlainTextSingleLine(row.CustomerOrganization) || 'Unnamed customer';
    const contractType = StripMarkdownToPlainTextSingleLine(row.ContractType);
    const company = StripMarkdownToPlainTextSingleLine(row.Company);
    const isAutoRenew = row.AutoRenew === true;
    const isInCancellation = row.IsInCancellationWindow === true;

    let endLabel = `${daysToEnd}d left`;
    let endTone: PrimitiveTone = 'info';
    let iconName: ContractPrimitiveIcon = 'chart-line';
    if (daysToEnd === 0) {
        endLabel = 'Ends today';
        endTone = 'error';
        iconName = 'alert-triangle';
    } else if (daysToEnd <= 14) {
        endTone = 'error';
        iconName = 'alert-triangle';
    } else if (daysToEnd <= 30) {
        endTone = 'warning';
        iconName = 'activity';
    } else if (isAutoRenew) {
        endTone = 'success';
        iconName = 'check';
    }

    let secondaryBadgeLabel: string | null = null;
    let secondaryBadgeTone: PrimitiveTone = 'neutral';
    if (isInCancellation) {
        secondaryBadgeLabel = 'Cancel Window';
        secondaryBadgeTone = 'warning';
    } else if (row.PredictedRenewalRiskBand === 'Critical' || row.PredictedRenewalRiskBand === 'High') {
        secondaryBadgeLabel = `${row.PredictedRenewalRiskBand} Risk`;
        secondaryBadgeTone = 'error';
    } else if (row.HasModifications) {
        secondaryBadgeLabel = 'Special Terms';
        secondaryBadgeTone = 'info';
    }

    const metaParts: string[] = [];
    if (company) metaParts.push(company);
    if (contractType) metaParts.push(contractType);
    if (typeof row.AnnualIncreasePercent === 'number' && Number.isFinite(row.AnnualIncreasePercent) && row.AnnualIncreasePercent > 0) {
        metaParts.push(`${row.AnnualIncreasePercent}% uplift`);
    }

    const compactMetaParts: string[] = [contractNumber];
    if (contractType) {
        compactMetaParts.push(contractType);
    }

    const rowTone: PrimitiveTone =
        endTone === 'error' || secondaryBadgeTone === 'error'
            ? 'error'
            : endTone === 'warning' || secondaryBadgeTone === 'warning'
              ? 'warning'
              : isAutoRenew
                ? 'success'
                : 'neutral';

    return {
        ID: row.ID,
        ContractNumber: contractNumber,
        CustomerOrganization: customer,
        MetaLine: metaParts.join(' · ') || 'Term ending soon',
        CompactMetaLine: compactMetaParts.join(' · '),
        DaysToEnd: daysToEnd,
        EndLabel: endLabel,
        EndTone: endTone,
        RenewalModeLabel: isAutoRenew ? 'Auto-Renew' : 'Manual',
        RenewalModeTone: isAutoRenew ? 'success' : 'warning',
        SecondaryBadgeLabel: secondaryBadgeLabel,
        SecondaryBadgeTone: secondaryBadgeTone,
        IsAutoRenew: isAutoRenew,
        IsInCancellationWindow: isInCancellation,
        RowTone: rowTone,
        IconName: iconName,
    };
}

/**
 * Pure deterministic builder computing filter counts and sorted expiring contract rows for
 * {@link ContractsExpiringSoonWidgetComponent}.
 */
export function BuildExpiringSoonSummary(params: {
    rows: readonly ContractWatchRow[];
    windowDays?: number;
    maxItems?: number;
    activeFilter?: ExpiringSoonFilterId;
    totalCountOverride?: number | null;
}): ExpiringSoonSummary {
    const windowDays = ClampBoundedInteger(
        params.windowDays,
        DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
        MIN_EXPIRING_SOON_WINDOW_DAYS,
        MAX_EXPIRING_SOON_WINDOW_DAYS,
    );
    const maxItems = ClampBoundedInteger(
        params.maxItems,
        DEFAULT_MAX_EXPIRING_SOON_ITEMS,
        1,
        MAX_EXPIRING_SOON_ITEMS_CAP,
    );

    const items: ExpiringSoonItemViewModel[] = [];
    let manualCount = 0;
    let autoRenewCount = 0;
    let cancellationCount = 0;

    for (const row of params.rows) {
        const item = BuildExpiringSoonItem(row, windowDays);
        if (!item) {
            continue;
        }
        if (item.IsAutoRenew) {
            autoRenewCount += 1;
        } else {
            manualCount += 1;
        }
        if (item.IsInCancellationWindow) {
            cancellationCount += 1;
        }
        items.push(item);
    }

    items.sort((a, b) => a.DaysToEnd - b.DaysToEnd || a.ContractNumber.localeCompare(b.ContractNumber));

    const totalCount =
        typeof params.totalCountOverride === 'number' && Number.isFinite(params.totalCountOverride)
            ? Math.max(0, Math.floor(params.totalCountOverride))
            : items.length;

    const activeFilter = params.activeFilter ?? 'all';
    const filtered = items.filter((item) => {
        if (activeFilter === 'manual') return !item.IsAutoRenew;
        if (activeFilter === 'auto-renew') return item.IsAutoRenew;
        if (activeFilter === 'cancellation') return item.IsInCancellationWindow;
        return true;
    });

    const tiles: ExpiringSoonTileViewModel[] = [
        {
            Id: 'all',
            Label: `Next ${windowDays}d`,
            Count: totalCount,
            Tone: totalCount > 0 ? 'info' : 'neutral',
            IconName: 'chart-line',
            Hint: `All live contracts expiring within ${windowDays} days`,
        },
        {
            Id: 'manual',
            Label: 'Manual',
            Count: manualCount,
            Tone: manualCount > 0 ? 'warning' : 'neutral',
            IconName: 'alert-triangle',
            Hint: 'Contracts that require explicit renewal action before term end',
        },
        {
            Id: 'auto-renew',
            Label: 'Auto-Renew',
            Count: autoRenewCount,
            Tone: autoRenewCount > 0 ? 'success' : 'neutral',
            IconName: 'check',
            Hint: 'Contracts configured to renew automatically',
        },
        {
            Id: 'cancellation',
            Label: 'Cancel Window',
            Count: cancellationCount,
            Tone: cancellationCount > 0 ? 'error' : 'neutral',
            IconName: 'activity',
            Hint: 'Contracts currently inside their cancellation window',
        },
    ];

    return {
        WindowDays: windowDays,
        TotalCount: totalCount,
        ManualCount: manualCount,
        AutoRenewCount: autoRenewCount,
        CancellationCount: cancellationCount,
        Tiles: tiles,
        AllItems: items,
        VisibleItems: filtered.slice(0, maxItems),
    };
}

/**
 * Compiled Angular dashboard widget listing live contracts reaching term end soon across `home`,
 * `dashboard`, `mobile`, and `desktop-widget` surfaces using `@memberjunction/ui-primitives-core/angular`.
 */
@RegisterClass(BaseDashboardPart, CONTRACTS_EXPIRING_SOON_WIDGET_CLASS)
@Component({
    selector: 'mjc-contracts-expiring-soon-widget',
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
            class="cesw-surface"
            [class.cesw-compact]="IsCompactSurface"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            Radius="none"
            [attr.data-surface]="surface"
            [attr.data-size]="sizeClass"
            aria-label="Expiring Soon Contracts">
            <header mjSurfaceHeader class="cesw-header">
                <div class="cesw-title-group">
                    <mj-icon Name="alert-triangle" Size="sm" Tone="warning" [Decorative]="true" />
                    <h3 class="cesw-title">Expiring Soon</h3>
                    <mj-badge
                        [Tone]="Summary.ManualCount > 0 ? 'warning' : 'info'"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [AriaLabel]="Summary.TotalCount + ' contracts expiring within ' + Summary.WindowDays + ' days'">
                        {{ Summary.TotalCount }}
                    </mj-badge>
                </div>
                <div class="cesw-header-actions">
                    @if (ActiveFilter !== 'all') {
                        <mj-badge
                            Tone="info"
                            Variant="outline"
                            Size="xs"
                            [Pill]="true"
                            [Interactive]="true"
                            [AriaLabel]="'Clear filter: ' + ActiveFilterLabel"
                            (Activated)="SetFilter('all')">
                            {{ ActiveFilterLabel }} ×
                        </mj-badge>
                    }
                    <mj-badge
                        Tone="neutral"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [Interactive]="!IsLoading"
                        AriaLabel="Refresh Expiring Soon"
                        (Activated)="loadContent()">
                        {{ IsLoading ? 'Refreshing…' : 'Refresh' }}
                    </mj-badge>
                </div>
            </header>

            <div mjSurfaceBody class="cesw-body">
                <div class="cesw-kpi-grid" role="group" aria-label="Expiring contract categories">
                    @for (tile of Summary.Tiles; track tile.Id) {
                        <mj-stat-tile
                            class="cesw-kpi-tile"
                            [Label]="tile.Label"
                            [Value]="tile.Count"
                            [IconName]="tile.IconName"
                            [IconTone]="tile.Tone"
                            [Tone]="tile.Tone"
                            [Interactive]="true"
                            [Selected]="ActiveFilter === tile.Id"
                            [AriaLabel]="tile.Hint + ': ' + tile.Count"
                            [Size]="IsCompactSurface ? 'xs' : 'sm'"
                            Level="elevated"
                            Elevation="sm"
                            (AfterActivate)="ToggleFilter(tile.Id)" />
                    }
                </div>

                @if (IsLoading && Summary.TotalCount === 0) {
                    <mj-surface class="cesw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cesw-state-text">Loading expiring contracts…</span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (ErrorMessage) {
                    <mj-surface class="cesw-list-surface" Level="sunken" Padding="sm" Radius="surface" Tone="error">
                        <div mjSurfaceBody>
                            <mj-row Density="sm" Tone="error">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cesw-state-text">{{ ErrorMessage }}</span>
                                <span mjRowTrailing>
                                    <mj-badge
                                        Tone="error"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true"
                                        [Interactive]="true"
                                        AriaLabel="Retry loading expiring contracts"
                                        (Activated)="loadContent()">
                                        Retry
                                    </mj-badge>
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (Summary.VisibleItems.length === 0) {
                    <mj-surface class="cesw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cesw-state-text">
                                    {{ ActiveFilter === 'all' ? 'No contracts expiring in this window.' : 'No expiring contracts match this filter.' }}
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else {
                    <mj-surface class="cesw-list-surface" Level="sunken" Padding="xs" Radius="surface">
                        <div mjSurfaceBody class="cesw-row-list" role="listbox" aria-label="Expiring contracts">
                            @for (item of Summary.VisibleItems; track item.ID) {
                                <mj-row
                                    class="cesw-contract-row"
                                    [Density]="IsCompactSurface ? 'xs' : 'sm'"
                                    [Interactive]="true"
                                    ItemRole="option"
                                    [Tone]="item.RowTone"
                                    (AfterSelect)="OnOpenContract(item.ID)">
                                    <span mjRowLeading aria-hidden="true">
                                        <mj-icon
                                            [Name]="item.IconName"
                                            Size="sm"
                                            [Tone]="item.EndTone"
                                            [Decorative]="true" />
                                    </span>
                                    <div mjRowContent class="cesw-contract-content">
                                        <div class="cesw-contract-heading">
                                            <span class="cesw-contract-customer">{{ item.CustomerOrganization }}</span>
                                            @if (!IsCompactSurface) {
                                                <span class="cesw-contract-num">{{ item.ContractNumber }}</span>
                                            }
                                        </div>
                                        <span class="cesw-contract-meta">
                                            {{ IsCompactSurface ? item.CompactMetaLine : item.MetaLine }}
                                        </span>
                                    </div>
                                    <div mjRowTrailing class="cesw-contract-badges">
                                        <mj-badge
                                            [Tone]="item.EndTone"
                                            Variant="subtle"
                                            Size="xs"
                                            [Pill]="true">
                                            {{ item.EndLabel }}
                                        </mj-badge>
                                        @if (!IsCompactSurface) {
                                            <mj-badge
                                                [Tone]="item.RenewalModeTone"
                                                Variant="outline"
                                                Size="xs"
                                                [Pill]="true">
                                                {{ item.RenewalModeLabel }}
                                            </mj-badge>
                                        }
                                        @if (!IsCompactSurface && item.SecondaryBadgeLabel) {
                                            <mj-badge
                                                [Tone]="item.SecondaryBadgeTone"
                                                Variant="outline"
                                                Size="xs"
                                                [Pill]="true">
                                                {{ item.SecondaryBadgeLabel }}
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

            .cesw-surface {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                width: 100%;
                min-width: 0;
            }

            .cesw-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--mj-space-2);
                flex-wrap: wrap;
            }

            .cesw-title-group {
                display: flex;
                align-items: center;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cesw-title {
                margin: 0;
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                line-height: 1.3;
            }

            .cesw-header-actions {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
            }

            .cesw-body {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-3);
                min-width: 0;
            }

            .cesw-kpi-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cesw-compact .cesw-kpi-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .cesw-list-surface {
                width: 100%;
                min-width: 0;
            }

            .cesw-row-list {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .cesw-contract-content {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-0-5);
                min-width: 0;
            }

            .cesw-contract-heading {
                display: flex;
                align-items: baseline;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cesw-contract-customer {
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cesw-contract-num {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                white-space: nowrap;
                flex-shrink: 0;
            }

            .cesw-contract-meta {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cesw-contract-badges {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
                justify-content: flex-end;
                flex-shrink: 0;
            }

            .cesw-state-text {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
            }

            @media (max-width: 640px) {
                .cesw-contract-row {
                    flex-wrap: wrap;
                    align-items: flex-start;
                    row-gap: var(--mj-space-2);
                }

                .cesw-contract-content {
                    flex: 1 1 calc(100% - 2rem);
                    min-width: 0;
                }

                .cesw-contract-heading {
                    flex-wrap: wrap;
                    gap: var(--mj-space-1) var(--mj-space-2);
                }

                .cesw-contract-customer,
                .cesw-contract-meta {
                    white-space: normal;
                    overflow-wrap: anywhere;
                }

                .cesw-contract-badges {
                    flex: 1 1 100%;
                    flex-shrink: 1;
                    max-width: 100%;
                    justify-content: flex-start;
                    padding-left: calc(1rem + var(--mj-space-3));
                }
            }

            @media (max-width: 380px) {
                .cesw-compact .cesw-kpi-grid {
                    grid-template-columns: 1fr;
                }
            }
        `,
    ],
})
export class ContractsExpiringSoonWidgetComponent
    extends BaseDashboardPart
    implements ContractsWidgetHostProps, CompiledWidgetComponentInstance
{
    /** Canonical MJ P13 {@link WidgetDiscoveryMetadata} + catalog descriptor. */
    public static readonly WidgetDiscoveryMetadata: ContractsExpiringSoonWidgetDiscoveryMetadata =
        CONTRACTS_EXPIRING_SOON_WIDGET_METADATA;

    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: ContractsWidgetHostProps | null = null;
    private hasInitialized = false;
    private isDestroyed = false;
    private loadSequence = 0;
    private loadedRows: ContractWatchRow[] = [];
    private loadedTotalCount: number | null = null;

    @Input() public componentRole: 'widget' = 'widget';
    @Input() public surface: ContractsWidgetSurface = 'dashboard';
    @Input() public placementId = '';
    @Input() public sizeClass: ContractsWidgetSizeClass = 'md';
    @Input() public hostContext: ContractsWidgetHostContext = {};
    @Input() public userSettings: Readonly<ContractsWidgetJsonObject> = {};
    @Input() public settingsSchema?: ContractsWidgetSettingsSchema =
        EXPIRING_SOON_SETTINGS_SCHEMA;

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

    @Input() public MaxItems: number = DEFAULT_MAX_EXPIRING_SOON_ITEMS;
    @Input() public WindowDays: number = DEFAULT_EXPIRING_SOON_WINDOW_DAYS;
    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<ContractsWidgetJsonObject> =
        new EventEmitter<ContractsWidgetJsonObject>();

    public ActiveFilter: ExpiringSoonFilterId = 'all';
    public Summary: ExpiringSoonSummary = BuildExpiringSoonSummary({
        rows: [],
        windowDays: DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
        maxItems: DEFAULT_MAX_EXPIRING_SOON_ITEMS,
        activeFilter: 'all',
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
            this.settingsSchema = value.settingsSchema ?? EXPIRING_SOON_SETTINGS_SCHEMA;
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

    /** Effective item cap resolved from settings or `@Input() MaxItems`. */
    public get EffectiveMaxItems(): number {
        return this.readNumericSetting(
            'maxItems',
            this.MaxItems,
            DEFAULT_MAX_EXPIRING_SOON_ITEMS,
            1,
            MAX_EXPIRING_SOON_ITEMS_CAP,
        );
    }

    /** Effective term-end lookahead window resolved from settings or `@Input() WindowDays`. */
    public get EffectiveWindowDays(): number {
        return this.readNumericSetting(
            'windowDays',
            this.WindowDays,
            DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
            MIN_EXPIRING_SOON_WINDOW_DAYS,
            MAX_EXPIRING_SOON_WINDOW_DAYS,
        );
    }

    /** Human-readable label for the active filter badge. */
    public get ActiveFilterLabel(): string {
        return this.Summary.Tiles.find((t) => t.Id === this.ActiveFilter)?.Label ?? 'All';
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

    /** Sets the active renewal/cancellation filter bucket explicitly. */
    public SetFilter(filterId: ExpiringSoonFilterId): void {
        if (this.ActiveFilter !== filterId) {
            this.ActiveFilter = filterId;
            this.rebuildSummary();
        }
    }

    /** Toggles a filter tile back to `'all'` when re-selected. */
    public ToggleFilter(filterId: ExpiringSoonFilterId): void {
        this.SetFilter(this.ActiveFilter === filterId ? 'all' : filterId);
    }

    /**
     * Loads expiring contract rows and the exact total expiring count in a single batched
     * `RunViews` call (`ResultType: 'simple'` + `ResultType: 'count_only'`).
     */
    public override async loadContent(): Promise<void> {
        const seq = ++this.loadSequence;
        this.ErrorMessage = null;

        const provider: IMetadataProvider | null = this.ProviderToUse ?? null;
        if (!provider || !this.canReadContracts(provider)) {
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.rebuildSummary();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const filter = BuildExpiringSoonFilter({
                windowDays: this.EffectiveWindowDays,
                organizationId: this.hostContext?.organizationId ?? null,
            });
            const batchParams: RunViewParams[] = [
                {
                    EntityName: MJC_ENTITIES.Contract,
                    Fields: [...EXPIRING_SOON_FIELDS],
                    ExtraFilter: filter,
                    OrderBy: EXPIRING_SOON_ORDER,
                    MaxRows: EXPIRING_SOON_QUERY_LIMIT,
                    ResultType: 'simple',
                },
                {
                    EntityName: MJC_ENTITIES.Contract,
                    ExtraFilter: filter,
                    ResultType: 'count_only',
                },
            ];

            const rv = RunView.FromMetadataProvider(provider);
            const results = await rv.RunViews<ContractWatchRow>(batchParams);
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }

            const rowsResult = results?.[0];
            if (!rowsResult || !rowsResult.Success) {
                throw new Error(rowsResult?.ErrorMessage || 'Unable to load expiring contracts.');
            }

            const countResult = results?.[1];
            this.loadedRows = rowsResult.Results ?? [];
            this.loadedTotalCount =
                countResult?.Success && typeof countResult.TotalRowCount === 'number'
                    ? countResult.TotalRowCount
                    : null;
            this.rebuildSummary();
        } catch (err) {
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load expiring contracts.';
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.rebuildSummary();
        } finally {
            if (!this.isDestroyed && seq === this.loadSequence) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    /** Emits an upward open-record intent for the selected expiring contract row. */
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
        this.Summary = BuildExpiringSoonSummary({
            rows: this.loadedRows,
            windowDays: this.EffectiveWindowDays,
            maxItems: this.EffectiveMaxItems,
            activeFilter: this.ActiveFilter,
            totalCountOverride: this.loadedTotalCount,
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
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'ContractsExpiringSoonWidget')`
 * stays intact in production ESBuild bundles.
 */
export function LoadContractsExpiringSoonWidget(): void {
    void ContractsExpiringSoonWidgetComponent;
}
