/**
 * @fileoverview Pure view-model builders for Contracts dashboard and renewal MJ UI Primitives.
 *
 * Kept free of `@angular/*` imports so unit tests can exercise KPI tile mapping, renewal status
 * badge resolution, obligation row shaping, and multi-domain fixtures directly in Node.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import type { mjBizAppsContractsContractEntity } from '@mj-biz-apps/contracts-entities';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';

/** Built-in SVG icon slugs supported by `<mj-icon>` / `<mj-stat-tile>`. */
export type ContractPrimitiveIcon =
    | 'activity'
    | 'alert-triangle'
    | 'arrow-down'
    | 'arrow-up'
    | 'chart-line'
    | 'check'
    | 'circle'
    | 'info'
    | 'minus'
    | 'user';

/** Narrow projection of `vwContracts` used by the Dashboard Renewal & Obligation Watch card. */
export interface ContractWatchRow {
    ID: mjBizAppsContractsContractEntity['ID'];
    ContractNumber: mjBizAppsContractsContractEntity['ContractNumber'];
    CustomerOrganization: mjBizAppsContractsContractEntity['CustomerOrganization'];
    Company: mjBizAppsContractsContractEntity['Company'];
    ContractType: mjBizAppsContractsContractEntity['ContractType'];
    State: mjBizAppsContractsContractEntity['State'];
    EndDate: mjBizAppsContractsContractEntity['EndDate'] | string;
    RenewalNoticeDeadline: mjBizAppsContractsContractEntity['RenewalNoticeDeadline'] | string;
    DaysToEnd: mjBizAppsContractsContractEntity['DaysToEnd'];
    DaysUntilNoticeDeadline: mjBizAppsContractsContractEntity['DaysUntilNoticeDeadline'];
    AutoRenew: mjBizAppsContractsContractEntity['AutoRenew'];
    HasModifications: mjBizAppsContractsContractEntity['HasModifications'];
    IsAwaitingDocument: mjBizAppsContractsContractEntity['IsAwaitingDocument'];
    IsInCancellationWindow: mjBizAppsContractsContractEntity['IsInCancellationWindow'];
    AnnualIncreasePercent: mjBizAppsContractsContractEntity['AnnualIncreasePercent'];
    PredictedRenewalRiskBand: mjBizAppsContractsContractEntity['PredictedRenewalRiskBand'];
}

/** Resolved status badge descriptor for `<mj-badge>`. */
export interface ContractStatusBadge {
    Label: string;
    Tone: PrimitiveTone;
}

/** View model for one `<mj-row>` inside the Renewal & Obligation Watch card. */
export interface ContractObligationRowViewModel {
    ID: string;
    ContractNumber: string;
    CustomerOrganization: string;
    Company: string;
    ContractType: string;
    SummaryLine: string;
    RenewalStatusLabel: string;
    RenewalStatusTone: PrimitiveTone;
    ObligationBadgeLabel: string | null;
    ObligationBadgeTone: PrimitiveTone;
    RowTone: PrimitiveTone;
}

/** Input descriptor for a filter pill summary tile on the Renewals worklist. */
export interface RenewalPillSummaryInput {
    Id: string;
    Label: string;
    Count?: number;
    Hint?: string;
    BadgeTone?: PrimitiveTone;
}

/** View model for one compact `<mj-stat-tile>` on the Renewals worklist. */
export interface RenewalSummaryTileViewModel {
    Id: string;
    Label: string;
    Value: number | null;
    Tone: PrimitiveTone;
    IconName: ContractPrimitiveIcon;
    Hint: string;
}

/** Fields requested in `ResultType: 'simple'` when loading the Renewal & Obligation Watch list. */
export const CONTRACT_WATCH_FIELDS: ReadonlyArray<keyof ContractWatchRow> = [
    'ID',
    'ContractNumber',
    'CustomerOrganization',
    'Company',
    'ContractType',
    'State',
    'EndDate',
    'RenewalNoticeDeadline',
    'DaysToEnd',
    'DaysUntilNoticeDeadline',
    'AutoRenew',
    'HasModifications',
    'IsAwaitingDocument',
    'IsInCancellationWindow',
    'AnnualIncreasePercent',
    'PredictedRenewalRiskBand',
];

/**
 * Strips raw Markdown syntax into clean single-line plain text so dashboard cards never leak raw
 * headings, emphasis markers, links, or fenced code blocks.
 */
export function StripMarkdownToPlainTextSingleLine(raw: string | null | undefined): string {
    if (!raw) return '';
    return raw
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/[*_~]{1,3}/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Resolves the primary renewal status `<mj-badge>` label and semantic tone for a contract row.
 */
export function ResolveRenewalStatusBadge(row: ContractWatchRow): ContractStatusBadge {
    const noticeDays = row.DaysUntilNoticeDeadline;
    if (typeof noticeDays === 'number' && Number.isFinite(noticeDays)) {
        if (noticeDays < 0) {
            return { Label: 'Notice Missed', Tone: 'error' };
        }
        if (noticeDays <= 60) {
            return { Label: 'Notice Open', Tone: 'warning' };
        }
    }

    if (row.PredictedRenewalRiskBand === 'Critical' || row.PredictedRenewalRiskBand === 'High') {
        return { Label: `${row.PredictedRenewalRiskBand} Risk`, Tone: 'error' };
    }

    const daysToEnd = row.DaysToEnd;
    if (typeof daysToEnd === 'number' && Number.isFinite(daysToEnd) && daysToEnd >= 0 && daysToEnd <= 120) {
        return { Label: 'Due Soon', Tone: 'warning' };
    }

    if (row.AutoRenew) {
        return { Label: 'Auto-Renew', Tone: 'success' };
    }

    if (row.State === 'Executed') {
        return { Label: 'Executed', Tone: 'info' };
    }

    return { Label: row.State || 'Active', Tone: 'neutral' };
}

/**
 * Resolves the secondary obligation `<mj-badge>` (missing executed paper, cancellation window,
 * or negotiated special terms) when applicable.
 */
export function ResolveObligationBadge(row: ContractWatchRow): ContractStatusBadge | null {
    if (row.IsAwaitingDocument) {
        return { Label: 'Awaiting Paper', Tone: 'error' };
    }
    if (row.IsInCancellationWindow) {
        return { Label: 'Cancellation Window', Tone: 'warning' };
    }
    if (row.HasModifications) {
        return { Label: 'Special Terms', Tone: 'info' };
    }
    return null;
}

/**
 * Formats a concise, plain-text summary subtitle for an obligation `<mj-row>`.
 */
export function FormatContractObligationSummary(row: ContractWatchRow): string {
    const parts: string[] = [];
    const company = StripMarkdownToPlainTextSingleLine(row.Company);
    const type = StripMarkdownToPlainTextSingleLine(row.ContractType);
    if (company) parts.push(company);
    if (type) parts.push(type);

    const noticeDays = row.DaysUntilNoticeDeadline;
    if (typeof noticeDays === 'number' && Number.isFinite(noticeDays)) {
        if (noticeDays < 0) {
            const overdue = Math.abs(noticeDays);
            parts.push(`Notice overdue by ${overdue} day${overdue === 1 ? '' : 's'}`);
        } else if (noticeDays === 0) {
            parts.push('Notice due today');
        } else {
            parts.push(`${noticeDays} day${noticeDays === 1 ? '' : 's'} to notice deadline`);
        }
    } else if (typeof row.DaysToEnd === 'number' && Number.isFinite(row.DaysToEnd)) {
        if (row.DaysToEnd < 0) {
            parts.push(`Ended ${Math.abs(row.DaysToEnd)} days ago`);
        } else {
            parts.push(`Ends in ${row.DaysToEnd} day${row.DaysToEnd === 1 ? '' : 's'}`);
        }
    }

    if (typeof row.AnnualIncreasePercent === 'number' && Number.isFinite(row.AnnualIncreasePercent) && row.AnnualIncreasePercent > 0) {
        parts.push(`${row.AnnualIncreasePercent}% uplift`);
    }

    return parts.join(' · ') || 'Active agreement';
}

/**
 * Converts a single `ContractWatchRow` into a strongly-typed `<mj-row>` view model.
 */
export function BuildContractObligationRow(row: ContractWatchRow): ContractObligationRowViewModel {
    const renewalBadge = ResolveRenewalStatusBadge(row);
    const obligationBadge = ResolveObligationBadge(row);
    const rowTone: PrimitiveTone =
        renewalBadge.Tone === 'error' || obligationBadge?.Tone === 'error'
            ? 'error'
            : renewalBadge.Tone === 'warning' || obligationBadge?.Tone === 'warning'
              ? 'warning'
              : renewalBadge.Tone === 'success'
                ? 'success'
                : 'neutral';

    return {
        ID: row.ID,
        ContractNumber: StripMarkdownToPlainTextSingleLine(row.ContractNumber) || 'Pending #',
        CustomerOrganization: StripMarkdownToPlainTextSingleLine(row.CustomerOrganization) || 'Unnamed customer',
        Company: StripMarkdownToPlainTextSingleLine(row.Company),
        ContractType: StripMarkdownToPlainTextSingleLine(row.ContractType),
        SummaryLine: FormatContractObligationSummary(row),
        RenewalStatusLabel: renewalBadge.Label,
        RenewalStatusTone: renewalBadge.Tone,
        ObligationBadgeLabel: obligationBadge?.Label ?? null,
        ObligationBadgeTone: obligationBadge?.Tone ?? 'neutral',
        RowTone: rowTone,
    };
}

/**
 * Converts an array of `ContractWatchRow` records into `<mj-row>` view models.
 */
export function BuildContractObligationRows(rows: readonly ContractWatchRow[]): ContractObligationRowViewModel[] {
    return rows.map((row) => BuildContractObligationRow(row));
}

/**
 * Maps Renewals worklist filter pills into compact `<mj-stat-tile>` summary descriptors.
 */
export function BuildRenewalSummaryTiles(
    pills: readonly RenewalPillSummaryInput[],
): RenewalSummaryTileViewModel[] {
    const iconFor = (id: string): ContractPrimitiveIcon => {
        switch (id) {
            case 'notice-missed':
                return 'alert-triangle';
            case 'notice-open':
                return 'activity';
            case 'auto':
                return 'check';
            case 'cancellation':
                return 'info';
            default:
                return 'chart-line';
        }
    };

    const toneFor = (pill: RenewalPillSummaryInput): PrimitiveTone => {
        if (pill.BadgeTone) return pill.BadgeTone;
        switch (pill.Id) {
            case 'notice-missed':
                return (pill.Count ?? 0) > 0 ? 'error' : 'neutral';
            case 'notice-open':
                return (pill.Count ?? 0) > 0 ? 'warning' : 'neutral';
            case 'auto':
                return 'success';
            case 'cancellation':
                return (pill.Count ?? 0) > 0 ? 'info' : 'neutral';
            default:
                return 'info';
        }
    };

    return pills.map((pill) => ({
        Id: pill.Id,
        Label: pill.Label,
        Value: typeof pill.Count === 'number' && Number.isFinite(pill.Count) ? pill.Count : null,
        Tone: toneFor(pill),
        IconName: iconFor(pill.Id),
        Hint: pill.Hint ?? pill.Label,
    }));
}
