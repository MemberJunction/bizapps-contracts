/**
 * @fileoverview MemberJunction Unified Inbox notification helpers for BizApps Contracts.
 *
 * All in-app / email notifications flow through `NotificationEngine.Instance.SendNotification` —
 * never via direct entity instantiation of `MJ: User Notifications`.
 *
 * Supports both Edge 4–8 (published `@memberjunction/notifications`) and Edge 10 Unified Inbox
 * (`priority`, `needsAction`, `resourceEntityName`, `sourceApplicationId`, and `ActionCompletedAt`
 * auto-completion stamping).
 *
 * Boundary / deduplication invariant:
 *   · Optional finance contract-processing tasks (`CONTRACT_PROCESSING`) are owned by `bizapps-tasks`
 *     and notify exclusively through `bizapps-tasks`; this module never emits task notifications.
 *   · Repeated daily renewal sweeps deduplicate against open (`ActionCompletedAt IS NULL`)
 *     notifications so owners and account managers are not spammed.
 *
 * @module @mj-biz-apps/contracts-core-entities-server
 */
import {
    type BaseEntity,
    LogError,
    Metadata,
    RunView,
    type RunViewParams,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { EscapeSQLString, NormalizeUUID } from '@memberjunction/global';
import {
    NotificationEngine,
    type NotificationResult,
    type SendNotificationParams,
} from '@memberjunction/notifications';
import type { RenewalTermsSweepOutcome } from './renewal-terms.js';

/** Fixed Application ID from `metadata/applications/.contracts-application.json`. */
export const CONTRACTS_APPLICATION_ID = '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F';

/** Primary Contracts entity name. */
export const CONTRACTS_ENTITY_NAME = 'MJ_BizApps_Contracts: Contracts';

/** Actions entity name for sweep-failure notifications. */
export const ACTIONS_ENTITY_NAME = 'MJ: Actions';

/** Fixed Action ID for `Contracts.SweepRenewalTerms` from `metadata/actions/.contracts-renewal-terms-actions.json`. */
export const SWEEP_RENEWAL_TERMS_ACTION_ID = 'B8818305-AB67-4BDC-BDA3-7539F009DB1C';

/** User Notifications entity name (read/stamp only — never instantiated directly via GetEntityObject/NewEntity). */
export const USER_NOTIFICATIONS_ENTITY_NAME = 'MJ: User Notifications';

/** Default lookahead window (days before `RenewalNoticeDeadline`) for triggering renewal window opening alerts. */
export const DEFAULT_RENEWAL_WINDOW_LEAD_DAYS = 30;

/**
 * Metadata-synced `MJ: User Notification Types` shipped by BizApps Contracts
 * (`metadata/notification-types/.contracts-notification-types.json`).
 */
export const CONTRACT_NOTIFICATION_TYPES = {
    RENEWAL_WINDOW_OPENING: {
        ID: '3D7E91A4-6B2C-4F81-9E3A-C41B82D50F11',
        Name: 'Contracts: Renewal Window Opening',
    },
    RENEWAL_TERMS_SWEEP_FAILED: {
        ID: '7A4C2E89-1F53-4D62-B80E-59E3A1C74B22',
        Name: 'Contracts: Renewal Terms Sweep Failed',
    },
    NON_RENEWAL_RECORDED: {
        ID: 'B61F80D3-9C47-4A25-8D1E-27F6C3E91A33',
        Name: 'Contracts: Non-Renewal Recorded',
    },
} as const;

export type ContractNotificationPriority = 'Low' | 'Normal' | 'High';

/**
 * Edge-10-compatible notification parameters extending `@memberjunction/notifications`'s
 * `SendNotificationParams`. Compiles cleanly against `6.3.0-edge.4`–`edge.8` and carries
 * Edge 10 Unified Inbox fields natively at runtime.
 */
export interface UnifiedInboxNotificationParams extends SendNotificationParams {
    priority?: ContractNotificationPriority;
    needsAction?: boolean;
    resourceEntityName?: string;
    sourceApplicationId?: string;
    allowFallbackEmail?: boolean;
}

/** Minimal `RunView` surface needed by notification helpers (enables clean unit testing). */
export interface NotificationRunViewProvider {
    RunView<T = Record<string, unknown>>(params: RunViewParams, contextUser?: UserInfo): Promise<RunViewResult<T>>;
}

/** Minimal `NotificationEngine` surface (defaults to `NotificationEngine.Instance`). */
export interface NotificationEngineLike {
    Config?(forceRefresh?: boolean, contextUser?: UserInfo): Promise<void>;
    SendNotification(params: SendNotificationParams, contextUser: UserInfo): Promise<NotificationResult>;
}

/** Projection of a `vwContracts` row needed for renewal window & non-renewal notifications. */
export interface ContractNotificationRow {
    ID: string;
    ContractNumber?: string | null;
    CustomerOrganization?: string | null;
    CompanyID?: string | null;
    State?: string | null;
    EndDate?: Date | string | null;
    TerminatedDate?: Date | string | null;
    RenewalNoticeDeadline?: Date | string | null;
    DaysUntilNoticeDeadline?: number | null;
    IsInCancellationWindow?: boolean | number | null;
    AutoRenew?: boolean | null;
    NonRenewalOutcome?: number | null;
    /** Optional explicit recipient overrides when supplied by upstream callers or tests. */
    OwnerUserID?: string | null;
    AccountManagerUserID?: string | null;
    FinanceLeadUserID?: string | null;
}

export type ContractRecipientGroup =
    | 'renewal_owner_and_am'
    | 'sweep_admins'
    | 'non_renewal_owner_and_finance';

export interface RecipientResolutionOptions {
    contractId?: string;
    explicitUserIds?: readonly (string | null | undefined)[];
    fallbackToContextUser?: boolean;
}

export interface StampActionCompletedOptions {
    resourceRecordId: string;
    notificationTypeId?: string;
    userId?: string;
    completedAt?: Date;
}

export interface StampActionCompletedResult {
    StampedCount: number;
    FailedCount: number;
    SkippedPreEdge10?: boolean;
}

export interface RenewalWindowNotificationOptions {
    /** Days ahead of `RenewalNoticeDeadline` to begin alerting (default: 30). */
    leadDays?: number;
    /** Optional pre-loaded contracts (skips querying `vwContracts` when supplied). */
    contracts?: readonly ContractNotificationRow[];
    /** Optional explicit recipient override (primarily for tests / custom routing). */
    recipientUserIds?: readonly string[];
}

export interface RenewalWindowNotificationSummary {
    ContractsChecked: number;
    NotificationsSent: number;
    DuplicatesSkipped: number;
    Errors: string[];
}

export interface SweepFailureNotificationInput {
    resultCode: 'PARTIAL' | 'ERROR';
    summary: string;
    sweep?: RenewalTermsSweepOutcome;
    errorMessage?: string;
    recipientUserIds?: readonly string[];
}

export interface SweepFailureNotificationSummary {
    NotificationsSent: number;
    DuplicatesSkipped: number;
    Errors: string[];
}

export interface NonRenewalNotificationOptions {
    reason?: 'Expired' | 'Terminated' | string;
    recipientUserIds?: readonly string[];
    completedAt?: Date;
}

export interface NonRenewalNotificationSummary {
    NotificationsSent: number;
    DuplicatesSkipped: number;
    CompletedOpenRenewalNotifications: number;
    Errors: string[];
}

const ROLE_NAMES_BY_GROUP: Record<ContractRecipientGroup, readonly string[]> = {
    renewal_owner_and_am: ['Contract Owner', 'Account Manager', 'Contracts Manager'],
    sweep_admins: ['Contracts Admin', 'RevOps Admin', 'Administrator'],
    non_renewal_owner_and_finance: ['Contract Owner', 'Finance Lead', 'Finance Manager', 'Finance'],
};

const FALLBACK_ROLE_NAMES_BY_GROUP: Record<ContractRecipientGroup, readonly string[]> = {
    renewal_owner_and_am: ['Contracts Admin', 'RevOps Admin', 'Administrator'],
    sweep_admins: [],
    non_renewal_owner_and_finance: ['Contracts Admin', 'Administrator'],
};

function defaultRunViewProvider(): NotificationRunViewProvider {
    return RunView.FromMetadataProvider(Metadata.Provider);
}

function defaultNotificationEngine(): NotificationEngineLike {
    return NotificationEngine.Instance;
}

function deduplicateUserIds(ids: readonly (string | null | undefined)[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of ids) {
        const trimmed = typeof raw === 'string' ? raw.trim() : '';
        if (!trimmed) continue;
        const key = NormalizeUUID(trimmed);
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(trimmed);
    }
    return result;
}

function formatDateForMessage(value: Date | string | null | undefined): string | null {
    if (value == null) return null;
    if (value instanceof Date) {
        return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : null;
    }
    const text = String(value).trim();
    if (!text) return null;
    const parsed = new Date(text);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : text;
}

function isPreEdge10ActionCompletedColumnError(errorMessage: string | null | undefined): boolean {
    const msg = String(errorMessage ?? '').toLowerCase();
    return (
        msg.includes('actioncompletedat') &&
        (msg.includes('invalid column') ||
            msg.includes('does not exist') ||
            msg.includes('unknown column') ||
            msg.includes('no such column'))
    );
}

/**
 * Pure predicate deciding whether a contract row is currently in its renewal / non-renewal
 * notice window and therefore eligible for `Contracts: Renewal Window Opening`.
 *
 * Uses the view-derived `DaysUntilNoticeDeadline` and `IsInCancellationWindow` columns so
 * server-side alerting stays aligned with the business calendar (`fnBusinessToday()`) and
 * the UI's renewal watchlist.
 */
export function IsContractInRenewalWindow(
    contract: ContractNotificationRow,
    leadDays: number = DEFAULT_RENEWAL_WINDOW_LEAD_DAYS,
): boolean {
    if (contract.State !== 'Active') return false;
    if (contract.NonRenewalOutcome != null) return false;
    if (!contract.EndDate) return false;

    const inCancellation = contract.IsInCancellationWindow === true || contract.IsInCancellationWindow === 1;
    if (inCancellation) return true;

    const noticeDays = contract.DaysUntilNoticeDeadline;
    return typeof noticeDays === 'number' && Number.isFinite(noticeDays) && noticeDays >= 0 && noticeDays <= leadDays;
}

/**
 * SQL `ExtraFilter` matching {@link IsContractInRenewalWindow} on `vwContracts`.
 */
export function BuildRenewalWindowFilter(leadDays: number = DEFAULT_RENEWAL_WINDOW_LEAD_DAYS): string {
    const safeLeadDays = Number.isInteger(leadDays) && leadDays >= 0 ? leadDays : DEFAULT_RENEWAL_WINDOW_LEAD_DAYS;
    return (
        `State = 'Active' AND NonRenewalOutcome IS NULL AND EndDate IS NOT NULL AND ` +
        `((DaysUntilNoticeDeadline >= 0 AND DaysUntilNoticeDeadline <= ${safeLeadDays}) OR IsInCancellationWindow = 1)`
    );
}

/**
 * Determine whether `newEndDate` extends the contract term later than `previousEndDate`,
 * indicating an in-place renewal that should resolve open renewal-window notifications.
 */
export function IsEndDateExtended(previousEndDate: unknown, newEndDate: unknown): boolean {
    const toMs = (value: unknown): number | null => {
        if (value == null || value === '') return null;
        const ms = value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
        return Number.isFinite(ms) ? ms : null;
    };
    const prev = toMs(previousEndDate);
    const next = toMs(newEndDate);
    return prev != null && next != null && next > prev;
}

/**
 * Send a notification via `NotificationEngine.Instance.SendNotification` with Edge-10-compatible
 * Unified Inbox properties. Ensures `NotificationEngine.Config` has run and never creates
 * `MJ: User Notifications` records directly.
 */
export async function SendUnifiedInboxNotification(
    params: UnifiedInboxNotificationParams,
    contextUser: UserInfo | undefined,
    engine: NotificationEngineLike = defaultNotificationEngine(),
): Promise<NotificationResult> {
    if (!contextUser) {
        return {
            success: false,
            deliveryChannels: { inApp: false, email: false, sms: false },
            errors: ['Missing contextUser for NotificationEngine.SendNotification'],
        };
    }

    try {
        if (typeof engine.Config === 'function') {
            await engine.Config(false, contextUser);
        }
        return await engine.SendNotification(params as SendNotificationParams, contextUser);
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        LogError(`SendUnifiedInboxNotification failed for type '${params.typeNameOrId}': ${message}`);
        return {
            success: false,
            deliveryChannels: { inApp: false, email: false, sms: false },
            errors: [message],
        };
    }
}

/**
 * Resolve deduplicated recipient User IDs for a Contracts notification group.
 *
 * Resolution order:
 *  1. Explicit user IDs (e.g. `OwnerUserID`, `AccountManagerUserID`, `FinanceLeadUserID`, or caller overrides).
 *  2. Direct user grants on the contract in `MJ: Record Access Grants` (for contract-scoped groups).
 *  3. Users holding the group's target MJ roles via `MJ: User Roles`.
 *  4. Fallback admin roles (when primary group resolves empty) and finally `contextUser.ID`.
 */
export async function ResolveContractNotificationRecipients(
    group: ContractRecipientGroup,
    options: RecipientResolutionOptions = {},
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
): Promise<string[]> {
    const candidates: (string | null | undefined)[] = [...(options.explicitUserIds ?? [])];

    if (options.contractId && (group === 'renewal_owner_and_am' || group === 'non_renewal_owner_and_finance')) {
        const grantUsers = await readDirectContractUserGrants(options.contractId, provider, contextUser);
        candidates.push(...grantUsers);
    }

    const primaryRoles = ROLE_NAMES_BY_GROUP[group];
    if (primaryRoles.length > 0) {
        const roleUsers = await readUserIdsByRoleNames(primaryRoles, provider, contextUser);
        candidates.push(...roleUsers);
    }

    let resolved = deduplicateUserIds(candidates);
    if (resolved.length === 0) {
        const fallbackRoles = FALLBACK_ROLE_NAMES_BY_GROUP[group];
        if (fallbackRoles.length > 0) {
            const fallbackUsers = await readUserIdsByRoleNames(fallbackRoles, provider, contextUser);
            resolved = deduplicateUserIds(fallbackUsers);
        }
    }

    if (resolved.length === 0 && options.fallbackToContextUser !== false && contextUser?.ID) {
        resolved = deduplicateUserIds([contextUser.ID]);
    }

    return resolved;
}

async function readDirectContractUserGrants(
    contractId: string,
    provider: NotificationRunViewProvider,
    contextUser?: UserInfo,
): Promise<string[]> {
    try {
        const escapedId = EscapeSQLString(contractId);
        const result = await provider.RunView<{ PrincipalID?: string | null }>(
            {
                EntityName: 'MJ: Record Access Grants',
                ExtraFilter:
                    `RecordUUID='${escapedId}' AND PrincipalType='User' AND CanRead=1 AND ` +
                    `(ExpiresAt IS NULL OR ExpiresAt > GETUTCDATE())`,
                Fields: ['PrincipalID'],
                ResultType: 'simple',
                IgnoreMaxRows: true,
            },
            contextUser,
        );
        if (!result?.Success) return [];
        return (result.Results ?? [])
            .map((row) => (typeof row.PrincipalID === 'string' ? row.PrincipalID : ''))
            .filter(Boolean);
    } catch {
        // Record Access Grants may be unavailable in minimal test providers or pre-RLS hosts.
        return [];
    }
}

async function readUserIdsByRoleNames(
    roleNames: readonly string[],
    provider: NotificationRunViewProvider,
    contextUser?: UserInfo,
): Promise<string[]> {
    if (roleNames.length === 0) return [];
    try {
        const quotedRoles = roleNames.map((role) => `'${EscapeSQLString(role)}'`).join(', ');
        const result = await provider.RunView<{ UserID?: string | null }>(
            {
                EntityName: 'MJ: User Roles',
                ExtraFilter: `Role IN (${quotedRoles})`,
                Fields: ['UserID'],
                ResultType: 'simple',
                IgnoreMaxRows: true,
            },
            contextUser,
        );
        if (!result?.Success) return [];
        return (result.Results ?? [])
            .map((row) => (typeof row.UserID === 'string' ? row.UserID : ''))
            .filter(Boolean);
    } catch {
        return [];
    }
}

/**
 * Deduplication probe: checks whether a notification of `notificationTypeId` already exists
 * for `(userId, resourceRecordId)`.
 *
 * For actionable notifications (`onlyOpen = true`), filters to `ActionCompletedAt IS NULL`
 * (gracefully falling back to `Unread = 1` on pre-Edge-10 schemas lacking `ActionCompletedAt`).
 */
export async function HasExistingNotification(
    params: {
        userId: string;
        resourceRecordId: string;
        notificationTypeId: string;
        onlyOpen: boolean;
    },
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
): Promise<boolean> {
    const baseFilter =
        `UserID='${EscapeSQLString(params.userId)}' AND ` +
        `ResourceRecordID='${EscapeSQLString(params.resourceRecordId)}' AND ` +
        `NotificationTypeID='${EscapeSQLString(params.notificationTypeId)}'`;

    const primaryFilter = params.onlyOpen ? `${baseFilter} AND ActionCompletedAt IS NULL` : baseFilter;

    try {
        const res = await provider.RunView(
            {
                EntityName: USER_NOTIFICATIONS_ENTITY_NAME,
                ExtraFilter: primaryFilter,
                ResultType: 'count_only',
            },
            contextUser,
        );

        if (res?.Success) {
            return (res.TotalRowCount ?? res.Results?.length ?? 0) > 0;
        }

        if (params.onlyOpen && isPreEdge10ActionCompletedColumnError(res?.ErrorMessage)) {
            const fallbackRes = await provider.RunView(
                {
                    EntityName: USER_NOTIFICATIONS_ENTITY_NAME,
                    ExtraFilter: `${baseFilter} AND Unread=1`,
                    ResultType: 'count_only',
                },
                contextUser,
            );
            return Boolean(fallbackRes?.Success && (fallbackRes.TotalRowCount ?? fallbackRes.Results?.length ?? 0) > 0);
        }

        return false;
    } catch (err) {
        LogError(`HasExistingNotification probe failed: ${err instanceof Error ? err.message : String(err)}`);
        return false;
    }
}

/**
 * Auto-completion hook (`ActionCompletedAt`) for actionable Unified Inbox notifications.
 *
 * Queries open `'MJ: User Notifications'` rows via `RunView` (`ResultType: 'entity_object'`)
 * matching `ResourceRecordID` (and optional `NotificationTypeID` / `UserID`), stamps
 * `row.Set('ActionCompletedAt', now)`, and persists each row via `row.Save()`.
 *
 * Never instantiates `'MJ: User Notifications'` directly and never throws into the caller's
 * domain transaction.
 */
export async function StampNotificationsActionCompleted(
    options: StampActionCompletedOptions,
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
): Promise<StampActionCompletedResult> {
    const result: StampActionCompletedResult = { StampedCount: 0, FailedCount: 0 };
    if (!options.resourceRecordId?.trim()) return result;

    const completedAt = options.completedAt ?? new Date();
    const filterParts = [
        `ResourceRecordID='${EscapeSQLString(options.resourceRecordId)}'`,
        `ActionCompletedAt IS NULL`,
    ];
    if (options.notificationTypeId) {
        filterParts.push(`NotificationTypeID='${EscapeSQLString(options.notificationTypeId)}'`);
    }
    if (options.userId) {
        filterParts.push(`UserID='${EscapeSQLString(options.userId)}'`);
    }

    try {
        const viewResult = await provider.RunView<BaseEntity>(
            {
                EntityName: USER_NOTIFICATIONS_ENTITY_NAME,
                ExtraFilter: filterParts.join(' AND '),
                ResultType: 'entity_object',
                IgnoreMaxRows: true,
            },
            contextUser,
        );

        if (!viewResult?.Success) {
            if (isPreEdge10ActionCompletedColumnError(viewResult?.ErrorMessage)) {
                result.SkippedPreEdge10 = true;
                return result;
            }
            LogError(
                `StampNotificationsActionCompleted failed to load notifications for '${options.resourceRecordId}': ` +
                    `${viewResult?.ErrorMessage ?? 'unknown error'}`,
            );
            return result;
        }

        for (const row of viewResult.Results ?? []) {
            try {
                row.Set('ActionCompletedAt', completedAt);
                const saved = await row.Save();
                if (saved) {
                    result.StampedCount++;
                } else {
                    result.FailedCount++;
                    LogError(
                        `StampNotificationsActionCompleted could not save notification '${row.Get('ID')}': ` +
                            `${row.LatestResult?.CompleteMessage ?? 'unknown error'}`,
                    );
                }
            } catch (saveErr) {
                result.FailedCount++;
                LogError(
                    `StampNotificationsActionCompleted save error for '${options.resourceRecordId}': ` +
                        `${saveErr instanceof Error ? saveErr.message : String(saveErr)}`,
                );
            }
        }
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isPreEdge10ActionCompletedColumnError(msg)) {
            result.SkippedPreEdge10 = true;
            return result;
        }
        LogError(`StampNotificationsActionCompleted unexpected error for '${options.resourceRecordId}': ${msg}`);
    }

    return result;
}

/**
 * Convenience helper: stamp `ActionCompletedAt` on open `Contracts: Renewal Window Opening`
 * notifications for a contract when it renews (superseded or end date extended) or records non-renewal.
 */
export async function CompleteRenewalWindowNotificationsForContract(
    contractId: string,
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
    completedAt?: Date,
): Promise<StampActionCompletedResult> {
    return StampNotificationsActionCompleted(
        {
            resourceRecordId: contractId,
            notificationTypeId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
            completedAt,
        },
        provider,
        contextUser,
    );
}

/**
 * Convenience helper: stamp `ActionCompletedAt` on open `Contracts: Renewal Terms Sweep Failed`
 * notifications when a subsequent renewal terms sweep succeeds cleanly.
 */
export async function CompleteRenewalTermsSweepFailedNotifications(
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
    completedAt?: Date,
): Promise<StampActionCompletedResult> {
    return StampNotificationsActionCompleted(
        {
            resourceRecordId: SWEEP_RENEWAL_TERMS_ACTION_ID,
            notificationTypeId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.ID,
            completedAt,
        },
        provider,
        contextUser,
    );
}

/**
 * Detect live contracts entering their renewal / non-renewal notice window and notify
 * the Contract owner & Account Manager (`Contracts: Renewal Window Opening`), deduplicating
 * against open notifications so repeated sweep runs never spam.
 */
export async function NotifyContractsEnteringRenewalWindow(
    options: RenewalWindowNotificationOptions = {},
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
    engine: NotificationEngineLike = defaultNotificationEngine(),
): Promise<RenewalWindowNotificationSummary> {
    const summary: RenewalWindowNotificationSummary = {
        ContractsChecked: 0,
        NotificationsSent: 0,
        DuplicatesSkipped: 0,
        Errors: [],
    };
    const leadDays = options.leadDays ?? DEFAULT_RENEWAL_WINDOW_LEAD_DAYS;

    let contracts: readonly ContractNotificationRow[];
    if (options.contracts) {
        contracts = options.contracts.filter((c) => IsContractInRenewalWindow(c, leadDays));
    } else {
        const viewRes = await provider.RunView<ContractNotificationRow>(
            {
                EntityName: CONTRACTS_ENTITY_NAME,
                ExtraFilter: BuildRenewalWindowFilter(leadDays),
                Fields: [
                    'ID',
                    'ContractNumber',
                    'CustomerOrganization',
                    'CompanyID',
                    'State',
                    'EndDate',
                    'RenewalNoticeDeadline',
                    'DaysUntilNoticeDeadline',
                    'IsInCancellationWindow',
                    'AutoRenew',
                    'NonRenewalOutcome',
                ],
                ResultType: 'simple',
                IgnoreMaxRows: true,
            },
            contextUser,
        );
        if (!viewRes?.Success) {
            const msg = `Failed to load contracts entering renewal window: ${viewRes?.ErrorMessage ?? 'unknown error'}`;
            LogError(msg);
            summary.Errors.push(msg);
            return summary;
        }
        contracts = (viewRes.Results ?? []).filter((c) => IsContractInRenewalWindow(c, leadDays));
    }

    summary.ContractsChecked = contracts.length;
    if (contracts.length === 0) return summary;

    for (const contract of contracts) {
        const recipients = options.recipientUserIds
            ? deduplicateUserIds(options.recipientUserIds)
            : await ResolveContractNotificationRecipients(
                  'renewal_owner_and_am',
                  {
                      contractId: contract.ID,
                      explicitUserIds: [contract.OwnerUserID, contract.AccountManagerUserID],
                  },
                  provider,
                  contextUser,
              );

        const contractLabel = contract.ContractNumber?.trim() || contract.ID;
        const customerPart = contract.CustomerOrganization ? ` (${contract.CustomerOrganization})` : '';
        const deadlineStr = formatDateForMessage(contract.RenewalNoticeDeadline);
        const endDateStr = formatDateForMessage(contract.EndDate);
        const inCancellation = contract.IsInCancellationWindow === true || contract.IsInCancellationWindow === 1;

        const title = `Renewal window opening: ${contractLabel}${customerPart}`;
        const details: string[] = [];
        if (inCancellation) {
            details.push('is inside its non-renewal / cancellation window');
        } else if (typeof contract.DaysUntilNoticeDeadline === 'number') {
            details.push(
                contract.DaysUntilNoticeDeadline === 0
                    ? 'reaches its renewal notice deadline today'
                    : `reaches its renewal notice deadline in ${contract.DaysUntilNoticeDeadline} day(s)`,
            );
        } else {
            details.push('is entering its renewal notice window');
        }
        if (deadlineStr) details.push(`notice deadline ${deadlineStr}`);
        if (endDateStr) details.push(`term ends ${endDateStr}`);
        const message =
            `Contract ${contractLabel}${customerPart} ${details.join('; ')}. ` +
            `Confirm renewal or non-renewal action before the notice window closes.`;

        for (const userId of recipients) {
            const alreadyOpen = await HasExistingNotification(
                {
                    userId,
                    resourceRecordId: contract.ID,
                    notificationTypeId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                    onlyOpen: true,
                },
                provider,
                contextUser,
            );
            if (alreadyOpen) {
                summary.DuplicatesSkipped++;
                continue;
            }

            const sendResult = await SendUnifiedInboxNotification(
                {
                    userId,
                    typeNameOrId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.Name,
                    title,
                    message,
                    priority: 'High',
                    needsAction: true,
                    resourceRecordId: contract.ID,
                    resourceEntityName: CONTRACTS_ENTITY_NAME,
                    sourceApplicationId: CONTRACTS_APPLICATION_ID,
                    resourceConfiguration: {
                        entityName: CONTRACTS_ENTITY_NAME,
                        recordId: contract.ID,
                        contractNumber: contractLabel,
                    },
                    templateData: {
                        contractId: contract.ID,
                        contractNumber: contractLabel,
                        customerOrganization: contract.CustomerOrganization ?? null,
                        endDate: endDateStr,
                        renewalNoticeDeadline: deadlineStr,
                        daysUntilNoticeDeadline: contract.DaysUntilNoticeDeadline ?? null,
                        isInCancellationWindow: inCancellation,
                        autoRenew: contract.AutoRenew ?? false,
                    },
                },
                contextUser,
                engine,
            );

            if (sendResult.success) {
                summary.NotificationsSent++;
            } else if (sendResult.errors?.length) {
                summary.Errors.push(...sendResult.errors);
            }
        }
    }

    return summary;
}

/**
 * Notify Contracts / RevOps administrators when `Contracts.SweepRenewalTerms` returns
 * `PARTIAL` or `ERROR` (`Contracts: Renewal Terms Sweep Failed`). Deduplicates against
 * open (`ActionCompletedAt IS NULL`) sweep-failure alerts until a clean sweep resolves them.
 */
export async function NotifyRenewalTermsSweepFailed(
    input: SweepFailureNotificationInput,
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
    engine: NotificationEngineLike = defaultNotificationEngine(),
): Promise<SweepFailureNotificationSummary> {
    const summary: SweepFailureNotificationSummary = {
        NotificationsSent: 0,
        DuplicatesSkipped: 0,
        Errors: [],
    };

    const recipients = input.recipientUserIds
        ? deduplicateUserIds(input.recipientUserIds)
        : await ResolveContractNotificationRecipients('sweep_admins', {}, provider, contextUser);

    if (recipients.length === 0) return summary;

    const failedCount = input.sweep?.Failed.length ?? 0;
    const title =
        input.resultCode === 'PARTIAL'
            ? `Renewal terms sweep partially failed (${failedCount} subscription${failedCount === 1 ? '' : 's'})`
            : 'Renewal terms sweep failed with an error';

    const message = input.summary;

    for (const userId of recipients) {
        const alreadyOpen = await HasExistingNotification(
            {
                userId,
                resourceRecordId: SWEEP_RENEWAL_TERMS_ACTION_ID,
                notificationTypeId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.ID,
                onlyOpen: true,
            },
            provider,
            contextUser,
        );
        if (alreadyOpen) {
            summary.DuplicatesSkipped++;
            continue;
        }

        const sendResult = await SendUnifiedInboxNotification(
            {
                userId,
                typeNameOrId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name,
                title,
                message,
                priority: 'High',
                needsAction: true,
                resourceRecordId: SWEEP_RENEWAL_TERMS_ACTION_ID,
                resourceEntityName: ACTIONS_ENTITY_NAME,
                sourceApplicationId: CONTRACTS_APPLICATION_ID,
                resourceConfiguration: {
                    entityName: ACTIONS_ENTITY_NAME,
                    recordId: SWEEP_RENEWAL_TERMS_ACTION_ID,
                    actionName: 'Contracts.SweepRenewalTerms',
                    resultCode: input.resultCode,
                    failedCount,
                },
                templateData: {
                    resultCode: input.resultCode,
                    summary: input.summary,
                    errorMessage: input.errorMessage ?? null,
                    contractsChecked: input.sweep?.Contracts ?? 0,
                    updatedCount: input.sweep?.Updated ?? 0,
                    unchangedCount: input.sweep?.Unchanged ?? 0,
                    failedCount,
                    failures: input.sweep?.Failed ?? [],
                },
            },
            contextUser,
            engine,
        );

        if (sendResult.success) {
            summary.NotificationsSent++;
        } else if (sendResult.errors?.length) {
            summary.Errors.push(...sendResult.errors);
        }
    }

    return summary;
}

/**
 * Notify Contract owner & Finance lead when a contract non-renewal outcome is recorded
 * (`Contracts: Non-Renewal Recorded`, `priority: 'Normal'`, `needsAction: false`), AND
 * stamp `ActionCompletedAt` on any open `Contracts: Renewal Window Opening` notifications
 * for that contract.
 */
export async function NotifyNonRenewalRecorded(
    contract: ContractNotificationRow,
    options: NonRenewalNotificationOptions = {},
    provider: NotificationRunViewProvider = defaultRunViewProvider(),
    contextUser?: UserInfo,
    engine: NotificationEngineLike = defaultNotificationEngine(),
): Promise<NonRenewalNotificationSummary> {
    const summary: NonRenewalNotificationSummary = {
        NotificationsSent: 0,
        DuplicatesSkipped: 0,
        CompletedOpenRenewalNotifications: 0,
        Errors: [],
    };

    const stampRes = await CompleteRenewalWindowNotificationsForContract(
        contract.ID,
        provider,
        contextUser,
        options.completedAt,
    );
    summary.CompletedOpenRenewalNotifications = stampRes.StampedCount;

    const recipients = options.recipientUserIds
        ? deduplicateUserIds(options.recipientUserIds)
        : await ResolveContractNotificationRecipients(
              'non_renewal_owner_and_finance',
              {
                  contractId: contract.ID,
                  explicitUserIds: [contract.OwnerUserID, contract.FinanceLeadUserID],
              },
              provider,
              contextUser,
          );

    const contractLabel = contract.ContractNumber?.trim() || contract.ID;
    const customerPart = contract.CustomerOrganization ? ` (${contract.CustomerOrganization})` : '';
    const reason = options.reason ?? (contract.TerminatedDate ? 'Terminated' : 'Expired');
    const endDateStr = formatDateForMessage(contract.EndDate);
    const terminatedDateStr = formatDateForMessage(contract.TerminatedDate);

    const title = `Non-renewal recorded: ${contractLabel}${customerPart}`;
    const detail =
        reason === 'Terminated' && terminatedDateStr
            ? `was terminated effective ${terminatedDateStr}`
            : endDateStr
              ? `expired on ${endDateStr} without renewal`
              : `concluded with non-renewal outcome (${reason})`;
    const message = `Contract ${contractLabel}${customerPart} ${detail}. Non-renewal outcome has been recorded.`;

    for (const userId of recipients) {
        const alreadySent = await HasExistingNotification(
            {
                userId,
                resourceRecordId: contract.ID,
                notificationTypeId: CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.ID,
                onlyOpen: false,
            },
            provider,
            contextUser,
        );
        if (alreadySent) {
            summary.DuplicatesSkipped++;
            continue;
        }

        const sendResult = await SendUnifiedInboxNotification(
            {
                userId,
                typeNameOrId: CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.Name,
                title,
                message,
                priority: 'Normal',
                needsAction: false,
                resourceRecordId: contract.ID,
                resourceEntityName: CONTRACTS_ENTITY_NAME,
                sourceApplicationId: CONTRACTS_APPLICATION_ID,
                resourceConfiguration: {
                    entityName: CONTRACTS_ENTITY_NAME,
                    recordId: contract.ID,
                    contractNumber: contractLabel,
                    reason,
                },
                templateData: {
                    contractId: contract.ID,
                    contractNumber: contractLabel,
                    customerOrganization: contract.CustomerOrganization ?? null,
                    state: contract.State ?? null,
                    endDate: endDateStr,
                    terminatedDate: terminatedDateStr,
                    reason,
                },
            },
            contextUser,
            engine,
        );

        if (sendResult.success) {
            summary.NotificationsSent++;
        } else if (sendResult.errors?.length) {
            summary.Errors.push(...sendResult.errors);
        }
    }

    return summary;
}
