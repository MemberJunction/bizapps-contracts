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
import type { mjBizAppsContractsContractEntity } from '@mj-biz-apps/contracts-entities';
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
import { BUSINESS_TODAY_SQL } from '../data/business-day';
import {
    StripMarkdownToPlainTextSingleLine,
    type ContractPrimitiveIcon,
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

/** Registered `BaseDashboardPart` ClassFactory key for {@link ContractsPendingSignaturesWidgetComponent}. */
export const CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS = 'ContractsPendingSignaturesWidget';

/** Default maximum awaiting-signer rows rendered inside the widget list. */
export const DEFAULT_MAX_PENDING_SIGNATURES_ITEMS = 6;

/** Upper bound on configurable `maxItems` per-placement setting. */
export const MAX_PENDING_SIGNATURES_ITEMS_CAP = 20;

/** Default age in days after which an unsigned draft with no effective date becomes overdue. */
export const DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS = 14;

/** Minimum configurable overdue threshold in days. */
export const MIN_PENDING_SIGNATURE_OVERDUE_DAYS = 1;

/** Maximum configurable overdue threshold in days. */
export const MAX_PENDING_SIGNATURE_OVERDUE_DAYS = 90;

/** Maximum rows fetched in the `ResultType: 'simple'` list query of the batched `RunViews` call. */
export const PENDING_SIGNATURES_QUERY_LIMIT = 100;

/** Supported surface identifiers declared by {@link ContractsPendingSignaturesWidgetComponent}. */
export type PendingSignaturesWidgetSurface = ContractsWidgetSurface | 'mobile';

/** Urgency bucket assigned to each contract awaiting signature. */
export type PendingSignatureUrgency = 'overdue' | 'due-soon' | 'awaiting';

/** Narrow projection of `vwContracts` requested with `ResultType: 'simple'`. */
export interface PendingSignatureRow {
    ID: mjBizAppsContractsContractEntity['ID'];
    ContractNumber: mjBizAppsContractsContractEntity['ContractNumber'];
    CustomerOrganization: mjBizAppsContractsContractEntity['CustomerOrganization'];
    Company: mjBizAppsContractsContractEntity['Company'];
    ContractType: mjBizAppsContractsContractEntity['ContractType'];
    PrimaryContactPerson: mjBizAppsContractsContractEntity['PrimaryContactPerson'];
    PrimaryContactPersonID: mjBizAppsContractsContractEntity['PrimaryContactPersonID'];
    State: mjBizAppsContractsContractEntity['State'];
    EffectiveDate: mjBizAppsContractsContractEntity['EffectiveDate'] | string;
    EndDate: mjBizAppsContractsContractEntity['EndDate'] | string;
    ExecutedDate: mjBizAppsContractsContractEntity['ExecutedDate'] | string;
    SigningProviderURL: mjBizAppsContractsContractEntity['SigningProviderURL'];
    IsAwaitingDocument: mjBizAppsContractsContractEntity['IsAwaitingDocument'];
    __mj_CreatedAt?: mjBizAppsContractsContractEntity['__mj_CreatedAt'] | string;
}

/** Resolved status classification for one pending signature row. */
export interface PendingSignatureStatusResolution {
    Urgency: PendingSignatureUrgency;
    IsOverdue: boolean;
    OverdueByDays: number;
    SortRank: number;
    StatusLabel: string;
    StatusTone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
}

/** View model for one awaiting-signer `<mj-row>` inside the Pending Signatures widget. */
export interface PendingSignatureItemViewModel {
    ID: string;
    ContractNumber: string;
    SignerName: string;
    PrimaryContactPersonID: string | null;
    CustomerOrganization: string;
    ContractType: string;
    MetaLine: string;
    CompactMetaLine: string;
    Urgency: PendingSignatureUrgency;
    IsOverdue: boolean;
    OverdueByDays: number;
    SortRank: number;
    StatusLabel: string;
    StatusTone: PrimitiveTone;
    SecondaryBadgeLabel: string | null;
    SecondaryBadgeTone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
    RowTone: PrimitiveTone;
    HasSigningLink: boolean;
}

/** Computed summary across pending and overdue signature counts and visible rows. */
export interface PendingSignaturesSummary {
    OverdueDaysThreshold: number;
    TotalCount: number;
    OverdueCount: number;
    DueSoonCount: number;
    AllItems: readonly PendingSignatureItemViewModel[];
    VisibleItems: readonly PendingSignatureItemViewModel[];
}

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface ContractsPendingSignaturesWidgetDiscoveryMetadata  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
    extends Omit<WidgetDiscoveryMetadata, 'SupportedSurfaces'> {
    readonly SupportedSurfaces: readonly PendingSignaturesWidgetSurface[];
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: 'Contracts';
    readonly icon: 'fa-solid fa-file-signature';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS;
    readonly supportedSurfaces: readonly PendingSignaturesWidgetSurface[];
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

const SUPPORTED_SURFACES: readonly PendingSignaturesWidgetSurface[] = [
    'home',
    'dashboard',
    'mobile',
    'tray',
];

const PENDING_SIGNATURES_SETTINGS_SCHEMA: ContractsWidgetSettingsSchema = {
    type: 'object',
    title: 'Pending Signatures Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum signers shown',
            description: 'Caps the number of awaiting-signature contracts rendered in the list.',
            minimum: 1,
            maximum: MAX_PENDING_SIGNATURES_ITEMS_CAP,
            default: DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
        },
        overdueDays: {
            type: 'integer',
            title: 'Overdue threshold (days)',
            description:
                'Age in days after which an unsigned draft with no effective date is marked overdue.',
            minimum: MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
            maximum: MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
            default: DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
        },
    },
    additionalProperties: false,
};

const BASE_DISCOVERY_METADATA = BuildWidgetDiscoveryFromCompiledClass(
    CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
    {
        Name: 'ContractsPendingSignatures',
        Title: 'Pending Signatures',
        Description:
            'Contracts awaiting counterparty or internal signature, highlighting overdue signers.',
        Icon: 'fa-solid fa-file-signature',
        SupportedSurfaces: BASE_WIDGET_SURFACES,
        DefaultSizeClass: 'sm',
        DefaultColSpan: 4,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
                description: 'Maximum number of awaiting-signature rows displayed.',
            },
            {
                name: 'overdueDays',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
                description: 'Days before an unsigned draft without an effective date is overdue.',
            },
        ],
        SettingsSchema: PENDING_SIGNATURES_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link ContractsPendingSignaturesWidgetComponent}. */
export const CONTRACTS_PENDING_SIGNATURES_WIDGET_METADATA: ContractsPendingSignaturesWidgetDiscoveryMetadata =
    {
        ...BASE_DISCOVERY_METADATA,
        SupportedSurfaces: SUPPORTED_SURFACES,
        id: CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
        title: 'Pending Signatures',
        description:
            'Contracts awaiting counterparty or internal signature, highlighting overdue signers.',
        category: 'Contracts',
        icon: 'fa-solid fa-file-signature',
        kind: 'compiled-angular',
        classRegistrationKey: CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
        supportedSurfaces: SUPPORTED_SURFACES,
        defaultSizeClass: 'sm',
        defaultSpan: {
            colSpan: 4,
            rowSpan: 2,
        },
        sourceApp: CONTRACTS_WIDGET_SOURCE_APP,
    };

/** Narrow field projection requested with `ResultType: 'simple'`. */
export const PENDING_SIGNATURES_FIELDS: ReadonlyArray<keyof PendingSignatureRow> = [
    'ID',
    'ContractNumber',
    'CustomerOrganization',
    'Company',
    'ContractType',
    'PrimaryContactPerson',
    'PrimaryContactPersonID',
    'State',
    'EffectiveDate',
    'EndDate',
    'ExecutedDate',
    'SigningProviderURL',
    'IsAwaitingDocument',
    '__mj_CreatedAt',
];

/** Default urgency sort: earliest effective date (nulls last), then oldest created contract first. */
export const PENDING_SIGNATURES_ORDER =
    'CASE WHEN EffectiveDate IS NULL THEN 1 ELSE 0 END, EffectiveDate ASC, __mj_CreatedAt ASC';

const MS_PER_DAY = 86_400_000;

/**
 * Builds the `ExtraFilter` selecting live/draft contracts that have not yet been executed and
 * expect a signature or executed document.
 */
export function BuildPendingSignaturesFilter(options?: {
    organizationId?: string | null;
}): string {
    const clauses: string[] = [
        `State IN ('Draft','Active','Executed')`,
        `ExecutedDate IS NULL`,
        `(IsAwaitingDocument = 1 OR SigningProviderURL IS NOT NULL OR State = 'Draft')`,
    ];
    const orgId = options?.organizationId?.trim() ?? '';
    if (orgId && IsValidUUID(orgId)) {
        clauses.push(`CustomerOrganizationID = '${orgId}'`);
    }
    return clauses.join(' AND ');
}

/**
 * Builds the companion `ExtraFilter` counting overdue pending signatures in the same batched
 * `RunViews` roundtrip using the business calendar day (`BUSINESS_TODAY_SQL`).
 */
export function BuildOverduePendingSignaturesFilter(options?: {
    organizationId?: string | null;
    overdueDays?: number;
}): string {
    const overdueDays = ClampBoundedInteger(
        options?.overdueDays,
        DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
        MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
        MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
    );
    const base = BuildPendingSignaturesFilter(options);
    return (
        `${base} AND (` +
        `(EffectiveDate IS NOT NULL AND EffectiveDate < ${BUSINESS_TODAY_SQL}) OR ` +
        `(EffectiveDate IS NULL AND DATEDIFF(day, CAST(__mj_CreatedAt AS date), ${BUSINESS_TODAY_SQL}) >= ${overdueDays})` +
        `)`
    );
}

function toUtcDayNumber(value: Date | string | null | undefined): number | null {
    if (value == null) {
        return null;
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) {
            return null;
        }
        const isoPrefix = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
        if (isoPrefix) {
            const year = Number(isoPrefix[1]);
            const month = Number(isoPrefix[2]);
            const day = Number(isoPrefix[3]);
            return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
        }
        const parsed = new Date(trimmed);
        if (Number.isNaN(parsed.getTime())) {
            return null;
        }
        return Math.floor(
            Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()) /
                MS_PER_DAY,
        );
    }
    if (Number.isNaN(value.getTime())) {
        return null;
    }
    return Math.floor(
        Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()) / MS_PER_DAY,
    );
}

/**
 * Resolves whether a contract row is awaiting signature and classifies its overdue boundary.
 * Returns `null` when the contract is already signed (`ExecutedDate` set), closed, or does not
 * expect a signature.
 */
export function ResolvePendingSignatureStatus(
    row: PendingSignatureRow,
    options?: {
        referenceDate?: Date;
        overdueDays?: number;
    },
): PendingSignatureStatusResolution | null {
    if (row.ExecutedDate !== null && row.ExecutedDate !== undefined) {
        if (typeof row.ExecutedDate !== 'string' || row.ExecutedDate.trim().length > 0) {
            return null;
        }
    }

    if (row.State === 'Terminated' || row.State === 'Superseded' || row.State === 'Expired') {
        return null;
    }

    const hasSigningUrl = Boolean(row.SigningProviderURL && row.SigningProviderURL.trim().length > 0);
    if (row.State !== 'Draft' && row.IsAwaitingDocument !== true && !hasSigningUrl) {
        return null;
    }

    const overdueThreshold = ClampBoundedInteger(
        options?.overdueDays,
        DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
        MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
        MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
    );
    const todayDay = toUtcDayNumber(options?.referenceDate ?? new Date());
    const effectiveDay = toUtcDayNumber(row.EffectiveDate);
    const createdDay = toUtcDayNumber(row.__mj_CreatedAt);

    if (effectiveDay !== null && todayDay !== null) {
        const daysPastEffective = todayDay - effectiveDay;
        if (daysPastEffective > 0) {
            return {
                Urgency: 'overdue',
                IsOverdue: true,
                OverdueByDays: daysPastEffective,
                SortRank: -10_000 - daysPastEffective,
                StatusLabel: `${daysPastEffective}d overdue`,
                StatusTone: 'error',
                IconName: 'alert-triangle',
            };
        }
        if (daysPastEffective === 0) {
            return {
                Urgency: 'due-soon',
                IsOverdue: false,
                OverdueByDays: 0,
                SortRank: 0,
                StatusLabel: 'Due today',
                StatusTone: 'warning',
                IconName: 'activity',
            };
        }
        const daysUntilEffective = -daysPastEffective;
        if (daysUntilEffective <= 7) {
            return {
                Urgency: 'due-soon',
                IsOverdue: false,
                OverdueByDays: 0,
                SortRank: daysUntilEffective,
                StatusLabel: `Due in ${daysUntilEffective}d`,
                StatusTone: 'warning',
                IconName: 'activity',
            };
        }
        return {
            Urgency: 'awaiting',
            IsOverdue: false,
            OverdueByDays: 0,
            SortRank: daysUntilEffective,
            StatusLabel: 'Awaiting',
            StatusTone: 'info',
            IconName: 'user',
        };
    }

    if (createdDay !== null && todayDay !== null) {
        const ageDays = Math.max(0, todayDay - createdDay);
        if (ageDays >= overdueThreshold) {
            const overdueBy = ageDays - overdueThreshold + 1;
            return {
                Urgency: 'overdue',
                IsOverdue: true,
                OverdueByDays: overdueBy,
                SortRank: -5_000 - ageDays,
                StatusLabel: 'Overdue',
                StatusTone: 'error',
                IconName: 'alert-triangle',
            };
        }
        return {
            Urgency: 'awaiting',
            IsOverdue: false,
            OverdueByDays: 0,
            SortRank: 10_000 + (overdueThreshold - ageDays),
            StatusLabel: ageDays === 0 ? 'Pending today' : `Waiting ${ageDays}d`,
            StatusTone: ageDays >= Math.floor(overdueThreshold / 2) ? 'warning' : 'info',
            IconName: ageDays >= Math.floor(overdueThreshold / 2) ? 'activity' : 'user',
        };
    }

    if (row.State === 'Active') {
        return {
            Urgency: 'overdue',
            IsOverdue: true,
            OverdueByDays: 1,
            SortRank: -1_000,
            StatusLabel: 'Overdue',
            StatusTone: 'error',
            IconName: 'alert-triangle',
        };
    }

    return {
        Urgency: 'awaiting',
        IsOverdue: false,
        OverdueByDays: 0,
        SortRank: 20_000,
        StatusLabel: 'Awaiting',
        StatusTone: 'info',
        IconName: 'user',
    };
}

/**
 * Converts a single `PendingSignatureRow` into a strongly-typed `<mj-row>` view model.
 */
export function BuildPendingSignatureItem(
    row: PendingSignatureRow,
    status: PendingSignatureStatusResolution,
): PendingSignatureItemViewModel {
    const contractNumber = StripMarkdownToPlainTextSingleLine(row.ContractNumber) || 'Draft';
    const customer = StripMarkdownToPlainTextSingleLine(row.CustomerOrganization) || 'Unnamed customer';
    const contractType = StripMarkdownToPlainTextSingleLine(row.ContractType);
    const contactPerson = StripMarkdownToPlainTextSingleLine(row.PrimaryContactPerson);
    const signerName = contactPerson || customer;
    const hasSigningLink = Boolean(row.SigningProviderURL && row.SigningProviderURL.trim().length > 0);

    const metaParts: string[] = [];
    if (contactPerson) {
        metaParts.push(customer);
    }
    if (contractType) {
        metaParts.push(contractType);
    }
    if (hasSigningLink) {
        metaParts.push('E-sign sent');
    } else if (row.State === 'Active') {
        metaParts.push('In force unsigned');
    }

    const compactMetaParts: string[] = [contractNumber];
    if (contactPerson && customer) {
        compactMetaParts.push(customer);
    } else if (contractType) {
        compactMetaParts.push(contractType);
    }

    let secondaryBadgeLabel: string | null = null;
    let secondaryBadgeTone: PrimitiveTone = 'neutral';
    if (hasSigningLink) {
        secondaryBadgeLabel = 'E-Sign';
        secondaryBadgeTone = 'info';
    } else if (row.IsAwaitingDocument === true) {
        secondaryBadgeLabel = 'Needs Paper';
        secondaryBadgeTone = 'warning';
    }

    const rowTone: PrimitiveTone = status.IsOverdue
        ? 'error'
        : status.Urgency === 'due-soon'
          ? 'warning'
          : 'neutral';

    return {
        ID: row.ID,
        ContractNumber: contractNumber,
        SignerName: signerName,
        PrimaryContactPersonID: row.PrimaryContactPersonID ?? null,
        CustomerOrganization: customer,
        ContractType: contractType,
        MetaLine: metaParts.join(' · ') || 'Awaiting signature',
        CompactMetaLine: compactMetaParts.join(' · '),
        Urgency: status.Urgency,
        IsOverdue: status.IsOverdue,
        OverdueByDays: status.OverdueByDays,
        SortRank: status.SortRank,
        StatusLabel: status.StatusLabel,
        StatusTone: status.StatusTone,
        SecondaryBadgeLabel: secondaryBadgeLabel,
        SecondaryBadgeTone: secondaryBadgeTone,
        IconName: status.IconName,
        RowTone: rowTone,
        HasSigningLink: hasSigningLink,
    };
}

/**
 * Pure deterministic builder computing pending & overdue counts and sorted awaiting-signer rows
 * for {@link ContractsPendingSignaturesWidgetComponent}.
 */
export function BuildPendingSignaturesSummary(params: {
    rows: readonly PendingSignatureRow[];
    maxItems?: number;
    overdueDays?: number;
    overdueOnly?: boolean;
    referenceDate?: Date;
    totalCountOverride?: number | null;
    overdueCountOverride?: number | null;
}): PendingSignaturesSummary {
    const overdueThreshold = ClampBoundedInteger(
        params.overdueDays,
        DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
        MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
        MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
    );
    const maxItems = ClampBoundedInteger(
        params.maxItems,
        DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
        1,
        MAX_PENDING_SIGNATURES_ITEMS_CAP,
    );

    const items: PendingSignatureItemViewModel[] = [];
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const row of params.rows) {
        const status = ResolvePendingSignatureStatus(row, {
            referenceDate: params.referenceDate,
            overdueDays: overdueThreshold,
        });
        if (!status) {
            continue;
        }
        if (status.IsOverdue) {
            overdueCount += 1;
        } else if (status.Urgency === 'due-soon') {
            dueSoonCount += 1;
        }
        items.push(BuildPendingSignatureItem(row, status));
    }

    items.sort((a, b) => a.SortRank - b.SortRank);

    const filtered = params.overdueOnly ? items.filter((item) => item.IsOverdue) : items;
    const totalCount =
        typeof params.totalCountOverride === 'number' && Number.isFinite(params.totalCountOverride)
            ? Math.max(0, Math.floor(params.totalCountOverride))
            : items.length;
    const resolvedOverdueCount =
        typeof params.overdueCountOverride === 'number' &&
        Number.isFinite(params.overdueCountOverride)
            ? Math.max(0, Math.floor(params.overdueCountOverride))
            : overdueCount;

    return {
        OverdueDaysThreshold: overdueThreshold,
        TotalCount: totalCount,
        OverdueCount: resolvedOverdueCount,
        DueSoonCount: dueSoonCount,
        AllItems: items,
        VisibleItems: filtered.slice(0, maxItems),
    };
}

/**
 * Compiled Angular dashboard widget displaying contracts awaiting signature across `home`,
 * `dashboard`, `mobile`, and `tray` surfaces using `@memberjunction/ui-primitives-core/angular`
 * components on a bare, frameless, padding-none `<mj-surface>`.
 */
@RegisterClass(BaseDashboardPart, CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS)
@Component({
    selector: 'mjc-contracts-pending-signatures-widget',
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
            class="cpsw-surface"
            [class.cpsw-compact]="IsCompactSurface"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            Radius="none"
            [attr.data-surface]="surface"
            [attr.data-size]="sizeClass"
            aria-label="Pending Signatures">
            <header mjSurfaceHeader class="cpsw-header">
                <div class="cpsw-title-group">
                    <mj-icon Name="activity" Size="sm" Tone="warning" [Decorative]="true" />
                    <h3 class="cpsw-title">Pending Signatures</h3>
                    <mj-badge
                        [Tone]="Summary.OverdueCount > 0 ? 'error' : 'info'"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [AriaLabel]="Summary.TotalCount + ' contracts awaiting signature'">
                        {{ Summary.TotalCount }}
                    </mj-badge>
                </div>
                <div class="cpsw-header-actions">
                    @if (OverdueOnly) {
                        <mj-badge
                            Tone="error"
                            Variant="outline"
                            Size="xs"
                            [Pill]="true"
                            [Interactive]="true"
                            AriaLabel="Show all pending signatures"
                            (Activated)="SetOverdueOnly(false)">
                            Overdue ×
                        </mj-badge>
                    }
                    <mj-badge
                        Tone="neutral"
                        Variant="subtle"
                        Size="xs"
                        [Pill]="true"
                        [Interactive]="!IsLoading"
                        AriaLabel="Refresh Pending Signatures"
                        (Activated)="loadContent()">
                        {{ IsLoading ? 'Refreshing…' : 'Refresh' }}
                    </mj-badge>
                </div>
            </header>

            <div mjSurfaceBody class="cpsw-body">
                <div class="cpsw-kpi-grid" role="group" aria-label="Pending signature counts">
                    <mj-stat-tile
                        class="cpsw-kpi-tile"
                        Label="Awaiting"
                        [Value]="Summary.TotalCount"
                        IconName="activity"
                        [IconTone]="Summary.TotalCount > 0 ? 'warning' : 'success'"
                        [Tone]="Summary.TotalCount > 0 ? 'warning' : 'neutral'"
                        [BadgeText]="IsCompactSurface ? null : (Summary.TotalCount > 0 ? 'Unsigned' : 'Clear')"
                        [BadgeTone]="Summary.TotalCount > 0 ? 'warning' : 'success'"
                        BadgeVariant="subtle"
                        [Interactive]="true"
                        [Selected]="!OverdueOnly"
                        [AriaLabel]="'Total awaiting signature: ' + Summary.TotalCount"
                        [Size]="IsCompactSurface ? 'xs' : 'sm'"
                        Level="elevated"
                        Elevation="sm"
                        (AfterActivate)="SetOverdueOnly(false)" />
                    <mj-stat-tile
                        class="cpsw-kpi-tile"
                        Label="Overdue"
                        [Value]="Summary.OverdueCount"
                        IconName="alert-triangle"
                        [IconTone]="Summary.OverdueCount > 0 ? 'error' : 'neutral'"
                        [Tone]="Summary.OverdueCount > 0 ? 'error' : 'neutral'"
                        [BadgeText]="IsCompactSurface ? null : (Summary.OverdueCount > 0 ? 'Action needed' : 'On track')"
                        [BadgeTone]="Summary.OverdueCount > 0 ? 'error' : 'neutral'"
                        BadgeVariant="subtle"
                        [Interactive]="true"
                        [Selected]="OverdueOnly"
                        [AriaLabel]="'Overdue pending signatures: ' + Summary.OverdueCount"
                        [Size]="IsCompactSurface ? 'xs' : 'sm'"
                        Level="elevated"
                        Elevation="sm"
                        (AfterActivate)="ToggleOverdueOnly()" />
                </div>

                @if (IsLoading && Summary.TotalCount === 0) {
                    <mj-surface class="cpsw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cpsw-state-text">Loading pending signatures…</span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (ErrorMessage) {
                    <mj-surface class="cpsw-list-surface" Level="sunken" Padding="sm" Radius="surface" Tone="error">
                        <div mjSurfaceBody>
                            <mj-row Density="sm" Tone="error">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cpsw-state-text">{{ ErrorMessage }}</span>
                                <span mjRowTrailing>
                                    <mj-badge
                                        Tone="error"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true"
                                        [Interactive]="true"
                                        AriaLabel="Retry loading pending signatures"
                                        (Activated)="loadContent()">
                                        Retry
                                    </mj-badge>
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else if (Summary.VisibleItems.length === 0) {
                    <mj-surface class="cpsw-list-surface" Level="sunken" Padding="sm" Radius="surface">
                        <div mjSurfaceBody>
                            <mj-row Density="sm">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                </span>
                                <span mjRowContent class="cpsw-state-text">
                                    {{ OverdueOnly ? 'No overdue pending signatures.' : 'No contracts awaiting signature.' }}
                                </span>
                            </mj-row>
                        </div>
                    </mj-surface>
                } @else {
                    <mj-surface class="cpsw-list-surface" Level="sunken" Padding="xs" Radius="surface">
                        <div mjSurfaceBody class="cpsw-row-list" role="listbox" aria-label="Awaiting signers">
                            @for (item of Summary.VisibleItems; track item.ID) {
                                <mj-row
                                    class="cpsw-signer-row"
                                    [Density]="IsCompactSurface ? 'xs' : 'sm'"
                                    [Interactive]="true"
                                    ItemRole="option"
                                    [Tone]="item.RowTone"
                                    (AfterSelect)="OnOpenContract(item.ID)">
                                    <span mjRowLeading class="cpsw-signer-leading" aria-hidden="true">
                                        <mj-icon
                                            [Name]="item.IconName"
                                            Size="sm"
                                            [Tone]="item.StatusTone"
                                            [Decorative]="true" />
                                    </span>
                                    <div mjRowContent class="cpsw-signer-content">
                                        <div class="cpsw-signer-heading">
                                            <span class="cpsw-signer-name">{{ item.SignerName }}</span>
                                            @if (!IsCompactSurface) {
                                                <span class="cpsw-contract-num">{{ item.ContractNumber }}</span>
                                            }
                                        </div>
                                        <span class="cpsw-signer-meta">
                                            {{ IsCompactSurface ? item.CompactMetaLine : item.MetaLine }}
                                        </span>
                                    </div>
                                    <div mjRowTrailing class="cpsw-signer-badges">
                                        <mj-badge
                                            [Tone]="item.StatusTone"
                                            Variant="subtle"
                                            Size="xs"
                                            [Pill]="true">
                                            {{ item.StatusLabel }}
                                        </mj-badge>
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

            .cpsw-surface {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-2);
                width: 100%;
                min-width: 0;
            }

            .cpsw-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--mj-space-2);
                flex-wrap: wrap;
            }

            .cpsw-title-group {
                display: flex;
                align-items: center;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsw-title {
                margin: 0;
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                line-height: 1.3;
            }

            .cpsw-header-actions {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
            }

            .cpsw-body {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsw-kpi-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsw-compact .cpsw-kpi-grid {
                gap: var(--mj-space-1);
            }

            .cpsw-list-surface {
                width: 100%;
                min-width: 0;
            }

            .cpsw-row-list {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-1);
                min-width: 0;
            }

            .cpsw-signer-leading {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }

            .cpsw-signer-content {
                display: flex;
                flex-direction: column;
                gap: var(--mj-space-0-5);
                min-width: 0;
            }

            .cpsw-signer-heading {
                display: flex;
                align-items: baseline;
                gap: var(--mj-space-2);
                min-width: 0;
            }

            .cpsw-signer-name {
                font-size: var(--mj-text-sm);
                font-weight: var(--mj-font-semibold);
                color: var(--mj-text-primary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cpsw-contract-num {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                white-space: nowrap;
                flex-shrink: 0;
            }

            .cpsw-signer-meta {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .cpsw-signer-badges {
                display: inline-flex;
                align-items: center;
                gap: var(--mj-space-1);
                flex-wrap: wrap;
                justify-content: flex-end;
                flex-shrink: 0;
            }

            .cpsw-state-text {
                font-size: var(--mj-text-xs);
                color: var(--mj-text-secondary);
            }

            @media (max-width: 640px) {
                .cpsw-signer-row {
                    flex-wrap: wrap;
                    align-items: flex-start;
                    row-gap: var(--mj-space-2);
                }

                .cpsw-signer-leading {
                    margin-top: 2px;
                }

                .cpsw-signer-content {
                    flex: 1 1 calc(100% - 2rem);
                    min-width: 0;
                }

                .cpsw-signer-heading {
                    flex-wrap: wrap;
                    gap: var(--mj-space-1) var(--mj-space-2);
                }

                .cpsw-signer-name,
                .cpsw-signer-meta {
                    white-space: normal;
                    overflow-wrap: anywhere;
                }

                .cpsw-signer-badges {
                    flex: 1 1 100%;
                    flex-shrink: 1;
                    max-width: 100%;
                    justify-content: flex-start;
                    padding-left: calc(1rem + var(--mj-space-3));
                }
            }

            @media (max-width: 380px) {
                .cpsw-kpi-grid {
                    grid-template-columns: 1fr;
                }
            }
        `,
    ],
})
export class ContractsPendingSignaturesWidgetComponent
    extends BaseDashboardPart
    implements ContractsWidgetHostProps, CompiledWidgetComponentInstance
{
    /** Canonical MJ P13 {@link WidgetDiscoveryMetadata} + catalog descriptor. */
    public static readonly WidgetDiscoveryMetadata: ContractsPendingSignaturesWidgetDiscoveryMetadata =
        CONTRACTS_PENDING_SIGNATURES_WIDGET_METADATA;

    private readonly navigationService = inject(NavigationService, { optional: true });
    private _widgetHostProps: ContractsWidgetHostProps | null = null;
    private hasInitialized = false;
    private isDestroyed = false;
    private loadSequence = 0;
    private loadedRows: PendingSignatureRow[] = [];
    private loadedTotalCount: number | null = null;
    private loadedOverdueCount: number | null = null;

    @Input() public componentRole: 'widget' = 'widget';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public surface: ContractsWidgetSurface = 'dashboard';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public placementId = '';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public sizeClass: ContractsWidgetSizeClass = 'sm';  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public hostContext: ContractsWidgetHostContext = {};  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public userSettings: Readonly<ContractsWidgetJsonObject> = {};  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    @Input() public settingsSchema?: ContractsWidgetSettingsSchema =  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
        PENDING_SIGNATURES_SETTINGS_SCHEMA;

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

    @Input() public MaxItems: number = DEFAULT_MAX_PENDING_SIGNATURES_ITEMS;
    @Input() public OverdueDays: number = DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS;
    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged: EventEmitter<ContractsWidgetJsonObject> =
        new EventEmitter<ContractsWidgetJsonObject>();

    public OverdueOnly = false;
    public Summary: PendingSignaturesSummary = BuildPendingSignaturesSummary({
        rows: [],
        maxItems: DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
        overdueDays: DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
        overdueOnly: false,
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
            this.settingsSchema = value.settingsSchema ?? PENDING_SIGNATURES_SETTINGS_SCHEMA;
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

    /** Effective item cap resolved from `WidgetHostProps.userSettings`, `userSettings`, `Panel.config.props`, or `@Input() MaxItems`. */
    public get EffectiveMaxItems(): number {
        return this.readNumericSetting(
            'maxItems',
            this.MaxItems,
            DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
            1,
            MAX_PENDING_SIGNATURES_ITEMS_CAP,
        );
    }

    /** Effective overdue threshold in days resolved from settings or `@Input() OverdueDays`. */
    public get EffectiveOverdueDays(): number {
        return this.readNumericSetting(
            'overdueDays',
            this.OverdueDays,
            DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
            MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
            MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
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

    /** Sets whether the list filters strictly to overdue pending signatures. */
    public SetOverdueOnly(overdueOnly: boolean): void {
        if (this.OverdueOnly !== overdueOnly) {
            this.OverdueOnly = overdueOnly;
            this.rebuildSummary();
        }
    }

    /** Toggles filtering the awaiting-signer list to overdue contracts only. */
    public ToggleOverdueOnly(): void {
        this.SetOverdueOnly(!this.OverdueOnly);
    }

    /**
     * Loads awaiting-signature rows and exact pending/overdue counts in a single batched
     * `RunViews` request (`ResultType: 'simple'` + `ResultType: 'count_only'`).
     */
    public override async loadContent(): Promise<void> {
        const seq = ++this.loadSequence;
        this.ErrorMessage = null;

        const provider: IMetadataProvider | null = this.ProviderToUse ?? null;
        if (!provider || !this.canReadContracts(provider)) {
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.loadedOverdueCount = null;
            this.rebuildSummary();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const organizationId = this.hostContext?.organizationId ?? null;
            const overdueDays = this.EffectiveOverdueDays;
            const baseFilter = BuildPendingSignaturesFilter({ organizationId });
            const overdueFilter = BuildOverduePendingSignaturesFilter({
                organizationId,
                overdueDays,
            });

            const rv = RunView.FromMetadataProvider(provider);
            const batchParams: RunViewParams[] = [
                {
                    EntityName: MJC_ENTITIES.Contract,
                    Fields: [...PENDING_SIGNATURES_FIELDS],
                    ExtraFilter: baseFilter,
                    OrderBy: PENDING_SIGNATURES_ORDER,
                    MaxRows: PENDING_SIGNATURES_QUERY_LIMIT,
                    ResultType: 'simple',
                },
                {
                    EntityName: MJC_ENTITIES.Contract,
                    ExtraFilter: baseFilter,
                    ResultType: 'count_only',
                },
                {
                    EntityName: MJC_ENTITIES.Contract,
                    ExtraFilter: overdueFilter,
                    ResultType: 'count_only',
                },
            ];

            const results = await rv.RunViews<PendingSignatureRow>(batchParams);
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }

            const rowsResult = results?.[0];
            if (!rowsResult || !rowsResult.Success) {
                throw new Error(rowsResult?.ErrorMessage || 'Unable to load pending signatures.');
            }

            const totalCountResult = results?.[1];
            const overdueCountResult = results?.[2];

            this.loadedRows = rowsResult.Results ?? [];
            this.loadedTotalCount =
                totalCountResult?.Success && typeof totalCountResult.TotalRowCount === 'number'
                    ? totalCountResult.TotalRowCount
                    : null;
            this.loadedOverdueCount =
                overdueCountResult?.Success && typeof overdueCountResult.TotalRowCount === 'number'
                    ? overdueCountResult.TotalRowCount
                    : null;
            this.rebuildSummary();
        } catch (err) {
            if (this.isDestroyed || seq !== this.loadSequence) {
                return;
            }
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load pending signatures.';
            this.loadedRows = [];
            this.loadedTotalCount = null;
            this.loadedOverdueCount = null;
            this.rebuildSummary();
        } finally {
            if (!this.isDestroyed && seq === this.loadSequence) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    /** Emits an upward open-record intent for the selected awaiting-signature contract row. */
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
        this.Summary = BuildPendingSignaturesSummary({
            rows: this.loadedRows,
            maxItems: this.EffectiveMaxItems,
            overdueDays: this.EffectiveOverdueDays,
            overdueOnly: this.OverdueOnly,
            totalCountOverride: this.loadedTotalCount,
            overdueCountOverride: this.loadedOverdueCount,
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
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'ContractsPendingSignaturesWidget')`
 * stays intact in production ESBuild bundles.
 */
export function LoadContractsPendingSignaturesWidget(): void {
    void ContractsPendingSignaturesWidgetComponent;
}
