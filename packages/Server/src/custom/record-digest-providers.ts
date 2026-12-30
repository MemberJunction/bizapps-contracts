/**
 * @fileoverview BizApps Contracts Record Digest source providers (`contracts.org.active`,
 * `contracts.person.signatory`) with strict builder ∩ audience RLS/FLS framing, cumulative
 * examined-record budgets (zero unbudgeted lookahead), centralized deadline enforcement,
 * local-vs-global limit separation, strict ISO-8601 historical knowledge-cutoff hygiene,
 * linear-time Unicode-safe untrusted text sanitization, and startup-order-independent
 * registry wiring.
 * @module @mj-biz-apps/contracts-server
 */

import { createHash } from 'node:crypto';
import {
    EntityPermissionType,
    ProjectEntityValuesForUser,
    RunView,
    UserInfo,
    UserRoleInfo,
    type EntityInfo,
    type IMetadataProvider,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import {
    EscapeSQLString,
    GetGlobalObjectStore,
    IsValidUUID,
    NormalizeUUID,
    SafeJSONParse,
    UUIDsEqual,
} from '@memberjunction/global';
import type {
    mjBizAppsContractsContractEntityType,
    mjBizAppsContractsContractTemplateModificationEntityType,
} from '@mj-biz-apps/contracts-entities';

export type RecordDigestSourceKindLike = 'ForeignKey' | 'Graph' | 'Semantic' | 'Web' | 'Plugin';
export type RecordDigestTrustTierLike = 'High' | 'Medium' | 'Low' | 'External' | 'First Person';
export type RecordDigestIdentityStatusLike = 'Internal' | 'Confirmed' | 'User Confirmed' | 'Held' | 'Rejected';
export type RecordDigestLimitReasonLike = 'None' | 'Cost Cap' | 'Time Limit' | 'Depth Limit' | 'Record Limit';
export type RecordDigestEpochScopeKindLike =
    | 'Global'
    | 'Entity'
    | 'Role'
    | 'App'
    | 'Source'
    | 'Subject'
    | 'Consent'
    | 'License'
    | 'Purpose';

export interface RecordDigestBuildLimitsLike {
    MaxCostUSD: number;
    MaxDurationSeconds: number;
    MaxDepth: number;
    MaxRecords: number;
    IdentityMatchThreshold: number;
}

export interface RecordDigestProfileInputLike {
    Purpose: string;
    ReaderRoleID: string;
    ExcludedEntityNames?: readonly string[];
    ExcludedRecordIDs?: readonly string[];
    ExcludedSourceKeys?: readonly string[];
    KnowledgeCutoffISO?: string | null;
    SecurityPartition?: string | null;
}

export interface RecordDigestTypeSourceLike {
    SourceKey: string;
    OwnerApp: string;
    Kind: RecordDigestSourceKindLike;
    ProviderKey?: string | null;
    ProviderVersion?: string | null;
    SourceEntityID?: string | null;
    PathExpression?: string | null;
    FilterExpression?: string | null;
    AllowedFieldsJSON?: string | null;
    TrustTier: RecordDigestTrustTierLike;
    IdentityThreshold?: number | null;
    MaxRecords?: number | null;
    MaxDepth?: number | null;
    MaxCostUSD?: number | null;
    ConfigurationJSON?: string | null;
    Enabled: boolean;
}

export interface RecordDigestTypeLike {
    ID: string;
    TypeKey: string;
    Name: string;
    Purpose: string;
    OwnerApp: string;
}

export interface RecordDigestEvidenceItemLike {
    EvidenceID: string;
    SourceKey: string;
    SourceKind: RecordDigestSourceKindLike;
    OwnerApp: string;
    SourceEntityID?: string | null;
    SourceEntityName?: string | null;
    SourceRecordID?: string | null;
    SourceURI?: string | null;
    EvidenceLocator: string;
    Title: string;
    ExcerptText: string;
    SourceDateISO?: string | null;
    ObservedAtISO: string;
    TrustTier: RecordDigestTrustTierLike;
    IdentityStatus: RecordDigestIdentityStatusLike;
    ConfidenceScore: number;
    AccessRuleLabel: string;
    ContentFingerprint: string;
    ConflictGroup?: string | null;
    Metadata?: Record<string, unknown>;
}

export interface RecordDigestDisambiguationCandidateLike {
    CandidateID: string;
    DisplayName: string;
    SourceKey: string;
    SourceURI?: string | null;
    MatchScore: number;
    Threshold: number;
    Reason: string;
    ExcerptPreview: string;
    Status: 'Pending' | 'ConfirmedSame' | 'ConfirmedDifferent';
    ResolvedByUserID?: string | null;
    ResolvedAtISO?: string | null;
    ResolutionNotes?: string | null;
}

export interface RecordDigestRevocationDependencyLike {
    ScopeKind: RecordDigestEpochScopeKindLike;
    ScopeKey: string;
}

export interface RecordDigestSourceEstimateLike {
    EstimatedCostUSD: number;
    EstimatedRecords: number;
    MaxPossibleCostUSD: number;
}

export interface RecordDigestSourceValidationResultLike {
    Valid: boolean;
    Errors: string[];
}

export interface RecordDigestCollectionContextLike {
    DigestType: RecordDigestTypeLike;
    Source: RecordDigestTypeSourceLike;
    TargetEntityID: string;
    TargetEntityName: string;
    TargetRecordID: string;
    TargetRecordFields: Record<string, unknown>;
    BuildUser: UserInfo;
    ReaderRoleID: string;
    Provider: IMetadataProvider;
    Limits: RecordDigestBuildLimitsLike;
    RemainingCostUSD: number;
    RemainingRecords: number;
    DeadlineEpochMs: number;
    Profile: RecordDigestProfileInputLike;
    AllowedFields: readonly string[];
}

export interface RecordDigestCollectionResultLike {
    Evidence: RecordDigestEvidenceItemLike[];
    HeldCandidates: RecordDigestDisambiguationCandidateLike[];
    CostUSD: number;
    RecordsExamined: number;
    LimitHit?: RecordDigestLimitReasonLike | null;
    RevocationDependencies?: RecordDigestRevocationDependencyLike[];
    Checkpoint?: Record<string, unknown> | null;
}

/**
 * Structural contract identical to `@memberjunction/record-digests-base`'s
 * `IRecordDigestSourceProvider`, enabling OpenApps to compile cleanly against published MJ
 * while registering directly into live `RecordDigestSourceProviderRegistry` instances.
 */
export interface RecordDigestSourceProviderContract {
    readonly ProviderKey: string;
    readonly ProviderVersion: string;
    readonly SupportedKinds: readonly RecordDigestSourceKindLike[];

    ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike;
    Estimate?(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike>;
    Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike>;
}

export interface RecordDigestSourceProviderRegistryLike {
    Register(
        provider: RecordDigestSourceProviderContract,
        options?: { IsDefaultForKinds?: boolean },
    ): void;
    Get?(providerKey: string): RecordDigestSourceProviderContract | undefined;
    Has?(providerKey: string): boolean;
    List?(): RecordDigestSourceProviderContract[];
    ResolveForSource?(source: RecordDigestTypeSourceLike): RecordDigestSourceProviderContract | undefined;
}

export type ContractProjectionField = keyof mjBizAppsContractsContractEntityType;
export type ContractModificationProjectionField = keyof mjBizAppsContractsContractTemplateModificationEntityType;

type ContractProjectedRow = Partial<Record<ContractProjectionField, unknown>>;
type ModificationProjectedRow = Partial<Record<ContractModificationProjectionField, unknown>>;

export const CONTRACTS_DIGEST_OWNER_APP = 'BizApps Contracts';
export const CONTRACTS_DIGEST_TYPE_KEYS = Object.freeze({
    PERSON_PROFESSIONAL: 'common.person.professional',
    ORGANIZATION_PROFILE: 'common.organization.profile',
} as const);

export const CONTRACTS_DIGEST_PROVIDER_KEYS = Object.freeze({
    ORG_ACTIVE: 'contracts.org.active',
    PERSON_SIGNATORY: 'contracts.person.signatory',
} as const);

const REGISTRY_SINGLETON_GLOBAL_KEY = '___SINGLETON__RecordDigestSourceProviderRegistry';
const PENDING_PROVIDERS_GLOBAL_KEY = '___MJ_RECORD_DIGEST_PENDING_PROVIDERS__';
const REGISTRY_HOOK_GLOBAL_KEY = '___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__';

const ENTITY_ORGANIZATIONS = 'MJ_BizApps_Common: Organizations';
const ENTITY_PEOPLE = 'MJ_BizApps_Common: People';
const ENTITY_COMPANIES = 'MJ: Companies';
const ENTITY_CONTRACTS = 'MJ_BizApps_Contracts: Contracts';
const ENTITY_CONTRACT_TYPES = 'MJ_BizApps_Contracts: Contract Types';
const ENTITY_CONTRACT_TEMPLATES = 'MJ_BizApps_Contracts: Contract Templates';
const ENTITY_CONTRACT_TEMPLATE_PROVISIONS = 'MJ_BizApps_Contracts: Contract Template Provisions';
const ENTITY_CONTRACT_TEMPLATE_MODIFICATIONS = 'MJ_BizApps_Contracts: Contract Template Modifications';

const HARD_SOURCE_ROW_CAP = 50;
const DEFAULT_MAX_EXCERPT_CHARS = 1_200;

/** Strict ISO-8601 date (`YYYY-MM-DD`) or timestamp (`YYYY-MM-DDTHH:mm:ss(.sss)?(Z|±HH:MM)`). */
const STRICT_ISO_CUTOFF_RE =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Present-day derived columns on `vwContracts` that depend on current business date or
 * current scoring time; omitted during historical `KnowledgeCutoffISO` collection (H-05).
 */
const PRESENT_TIME_DERIVED_CONTRACT_FIELDS = new Set<string>([
    'state',
    'daystoend',
    'daysuntilnoticedeadline',
    'isincancellationwindow',
    'isawaitingdocument',
    'predictednonrenewalrisk',
    'predictedrenewalriskband',
    'supersededbycontract',
]);

/**
 * Safe, generated-entity-typed columns queried from `MJ_BizApps_Contracts: Contracts`.
 * Deliberately excludes internal working `Notes` and `SigningProviderURL`.
 * Includes FK IDs (`ContractTypeID`, `CompanyID`, `ContractTemplateID`, `ParentContractID`,
 * `SupersededByContractID`) so exclusion rules evaluate consistently across all represented
 * relationships (M-02).
 */
export const CONTRACT_SELECT_FIELDS: readonly ContractProjectionField[] = [
    'ID',
    'ContractNumber',
    'ContractTypeID',
    'ContractType',
    'CompanyID',
    'Company',
    'CustomerOrganizationID',
    'CustomerOrganization',
    'PrimaryContactPersonID',
    'PrimaryContactPerson',
    'ContractTemplateID',
    'ContractTemplate',
    'ParentContractID',
    'ParentContract',
    'SupersededByContractID',
    'SupersededByContract',
    'State',
    'EffectiveDate',
    'ExecutedDate',
    'EndDate',
    'TerminatedDate',
    'AutoRenew',
    'RenewalNoticeDays',
    'RenewalNoticeDeadline',
    'DaysUntilNoticeDeadline',
    'DaysToEnd',
    'CancellationWindowDays',
    'IsInCancellationWindow',
    'AnnualIncreasePercent',
    'CarryDiscountOnRenewal',
    'HasModifications',
    'IsAwaitingDocument',
    'PredictedNonRenewalRisk',
    'PredictedRenewalRiskBand',
    'Description',
    '__mj_UpdatedAt',
];

/**
 * Default safe allowlist for Contract evidence emission (excludes raw FK IDs not in
 * `AllowedFieldsJSON`, plus working `Notes` and `SigningProviderURL`).
 */
const CONTRACT_DEFAULT_ALLOWED_FIELDS: readonly ContractProjectionField[] = [
    'ID',
    'ContractNumber',
    'ContractType',
    'Company',
    'CustomerOrganizationID',
    'CustomerOrganization',
    'PrimaryContactPersonID',
    'PrimaryContactPerson',
    'ContractTemplate',
    'ParentContract',
    'SupersededByContract',
    'State',
    'EffectiveDate',
    'ExecutedDate',
    'EndDate',
    'TerminatedDate',
    'AutoRenew',
    'RenewalNoticeDays',
    'RenewalNoticeDeadline',
    'DaysUntilNoticeDeadline',
    'DaysToEnd',
    'CancellationWindowDays',
    'IsInCancellationWindow',
    'AnnualIncreasePercent',
    'CarryDiscountOnRenewal',
    'HasModifications',
    'IsAwaitingDocument',
    'PredictedNonRenewalRisk',
    'PredictedRenewalRiskBand',
    'Description',
    '__mj_UpdatedAt',
];

/**
 * Safe, generated-entity-typed columns queried from
 * `MJ_BizApps_Contracts: Contract Template Modifications` (excludes internal working `Notes`).
 */
export const CONTRACT_MODIFICATION_SELECT_FIELDS: readonly ContractModificationProjectionField[] = [
    'ID',
    'ContractID',
    'Contract',
    'ContractTemplateProvisionID',
    'ContractTemplateProvision',
    'ModificationText',
    '__mj_UpdatedAt',
];

const CONTRACT_MODIFICATION_FIELD_SET = new Set<string>(
    CONTRACT_MODIFICATION_SELECT_FIELDS.map((f) => f.toLowerCase()),
);

const LIVE_CONTRACT_ORDER_BY =
    "CASE State WHEN 'Active' THEN 0 WHEN 'Executed' THEN 1 WHEN 'Draft' THEN 2 WHEN 'Expired' THEN 3 WHEN 'Superseded' THEN 4 WHEN 'Terminated' THEN 5 ELSE 6 END ASC, EndDate DESC, EffectiveDate DESC, __mj_UpdatedAt DESC, ID ASC";

const HISTORICAL_CONTRACT_ORDER_BY = 'EndDate DESC, EffectiveDate DESC, __mj_UpdatedAt DESC, ID ASC';

interface ValidatedContractsOrgActiveConfig {
    includeModifications: boolean;
    activeStatesOnly: boolean;
    modificationAllowedFields: readonly ContractModificationProjectionField[];
}

interface ValidatedContractsPersonSignatoryConfig {
    activeStatesOnly: boolean;
}

interface EffectiveBudget {
    SourceCap: number;
    GlobalRemaining: number;
    MaxDepth: number;
    LimitHit: RecordDigestLimitReasonLike | null;
}

interface ParsedKnowledgeCutoff {
    ISO: string;
    DateOnly: string;
    EpochMs: number;
}

/**
 * ASCII-only lowercasing preserving 1:1 UTF-16 code unit offsets so Unicode characters whose
 * full case-folding expands in length (such as `İ` U+0130 -> `i\u0307`) never corrupt slice
 * indices (M-07).
 */
function asciiLowerPreservingLength(input: string): string {
    let out = '';
    for (let i = 0; i < input.length; i++) {
        const code = input.charCodeAt(i);
        if (code >= 65 && code <= 90) {
            out += String.fromCharCode(code + 32);
        } else {
            out += input[i];
        }
    }
    return out;
}

function isAsciiTagStart(ch: string | undefined): boolean {
    if (!ch) {
        return false;
    }
    const code = ch.charCodeAt(0);
    return (
        (code >= 65 && code <= 90) || // A-Z
        (code >= 97 && code <= 122) || // a-z
        ch === '/' ||
        ch === '!' ||
        ch === '?'
    );
}

/**
 * Linear-time scan for the closing `>` of a markup tag, skipping quoted attribute strings
 * (`"..."` / `'...'`) so attributes like `<span title="a > b">` do not truncate early (M-07).
 * Returns the index of the closing `>`, or `-1` if unclosed before end of input.
 */
function findTagCloseLinear(input: string, fromIndex: number): number {
    let quote: string | null = null;
    for (let j = fromIndex; j < input.length; j++) {
        const c = input[j];
        if (quote !== null) {
            if (c === quote) {
                quote = null;
            }
        } else if (c === '"' || c === "'") {
            quote = c;
        } else if (c === '>') {
            return j;
        }
    }
    return -1;
}

function stripHtmlBlock(input: string, tagName: string): string {
    const lower = asciiLowerPreservingLength(input);
    const openPrefix = `<${tagName}`;
    const closePrefix = `</${tagName}`;
    let out = '';
    let cursor = 0;
    while (cursor < input.length) {
        const start = lower.indexOf(openPrefix, cursor);
        if (start === -1) {
            out += input.slice(cursor);
            break;
        }
        const afterOpen = lower[start + openPrefix.length] ?? '';
        const isBoundary = afterOpen === '' || afterOpen === '>' || afterOpen === '/' || /\s/.test(afterOpen);
        if (!isBoundary) {
            out += input.slice(cursor, start + openPrefix.length);
            cursor = start + openPrefix.length;
            continue;
        }
        out += input.slice(cursor, start) + ' ';
        const openEnd = findTagCloseLinear(lower, start + openPrefix.length);
        if (openEnd === -1) {
            break;
        }
        let searchFrom = openEnd + 1;
        let closeEnd = -1;
        while (searchFrom < lower.length) {
            const closeStart = lower.indexOf(closePrefix, searchFrom);
            if (closeStart === -1) {
                break;
            }
            const nextCh = lower[closeStart + closePrefix.length] ?? '';
            if (nextCh === '>' || /\s/.test(nextCh)) {
                const gt = lower.indexOf('>', closeStart + closePrefix.length);
                closeEnd = gt === -1 ? lower.length : gt + 1;
                break;
            }
            searchFrom = closeStart + closePrefix.length;
        }
        if (closeEnd === -1) {
            break;
        }
        cursor = closeEnd;
    }
    return out;
}

/**
 * Linear-time HTML tag stripper that distinguishes markup tags (`<tag>`, `</tag>`, `<!--...-->`)
 * from ordinary contractual comparison operators (`< 100`, `<= 5%`, `<$50k`) and respects quoted
 * attribute values containing `>` (M-07). Every character is visited at most once in the outer
 * forward scan, guaranteeing O(n) worst-case complexity.
 */
function stripHtmlTagsLinear(input: string): string {
    let out = '';
    let i = 0;
    while (i < input.length) {
        const ch = input[i];
        if (ch === '<' && isAsciiTagStart(input[i + 1])) {
            const gt = findTagCloseLinear(input, i + 2);
            if (gt === -1) {
                // Unclosed trailing markup tag: drop remainder cleanly in O(n) total work.
                break;
            }
            out += ' ';
            i = gt + 1;
            continue;
        }
        out += ch;
        i += 1;
    }
    return out;
}

/**
 * Truncates `text` to at most `maxChars` UTF-16 code units with an ellipsis, never splitting a
 * UTF-16 surrogate pair so no lone/unpaired surrogates are ever emitted (M-07).
 */
function truncateWithoutSplittingSurrogate(text: string, maxChars: number): string {
    if (text.length <= maxChars) {
        return text;
    }
    if (maxChars <= 0) {
        return '';
    }
    let cut = maxChars - 1;
    if (cut > 0) {
        const lastCode = text.charCodeAt(cut - 1);
        if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
            cut -= 1;
        }
    }
    return text.slice(0, cut).trimEnd() + '…';
}

/** Linear-time, ReDoS-safe, Unicode-safe untrusted evidence text sanitizer. */
export function SanitizeDigestEvidenceText(
    rawText: string,
    maxChars: number = DEFAULT_MAX_EXCERPT_CHARS,
): string {
    if (!rawText) {
        return '';
    }
    const withoutBlocks = stripHtmlBlock(stripHtmlBlock(stripHtmlBlock(rawText, 'script'), 'style'), 'iframe');
    const stripped = stripHtmlTagsLinear(withoutBlocks)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    return truncateWithoutSplittingSurrogate(stripped, maxChars);
}

/**
 * Deterministic SHA-256 content fingerprint matching core Record Digests canonical evidence
 * serialization (`locator`, `excerpt`, `sourceDateISO`).
 */
export function ComputeContractsEvidenceFingerprint(
    locator: string,
    excerpt: string,
    sourceDateISO?: string | null,
): string {
    return createHash('sha256')
        .update(`${locator}\n${excerpt}\n${sourceDateISO ?? ''}`, 'utf8')
        .digest('hex');
}

function parseDateISO(value: unknown): string | null {
    if (value == null) {
        return null;
    }
    const d = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatDateOnly(value: unknown): string | null {
    const iso = parseDateISO(value);
    return iso ? iso.slice(0, 10) : null;
}

/**
 * Strictly validates `KnowledgeCutoffISO` against ISO-8601 syntax AND real calendar validity
 * (rejecting rolled-over dates like `2026-02-30`, non-ISO strings like `04/30/2026`, and
 * whitespace-only strings — only `null` or `undefined` means live collection) (H-05).
 */
function parseKnowledgeCutoff(rawCutoff: string | null | undefined, sourceKey: string): ParsedKnowledgeCutoff | null {
    if (rawCutoff == null) {
        return null;
    }
    const match = STRICT_ISO_CUTOFF_RE.exec(rawCutoff);
    if (!match) {
        throw new Error(
            `Record Digest source '${sourceKey}' received invalid KnowledgeCutoffISO '${rawCutoff}' (expected strict ISO-8601 date or timestamp).`,
        );
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hours = match[4] !== undefined ? Number(match[4]) : 0;
    const minutes = match[5] !== undefined ? Number(match[5]) : 0;
    const seconds = match[6] !== undefined ? Number(match[6]) : 0;
    const tz = match[8];

    // Verify exact calendar date (prevents `2026-02-30` from silently rolling over to March 2)
    const calendarCheck = new Date(Date.UTC(year, month - 1, day));
    if (
        calendarCheck.getUTCFullYear() !== year ||
        calendarCheck.getUTCMonth() + 1 !== month ||
        calendarCheck.getUTCDate() !== day
    ) {
        throw new Error(
            `Record Digest source '${sourceKey}' received non-existent calendar date in KnowledgeCutoffISO '${rawCutoff}'.`,
        );
    }
    if (hours > 23 || minutes > 59 || seconds > 59) {
        throw new Error(
            `Record Digest source '${sourceKey}' received out-of-range time in KnowledgeCutoffISO '${rawCutoff}'.`,
        );
    }
    if (tz && tz !== 'Z') {
        const tzHours = Number(tz.slice(1, 3));
        const tzMinutes = Number(tz.slice(4, 6));
        if (tzHours > 23 || tzMinutes > 59) {
            throw new Error(
                `Record Digest source '${sourceKey}' received out-of-range timezone offset in KnowledgeCutoffISO '${rawCutoff}'.`,
            );
        }
    }

    const normalizedInput = match[4] === undefined ? `${match[1]}-${match[2]}-${match[3]}T23:59:59.999Z` : rawCutoff;
    const epochMs = Date.parse(normalizedInput);
    if (Number.isNaN(epochMs)) {
        throw new Error(
            `Record Digest source '${sourceKey}' received unparseable KnowledgeCutoffISO '${rawCutoff}'.`,
        );
    }
    const iso = new Date(epochMs).toISOString();
    return {
        ISO: iso,
        DateOnly: iso.slice(0, 10),
        EpochMs: epochMs,
    };
}

function isAfterCutoff(dateISO: string | null, cutoff: ParsedKnowledgeCutoff | null): boolean {
    if (!dateISO || !cutoff) {
        return false;
    }
    const ts = Date.parse(dateISO);
    if (Number.isNaN(ts)) {
        return false;
    }
    return ts > cutoff.EpochMs;
}

function isDateOnlyAfterCutoff(dateOnly: string | null, cutoff: ParsedKnowledgeCutoff | null): boolean {
    if (!dateOnly || !cutoff) {
        return false;
    }
    return dateOnly > cutoff.DateOnly;
}

function isDeadlineExpired(context: RecordDigestCollectionContextLike): boolean {
    if (!Number.isFinite(context.DeadlineEpochMs)) {
        return true;
    }
    return Date.now() >= context.DeadlineEpochMs;
}

function resolveEffectiveBudget(context: RecordDigestCollectionContextLike): EffectiveBudget {
    if (isDeadlineExpired(context)) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: 0, LimitHit: 'Time Limit' };
    }
    const maxDepth = Math.min(
        context.Source.MaxDepth ?? context.Limits.MaxDepth,
        context.Limits.MaxDepth,
    );
    if (maxDepth < 1) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: 0, LimitHit: 'Depth Limit' };
    }
    const globalRemaining = Math.max(0, Math.floor(context.RemainingRecords));
    if (globalRemaining <= 0) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: maxDepth, LimitHit: 'Record Limit' };
    }
    const sourceMax = context.Source.MaxRecords != null
        ? Math.max(0, Math.floor(context.Source.MaxRecords))
        : globalRemaining;
    const sourceCap = Math.min(sourceMax, globalRemaining, HARD_SOURCE_ROW_CAP);
    // Local source MaxRecords === 0 skips this source without aborting sibling sources (H4).
    return { SourceCap: sourceCap, GlobalRemaining: globalRemaining, MaxDepth: maxDepth, LimitHit: null };
}

/**
 * Only signal global `'Record Limit'` when the shared build allowance (`GlobalRemaining`)
 * has been exhausted — hitting a smaller per-source `Source.MaxRecords` cap MUST return
 * `null` so `RecordDigestEngine` continues executing sibling sources (H4).
 */
function resolvePostCollectionLimitHit(
    timeExpired: boolean,
    examined: number,
    budget: EffectiveBudget,
): RecordDigestLimitReasonLike | null {
    if (timeExpired) {
        return 'Time Limit';
    }
    if (examined >= budget.GlobalRemaining) {
        return 'Record Limit';
    }
    return null;
}

function isSourceExcluded(context: RecordDigestCollectionContextLike): boolean {
    const normalized = context.Source.SourceKey.trim().toLowerCase();
    return Boolean(
        context.Profile.ExcludedSourceKeys?.some((k) => k.trim().toLowerCase() === normalized),
    );
}

function isEntityExcluded(entityName: string, context: RecordDigestCollectionContextLike): boolean {
    const normalized = entityName.trim().toLowerCase();
    return Boolean(
        context.Profile.ExcludedEntityNames?.some((e) => e.trim().toLowerCase() === normalized),
    );
}

function isRecordExcluded(recordId: string | null | undefined, context: RecordDigestCollectionContextLike): boolean {
    if (!recordId) {
        return false;
    }
    return Boolean(
        context.Profile.ExcludedRecordIDs?.some((excluded) => UUIDsEqual(excluded, recordId)),
    );
}

/**
 * Requires BOTH `context.ReaderRoleID` AND `context.Profile.ReaderRoleID` to be present,
 * valid UUIDs, and equal — failing closed if either is missing, malformed, or conflicting (H-01).
 */
function resolveValidatedReaderRoleId(context: RecordDigestCollectionContextLike): string | null {
    const direct = nonEmptyString(context.ReaderRoleID);
    const profile = nonEmptyString(context.Profile?.ReaderRoleID);
    if (!direct || !profile) {
        return null;
    }
    if (!IsValidUUID(direct) || !IsValidUUID(profile)) {
        return null;
    }
    if (!UUIDsEqual(direct, profile)) {
        return null;
    }
    return direct;
}

/**
 * Builds an audience-constrained `UserInfo` carrying `BuildUser`'s identity metadata and ALL
 * session row-security scopes (`TenantContext`, `MagicLinkScope`, `APIKeyActingContext`,
 * `APIKeyRowFilters`, `SupportAccessScope`, `ImpersonationContext`, `ReturningVisitorContext`,
 * `WidgetGuestContext`, anonymous flags), restricted strictly to `ReaderRoleID` with
 * `Type = 'User'` (never `'Owner'`), without mutating `context.BuildUser` (H-01).
 */
function buildAudienceScopedUser(context: RecordDigestCollectionContextLike, readerRoleId: string): UserInfo {
    const buildUser = context.BuildUser;
    const matchedRole = buildUser.UserRoles?.find(
        (r) => typeof r?.RoleID === 'string' && UUIDsEqual(r.RoleID, readerRoleId),
    );
    const audienceRole = new UserRoleInfo({
        UserID: buildUser.ID,
        RoleID: readerRoleId,
        User: buildUser.Name,
        Role: matchedRole?.Role ?? '',
    });
    const scoped = new UserInfo(context.Provider, {
        ID: buildUser.ID,
        Name: buildUser.Name,
        FirstName: buildUser.FirstName,
        LastName: buildUser.LastName,
        Title: buildUser.Title,
        Email: buildUser.Email,
        Type: 'User',
        IsActive: buildUser.IsActive,
        EmployeeID: buildUser.EmployeeID,
        LinkedEntityID: buildUser.LinkedEntityID,
        LinkedEntityRecordID: buildUser.LinkedEntityRecordID,
        UserRoles: [audienceRole],
    });
    if (buildUser.TenantContext !== undefined) {
        scoped.TenantContext = buildUser.TenantContext;
    }
    if (buildUser.MagicLinkScope !== undefined) {
        scoped.MagicLinkScope = buildUser.MagicLinkScope;
    }
    if (buildUser.APIKeyActingContext !== undefined) {
        scoped.APIKeyActingContext = buildUser.APIKeyActingContext;
    }
    if (buildUser.APIKeyRowFilters !== undefined) {
        scoped.APIKeyRowFilters = buildUser.APIKeyRowFilters;
    }
    if (buildUser.SupportAccessScope !== undefined) {
        scoped.SupportAccessScope = buildUser.SupportAccessScope;
    }
    if (buildUser.ImpersonationContext !== undefined) {
        scoped.ImpersonationContext = buildUser.ImpersonationContext;
    }
    if (buildUser.ReturningVisitorContext !== undefined) {
        scoped.ReturningVisitorContext = buildUser.ReturningVisitorContext;
    }
    if (buildUser.WidgetGuestContext !== undefined) {
        scoped.WidgetGuestContext = buildUser.WidgetGuestContext;
    }
    if (buildUser.IsMagicLinkAnonymous) {
        scoped.IsMagicLinkAnonymous = buildUser.IsMagicLinkAnonymous;
    }
    if (buildUser.AnonymousVisitorID !== undefined) {
        scoped.AnonymousVisitorID = buildUser.AnonymousVisitorID;
    }
    return scoped;
}

/**
 * Resolves any additional builder-specific entity RLS predicate (`BuildUser`) not already
 * enforced by `audienceUser`'s `ReaderRoleID` RLS predicate, so SQL executes the exact
 * row-level intersection `RLS(BuildUser) ∩ RLS(ReaderRoleID)` in one bounded query (H-01).
 */
function resolveBuilderIntersectionRlsClause(
    entity: EntityInfo,
    buildUser: UserInfo,
    audienceUser: UserInfo,
): string | null {
    if (typeof entity.GetUserRowLevelSecurityWhereClause !== 'function') {
        return null;
    }
    const buildRls = entity.GetUserRowLevelSecurityWhereClause(buildUser, EntityPermissionType.Read, '')?.trim();
    if (!buildRls) {
        return null;
    }
    const audienceRls = entity.GetUserRowLevelSecurityWhereClause(audienceUser, EntityPermissionType.Read, '')?.trim();
    if (audienceRls && buildRls === audienceRls) {
        return null;
    }
    return `(${buildRls})`;
}

/**
 * Verifies BOTH `buildUser` and `audienceUser` (`ReaderRoleID`) hold `CanRead` on `entityName`,
 * enforcing `BuildUser ∩ ReaderRoleID` entity-level authorization (H-01).
 */
function resolveReadableEntity(
    provider: IMetadataProvider,
    entityName: string,
    buildUser: UserInfo,
    audienceUser: UserInfo,
): EntityInfo | null {
    const entity = provider.EntityByName(entityName);
    if (!entity) {
        return null;
    }
    if (!entity.GetUserPermisions(buildUser)?.CanRead) {
        return null;
    }
    if (!entity.GetUserPermisions(audienceUser)?.CanRead) {
        return null;
    }
    return entity;
}

/**
 * Projects a row through the exact intersection:
 * `FLS(buildUser) ∩ FLS(audienceUser) ∩ effectiveAllowedFields`,
 * checking the deadline during projection (H-01, H-02, H-04).
 */
function projectAllowedFields<TField extends string>(
    provider: IMetadataProvider,
    entity: EntityInfo,
    rawRow: Record<string, unknown>,
    buildUser: UserInfo,
    audienceUser: UserInfo,
    allowedFields: readonly string[],
    fallbackSafeFields: readonly TField[],
    context: RecordDigestCollectionContextLike,
): Partial<Record<TField, unknown>> | null {
    if (isDeadlineExpired(context)) {
        return null;
    }
    const buildProjected = ProjectEntityValuesForUser(provider, entity, rawRow, buildUser) ?? {};
    if (isDeadlineExpired(context)) {
        return null;
    }
    const audienceProjected = ProjectEntityValuesForUser(provider, entity, buildProjected, audienceUser) ?? {};
    const effectiveAllowed = allowedFields && allowedFields.length > 0 ? allowedFields : fallbackSafeFields;
    const allowSet = new Set(effectiveAllowed.map((f) => f.trim().toLowerCase()));
    const filtered: Partial<Record<TField, unknown>> = {};
    for (const [key, value] of Object.entries(audienceProjected)) {
        if (isDeadlineExpired(context)) {
            return null;
        }
        if (allowSet.has(key.toLowerCase())) {
            filtered[key as TField] = value;
        }
    }
    return filtered;
}

function nonEmptyString(value: unknown): string | null {
    if (value == null) {
        return null;
    }
    const s = String(value).trim();
    return s.length > 0 ? s : null;
}

function finiteNumber(value: unknown): number | null {
    if (value == null || value === '') {
        return null;
    }
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function optionalBoolean(value: unknown): boolean | null {
    if (value === true || value === 1 || value === '1') {
        return true;
    }
    if (value === false || value === 0 || value === '0') {
        return false;
    }
    return null;
}

function formatPercent(value: number): string {
    const rounded = Number(value.toFixed(2));
    return `${rounded}%`;
}

function formatDateSpan(start: unknown, end: unknown): string | null {
    const s = formatDateOnly(start);
    const e = formatDateOnly(end);
    if (s && e) {
        return `${s} to ${e}`;
    }
    if (s) {
        return `effective ${s}`;
    }
    if (e) {
        return `through ${e}`;
    }
    return null;
}

function buildRevocationDependencies(
    source: RecordDigestTypeSourceLike,
    entities: ReadonlyArray<EntityInfo | null>,
): RecordDigestRevocationDependencyLike[] {
    const deps: RecordDigestRevocationDependencyLike[] = [
        { ScopeKind: 'App', ScopeKey: source.OwnerApp || CONTRACTS_DIGEST_OWNER_APP },
        { ScopeKind: 'Source', ScopeKey: source.SourceKey },
    ];
    const seenEntityKeys = new Set<string>();
    for (const entity of entities) {
        if (!entity) {
            continue;
        }
        const normalizedKey = NormalizeUUID(entity.ID);
        if (seenEntityKeys.has(normalizedKey)) {
            continue;
        }
        seenEntityKeys.add(normalizedKey);
        deps.push({ ScopeKind: 'Entity', ScopeKey: entity.ID });
    }
    return deps;
}

function parsePlainObjectConfig(rawJson: string | null | undefined): Record<string, unknown> | null {
    if (!rawJson?.trim()) {
        return {};
    }
    const parsed = SafeJSONParse<unknown>(rawJson);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return null;
    }
    return parsed as Record<string, unknown>;
}

/**
 * Shared validator + parser for `contracts.org.active`.
 * Requires an explicit non-empty `modificationAllowedFields` allowlist whenever
 * `includeModifications` is enabled (true by default), rejecting permissive defaults (H-02, M-04).
 */
function validateAndParseOrgConfig(source: RecordDigestTypeSourceLike): {
    validation: RecordDigestSourceValidationResultLike;
    config?: ValidatedContractsOrgActiveConfig;
} {
    const errors: string[] = [];
    const obj = parsePlainObjectConfig(source.ConfigurationJSON);
    if (!obj) {
        errors.push(`Source '${source.SourceKey}' ConfigurationJSON must be a JSON object.`);
        return { validation: { Valid: false, Errors: errors } };
    }
    const allowedKeys = new Set(['includeModifications', 'activeStatesOnly', 'modificationAllowedFields']);
    let modificationAllowedFields: ContractModificationProjectionField[] | null = null;

    for (const [k, v] of Object.entries(obj)) {
        if (!allowedKeys.has(k)) {
            errors.push(`Source '${source.SourceKey}' has unsupported configuration key '${k}'.`);
            continue;
        }
        if (k === 'includeModifications' || k === 'activeStatesOnly') {
            if (typeof v !== 'boolean') {
                errors.push(`Source '${source.SourceKey}' configuration '${k}' must be a boolean.`);
            }
        } else if (k === 'modificationAllowedFields') {
            if (!Array.isArray(v) || v.length === 0) {
                errors.push(`Source '${source.SourceKey}' configuration 'modificationAllowedFields' must be a non-empty string array.`);
                continue;
            }
            const parsedFields: ContractModificationProjectionField[] = [];
            for (const entry of v) {
                if (typeof entry !== 'string' || !CONTRACT_MODIFICATION_FIELD_SET.has(entry.trim().toLowerCase())) {
                    errors.push(
                        `Source '${source.SourceKey}' configuration 'modificationAllowedFields' contains unsupported field '${String(entry)}'.`,
                    );
                } else {
                    const canonical = CONTRACT_MODIFICATION_SELECT_FIELDS.find(
                        (f) => f.toLowerCase() === entry.trim().toLowerCase(),
                    );
                    if (canonical) {
                        parsedFields.push(canonical);
                    }
                }
            }
            modificationAllowedFields = parsedFields;
        }
    }

    const includeModifications = obj['includeModifications'] !== false;
    if (includeModifications && modificationAllowedFields === null) {
        errors.push(
            `Source '${source.SourceKey}' requires an explicit 'modificationAllowedFields' array when 'includeModifications' is enabled.`,
        );
    }

    if (errors.length > 0) {
        return { validation: { Valid: false, Errors: errors } };
    }

    return {
        validation: { Valid: true, Errors: [] },
        config: {
            includeModifications,
            activeStatesOnly: obj['activeStatesOnly'] === true,
            modificationAllowedFields: modificationAllowedFields ?? [],
        },
    };
}

function validateAndParsePersonConfig(source: RecordDigestTypeSourceLike): {
    validation: RecordDigestSourceValidationResultLike;
    config?: ValidatedContractsPersonSignatoryConfig;
} {
    const errors: string[] = [];
    const obj = parsePlainObjectConfig(source.ConfigurationJSON);
    if (!obj) {
        errors.push(`Source '${source.SourceKey}' ConfigurationJSON must be a JSON object.`);
        return { validation: { Valid: false, Errors: errors } };
    }
    for (const [k, v] of Object.entries(obj)) {
        if (k !== 'activeStatesOnly') {
            errors.push(`Source '${source.SourceKey}' has unsupported configuration key '${k}'.`);
        } else if (typeof v !== 'boolean') {
            errors.push(`Source '${source.SourceKey}' configuration 'activeStatesOnly' must be a boolean.`);
        }
    }
    if (errors.length > 0) {
        return { validation: { Valid: false, Errors: errors } };
    }
    return {
        validation: { Valid: true, Errors: [] },
        config: {
            activeStatesOnly: obj['activeStatesOnly'] === true,
        },
    };
}

function isSupportedTargetEntity(targetEntityName: string, expectedEntityName: string): boolean {
    return targetEntityName.trim().toLowerCase() === expectedEntityName.trim().toLowerCase();
}

function assertRunViewSuccess(
    res: { Success: boolean; ErrorMessage?: string },
    entityName: string,
    sourceKey: string,
): void {
    if (!res.Success) {
        throw new Error(
            `Record Digest source '${sourceKey}' failed querying '${entityName}': ${res.ErrorMessage ?? 'unknown error'}`,
        );
    }
}

/**
 * Centralized deadline-aware query executor (H-03, H-04, M-01):
 * - Always sets `CacheLocal: false`, `ResultType: 'simple'`, and `SkipTotalRowCount: true`.
 * - Checks deadline immediately before the `await`.
 * - Checks `assertRunViewSuccess` BEFORE deadline expiry on return so late query errors always propagate (M-01).
 * - Checks deadline immediately after verifying success.
 */
async function executeBoundedRunView(
    rv: RunView,
    params: Omit<RunViewParams, 'CacheLocal' | 'ResultType' | 'SkipTotalRowCount'>,
    audienceUser: UserInfo,
    context: RecordDigestCollectionContextLike,
): Promise<{ Expired: true; Results: Record<string, unknown>[] } | { Expired: false; Results: Record<string, unknown>[] }> {
    if (isDeadlineExpired(context)) {
        return { Expired: true, Results: [] };
    }
    const res: RunViewResult<Record<string, unknown>> = await rv.RunView<Record<string, unknown>>(
        {
            ...params,
            CacheLocal: false,
            ResultType: 'simple',
            SkipTotalRowCount: true,
        },
        audienceUser,
    );
    // M-01: Always propagate query failure even if the deadline elapsed while awaiting.
    assertRunViewSuccess(res, params.EntityName ?? 'Unknown', context.Source.SourceKey);
    if (isDeadlineExpired(context)) {
        return { Expired: true, Results: [] };
    }
    return { Expired: false, Results: res.Results ?? [] };
}

function buildContractSelectFieldsForQuery(cutoff: ParsedKnowledgeCutoff | null): ContractProjectionField[] {
    if (!cutoff) {
        return [...CONTRACT_SELECT_FIELDS];
    }
    return CONTRACT_SELECT_FIELDS.filter(
        (field) => !PRESENT_TIME_DERIVED_CONTRACT_FIELDS.has(field.toLowerCase()),
    );
}

function buildContractCutoffFilterClauses(
    cutoff: ParsedKnowledgeCutoff | null,
    activeStatesOnly: boolean,
): string[] {
    const clauses: string[] = [];
    if (!cutoff) {
        if (activeStatesOnly) {
            clauses.push(`State IN ('Active', 'Executed')`);
        }
        return clauses;
    }

    const safeIso = EscapeSQLString(cutoff.ISO);
    const safeDate = EscapeSQLString(cutoff.DateOnly);
    clauses.push(`(__mj_UpdatedAt IS NULL OR __mj_UpdatedAt <= '${safeIso}')`);
    clauses.push(`(ExecutedDate IS NULL OR ExecutedDate <= '${safeDate}')`);
    if (activeStatesOnly) {
        // H-05: Exclude unsigned undated drafts where both ExecutedDate and EffectiveDate are NULL.
        clauses.push(`(ExecutedDate IS NOT NULL OR EffectiveDate IS NOT NULL)`);
        clauses.push(`(EffectiveDate IS NULL OR EffectiveDate <= '${safeDate}')`);
        clauses.push(`(EndDate IS NULL OR EndDate >= '${safeDate}')`);
        clauses.push(`(TerminatedDate IS NULL OR TerminatedDate > '${safeDate}')`);
    }
    return clauses;
}

function isContractRowAfterCutoff(
    raw: Record<string, unknown>,
    cutoff: ParsedKnowledgeCutoff | null,
    activeStatesOnly: boolean,
): boolean {
    if (!cutoff) {
        return false;
    }
    const updatedISO = parseDateISO(raw['__mj_UpdatedAt']);
    if (isAfterCutoff(updatedISO, cutoff)) {
        return true;
    }
    const executedDateOnly = formatDateOnly(raw['ExecutedDate']);
    if (isDateOnlyAfterCutoff(executedDateOnly, cutoff)) {
        return true;
    }
    const effectiveDateOnly = formatDateOnly(raw['EffectiveDate']);
    if (!updatedISO && !executedDateOnly && isDateOnlyAfterCutoff(effectiveDateOnly, cutoff)) {
        return true;
    }
    if (activeStatesOnly) {
        // H-05: Unsigned draft with neither ExecutedDate nor EffectiveDate is not active at cutoff.
        if (!executedDateOnly && !effectiveDateOnly) {
            return true;
        }
        if (isDateOnlyAfterCutoff(effectiveDateOnly, cutoff)) {
            return true;
        }
        const endDateOnly = formatDateOnly(raw['EndDate']);
        if (endDateOnly && endDateOnly < cutoff.DateOnly) {
            return true;
        }
        const terminatedDateOnly = formatDateOnly(raw['TerminatedDate']);
        if (terminatedDateOnly && terminatedDateOnly <= cutoff.DateOnly) {
            return true;
        }
    }
    return false;
}

interface ContractEvidenceFormatOptions {
    Perspective: 'organization' | 'primaryContact';
    Cutoff: ParsedKnowledgeCutoff | null;
    RedactContractType: boolean;
    RedactPrimaryContact: boolean;
    RedactCompany: boolean;
    RedactTemplate: boolean;
    RedactParentContract: boolean;
    RedactSupersededBy: boolean;
}

function buildContractEvidenceItem(
    context: RecordDigestCollectionContextLike,
    contractEntity: EntityInfo,
    rowId: string,
    fields: ContractProjectedRow,
    observedAtISO: string,
    options: ContractEvidenceFormatOptions,
): RecordDigestEvidenceItemLike | null {
    if (isDeadlineExpired(context)) {
        return null;
    }
    const isHistorical = options.Cutoff !== null;

    const contractNumber = nonEmptyString(fields.ContractNumber);
    const contractType = options.RedactContractType ? null : nonEmptyString(fields.ContractType);
    const state = isHistorical ? null : nonEmptyString(fields.State);
    const customerOrg = nonEmptyString(fields.CustomerOrganization);
    const primaryContact = options.RedactPrimaryContact ? null : nonEmptyString(fields.PrimaryContactPerson);
    const company = options.RedactCompany ? null : nonEmptyString(fields.Company);
    const template = options.RedactTemplate ? null : nonEmptyString(fields.ContractTemplate);
    const parentContract = options.RedactParentContract ? null : nonEmptyString(fields.ParentContract);
    const supersededBy = (isHistorical || options.RedactSupersededBy) ? null : nonEmptyString(fields.SupersededByContract);
    const executedDate = formatDateOnly(fields.ExecutedDate);
    const termSpan = formatDateSpan(fields.EffectiveDate, fields.EndDate);
    const rawTerminatedDate = formatDateOnly(fields.TerminatedDate);
    const terminatedDate = isDateOnlyAfterCutoff(rawTerminatedDate, options.Cutoff) ? null : rawTerminatedDate;
    const daysToEnd = isHistorical ? null : finiteNumber(fields.DaysToEnd);
    const autoRenew = optionalBoolean(fields.AutoRenew);
    const renewalNoticeDays = finiteNumber(fields.RenewalNoticeDays);
    const renewalNoticeDeadline = formatDateOnly(fields.RenewalNoticeDeadline);
    const daysUntilNotice = isHistorical ? null : finiteNumber(fields.DaysUntilNoticeDeadline);
    const cancellationWindowDays = finiteNumber(fields.CancellationWindowDays);
    const inCancellationWindow = isHistorical ? null : optionalBoolean(fields.IsInCancellationWindow);
    const annualIncreasePercent = finiteNumber(fields.AnnualIncreasePercent);
    const carryDiscountOnRenewal = optionalBoolean(fields.CarryDiscountOnRenewal);
    const hasModifications = optionalBoolean(fields.HasModifications);
    const awaitingDocument = isHistorical ? null : optionalBoolean(fields.IsAwaitingDocument);
    const riskBand = isHistorical ? null : nonEmptyString(fields.PredictedRenewalRiskBand);
    const riskScore = isHistorical ? null : finiteNumber(fields.PredictedNonRenewalRisk);
    const description = nonEmptyString(fields.Description);

    const label = contractNumber ?? 'Commercial Contract';
    const headerParts: string[] = [label];
    if (contractType) {
        headerParts.push(`(${contractType})`);
    }
    const parts: string[] = [headerParts.join(' ')];

    if (options.Perspective === 'primaryContact' && customerOrg) {
        parts.push(`customer: ${customerOrg}`);
    }
    if (state) {
        parts.push(`state: ${state}`);
    }
    if (company) {
        parts.push(`selling company: ${company}`);
    }
    if (options.Perspective === 'organization' && primaryContact) {
        parts.push(`primary contact: ${primaryContact}`);
    }
    if (template) {
        parts.push(`template: ${template}`);
    }
    if (parentContract) {
        parts.push(`amends: ${parentContract}`);
    }
    if (supersededBy) {
        parts.push(`superseded by: ${supersededBy}`);
    }
    if (executedDate) {
        parts.push(`executed: ${executedDate}`);
    }
    if (termSpan) {
        parts.push(`term: ${termSpan}`);
    }
    if (terminatedDate) {
        parts.push(`terminated: ${terminatedDate}`);
    }
    if (daysToEnd != null) {
        parts.push(`days to end: ${Math.round(daysToEnd)}`);
    }
    if (autoRenew != null) {
        parts.push(`auto-renew: ${autoRenew ? 'yes' : 'no'}`);
    }
    if (renewalNoticeDays != null || renewalNoticeDeadline != null || daysUntilNotice != null) {
        const noticePieces: string[] = [];
        if (renewalNoticeDays != null) {
            noticePieces.push(`${Math.round(renewalNoticeDays)}d notice`);
        }
        if (renewalNoticeDeadline) {
            noticePieces.push(`deadline ${renewalNoticeDeadline}`);
        }
        if (daysUntilNotice != null) {
            noticePieces.push(
                daysUntilNotice < 0
                    ? `${Math.abs(Math.round(daysUntilNotice))}d past notice deadline`
                    : `${Math.round(daysUntilNotice)}d until notice deadline`,
            );
        }
        parts.push(`renewal notice: ${noticePieces.join(', ')}`);
    }
    if (cancellationWindowDays != null) {
        parts.push(
            `cancellation window: ${Math.round(cancellationWindowDays)}d${inCancellationWindow ? ' (currently in window)' : ''}`,
        );
    } else if (inCancellationWindow) {
        parts.push('in cancellation window');
    }
    if (annualIncreasePercent != null) {
        parts.push(`annual increase: ${formatPercent(annualIncreasePercent)}`);
    }
    if (carryDiscountOnRenewal === true) {
        parts.push('carries discount on renewal: yes');
    }
    if (riskBand) {
        const scoreSuffix = riskScore != null ? ` (${Math.round(riskScore * 100)}%)` : '';
        parts.push(`renewal risk: ${riskBand}${scoreSuffix}`);
    } else if (riskScore != null) {
        parts.push(`predicted non-renewal risk: ${Math.round(riskScore * 100)}%`);
    }
    if (hasModifications != null) {
        parts.push(`negotiated modifications: ${hasModifications ? 'yes' : 'none'}`);
    }
    if (awaitingDocument === true) {
        parts.push('awaiting executed document');
    }
    if (description) {
        parts.push(`summary: ${description}`);
    }

    // If FLS + AllowedFields stripped every substantive field, omit the empty stub.
    if (parts.length <= 1 && !contractNumber) {
        return null;
    }

    if (isDeadlineExpired(context)) {
        return null;
    }
    const excerpt = SanitizeDigestEvidenceText(parts.join('; '));
    if (!excerpt || isDeadlineExpired(context)) {
        return null;
    }

    const titleSegments: string[] = [label];
    if (contractType) {
        titleSegments.push(contractType);
    }
    if (options.Perspective === 'primaryContact' && customerOrg) {
        titleSegments.push(customerOrg);
    } else if (state) {
        titleSegments.push(state);
    }

    const title = SanitizeDigestEvidenceText(titleSegments.join(' — '), 200);
    if (isDeadlineExpired(context)) {
        return null;
    }

    // H-05: Never emit a post-cutoff EffectiveDate (or any post-cutoff date) as SourceDateISO.
    const candidateSourceDates = [
        parseDateISO(fields.__mj_UpdatedAt),
        parseDateISO(fields.ExecutedDate),
        parseDateISO(fields.EffectiveDate),
    ];
    const sourceDateISO =
        candidateSourceDates.find((d) => d !== null && !isAfterCutoff(d, options.Cutoff)) ?? null;

    const locator = `${ENTITY_CONTRACTS}:${rowId}`;
    const metadata: Record<string, unknown> = {};
    if (contractNumber) metadata['contractNumber'] = SanitizeDigestEvidenceText(contractNumber, 100);
    if (contractType) metadata['contractType'] = SanitizeDigestEvidenceText(contractType, 100);
    if (state) metadata['state'] = SanitizeDigestEvidenceText(state, 50);
    if (autoRenew != null) metadata['autoRenew'] = autoRenew;
    if (renewalNoticeDays != null) metadata['renewalNoticeDays'] = Math.round(renewalNoticeDays);
    if (renewalNoticeDeadline) metadata['renewalNoticeDeadline'] = renewalNoticeDeadline;
    if (daysUntilNotice != null) metadata['daysUntilNoticeDeadline'] = Math.round(daysUntilNotice);
    if (cancellationWindowDays != null) metadata['cancellationWindowDays'] = Math.round(cancellationWindowDays);
    if (annualIncreasePercent != null) metadata['annualIncreasePercent'] = annualIncreasePercent;
    if (riskBand) metadata['predictedRenewalRiskBand'] = SanitizeDigestEvidenceText(riskBand, 30);
    if (hasModifications != null) metadata['hasModifications'] = hasModifications;

    const fingerprint = ComputeContractsEvidenceFingerprint(locator, excerpt, sourceDateISO);
    if (isDeadlineExpired(context)) {
        return null;
    }

    return {
        EvidenceID: `${context.Source.SourceKey}:${rowId}`,
        SourceKey: context.Source.SourceKey,
        SourceKind: context.Source.Kind,
        OwnerApp: context.Source.OwnerApp || CONTRACTS_DIGEST_OWNER_APP,
        SourceEntityID: contractEntity.ID,
        SourceEntityName: contractEntity.Name,
        SourceRecordID: rowId,
        EvidenceLocator: locator,
        Title: title,
        ExcerptText: excerpt,
        SourceDateISO: sourceDateISO,
        ObservedAtISO: observedAtISO,
        TrustTier: context.Source.TrustTier,
        IdentityStatus: 'Internal',
        ConfidenceScore: 1.0,
        AccessRuleLabel: options.Perspective === 'organization'
            ? 'BizApps Contracts Organization Agreement (RLS + FLS)'
            : 'BizApps Contracts Primary Contact Agreement (RLS + FLS)',
        ContentFingerprint: fingerprint,
        Metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
}

/**
 * Collects commercial agreements for a `MJ_BizApps_Common: Organizations` record via
 * `MJ_BizApps_Contracts: Contracts` (`CustomerOrganizationID`) and optionally key negotiated
 * clause deviations from `MJ_BizApps_Contracts: Contract Template Modifications` (at depth >= 2)
 * within a single cumulative examined-record budget and strict `BuildUser ∩ ReaderRoleID` RLS/FLS framing.
 */
export class ContractsOrgActiveDigestProvider implements RecordDigestSourceProviderContract {
    public readonly ProviderKey = CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE;
    public readonly ProviderVersion = '1.0.0';
    public readonly SupportedKinds = ['Plugin'] as const;

    public ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike {
        return validateAndParseOrgConfig(source).validation;
    }

    public async Estimate(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike> {
        const budget = resolveEffectiveBudget(context);
        return { EstimatedCostUSD: 0, EstimatedRecords: budget.SourceCap, MaxPossibleCostUSD: 0 };
    }

    public async Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike> {
        if (isSourceExcluded(context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!isSupportedTargetEntity(context.TargetEntityName, ENTITY_ORGANIZATIONS)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (isEntityExcluded(ENTITY_ORGANIZATIONS, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!IsValidUUID(context.TargetRecordID) || isRecordExcluded(context.TargetRecordID, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const parsedConfig = validateAndParseOrgConfig(context.Source);
        if (!parsedConfig.validation.Valid || !parsedConfig.config) {
            throw new Error(
                `Invalid configuration for Record Digest source '${context.Source.SourceKey}': ${parsedConfig.validation.Errors.join('; ')}`,
            );
        }
        const config = parsedConfig.config;
        const cutoff = parseKnowledgeCutoff(context.Profile.KnowledgeCutoffISO, context.Source.SourceKey);

        const budget = resolveEffectiveBudget(context);
        if (budget.LimitHit || budget.SourceCap <= 0) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0, LimitHit: budget.LimitHit };
        }
        if (isEntityExcluded(ENTITY_CONTRACTS, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const readerRoleId = resolveValidatedReaderRoleId(context);
        if (!readerRoleId) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const audienceUser = buildAudienceScopedUser(context, readerRoleId);

        const contractEntity = resolveReadableEntity(
            context.Provider,
            ENTITY_CONTRACTS,
            context.BuildUser,
            audienceUser,
        );
        if (!contractEntity) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        // M-03: Organization -> Contract is hop 1; Contract -> Modification requires MaxDepth >= 2.
        const canTraverseModifications =
            config.includeModifications &&
            budget.MaxDepth >= 2 &&
            !isEntityExcluded(ENTITY_CONTRACT_TEMPLATE_MODIFICATIONS, context);
        const modEntity = canTraverseModifications
            ? resolveReadableEntity(
                context.Provider,
                ENTITY_CONTRACT_TEMPLATE_MODIFICATIONS,
                context.BuildUser,
                audienceUser,
            )
            : null;

        const revDeps = buildRevocationDependencies(context.Source, [contractEntity, modEntity]);
        const rv = RunView.FromMetadataProvider(context.Provider);
        const safeOrgId = EscapeSQLString(context.TargetRecordID);
        const filterClauses: string[] = [
            `CustomerOrganizationID = '${safeOrgId}'`,
            ...buildContractCutoffFilterClauses(cutoff, config.activeStatesOnly),
        ];
        const builderContractRls = resolveBuilderIntersectionRlsClause(
            contractEntity,
            context.BuildUser,
            audienceUser,
        );
        if (builderContractRls) {
            filterClauses.push(builderContractRls);
        }

        const contractQuery = await executeBoundedRunView(
            rv,
            {
                EntityName: ENTITY_CONTRACTS,
                Fields: buildContractSelectFieldsForQuery(cutoff),
                ExtraFilter: filterClauses.join(' AND '),
                OrderBy: cutoff ? HISTORICAL_CONTRACT_ORDER_BY : LIVE_CONTRACT_ORDER_BY,
                MaxRows: budget.SourceCap,
            },
            audienceUser,
            context,
        );
        if (contractQuery.Expired) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const observedAtISO = new Date().toISOString();
        const evidence: RecordDigestEvidenceItemLike[] = [];
        const modifiedContractIds: string[] = [];
        let examined = 0;
        let timeExpired = false;

        const peopleEntityExcluded = isEntityExcluded(ENTITY_PEOPLE, context);
        const companyEntityExcluded = isEntityExcluded(ENTITY_COMPANIES, context);
        const contractTypeEntityExcluded = isEntityExcluded(ENTITY_CONTRACT_TYPES, context);
        const templateEntityExcluded = isEntityExcluded(ENTITY_CONTRACT_TEMPLATES, context);
        const provisionEntityExcluded = isEntityExcluded(ENTITY_CONTRACT_TEMPLATE_PROVISIONS, context);

        const contractRows = contractQuery.Results;
        for (let i = 0; i < contractRows.length; i++) {
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (examined >= budget.SourceCap) {
                break;
            }
            // H-03: Only index into `contractRows[i]` AFTER verifying remaining budget and deadline.
            const raw = contractRows[i];
            examined += 1;

            const rowId = nonEmptyString(raw['ID']);
            if (!rowId || isRecordExcluded(rowId, context)) {
                continue;
            }
            if (isContractRowAfterCutoff(raw, cutoff, config.activeStatesOnly)) {
                continue;
            }

            const fields = projectAllowedFields<ContractProjectionField>(
                context.Provider,
                contractEntity,
                raw,
                context.BuildUser,
                audienceUser,
                context.AllowedFields,
                CONTRACT_DEFAULT_ALLOWED_FIELDS,
                context,
            );
            if (!fields) {
                timeExpired = true;
                break;
            }

            const item = buildContractEvidenceItem(
                context,
                contractEntity,
                rowId,
                fields,
                observedAtISO,
                {
                    Perspective: 'organization',
                    Cutoff: cutoff,
                    RedactContractType: contractTypeEntityExcluded || isRecordExcluded(nonEmptyString(raw['ContractTypeID']), context),
                    RedactPrimaryContact: peopleEntityExcluded || isRecordExcluded(nonEmptyString(raw['PrimaryContactPersonID']), context),
                    RedactCompany: companyEntityExcluded || isRecordExcluded(nonEmptyString(raw['CompanyID']), context),
                    RedactTemplate: templateEntityExcluded || isRecordExcluded(nonEmptyString(raw['ContractTemplateID']), context),
                    RedactParentContract: isRecordExcluded(nonEmptyString(raw['ParentContractID']), context),
                    RedactSupersededBy: isRecordExcluded(nonEmptyString(raw['SupersededByContractID']), context),
                },
            );
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (!item) {
                continue;
            }
            evidence.push(item);

            // Only query negotiated modifications when FLS + AllowedFields permitted observing HasModifications === true.
            if (modEntity && optionalBoolean(fields.HasModifications) === true && IsValidUUID(rowId)) {
                modifiedContractIds.push(rowId);
            }
        }

        const remainingForMods = budget.SourceCap - examined;
        if (modEntity && !timeExpired && modifiedContractIds.length > 0 && remainingForMods > 0) {
            const inClause = modifiedContractIds
                .map((id) => `'${EscapeSQLString(id)}'`)
                .join(',');
            const modFilters: string[] = [`ContractID IN (${inClause})`];
            if (cutoff) {
                modFilters.push(`(__mj_UpdatedAt IS NULL OR __mj_UpdatedAt <= '${EscapeSQLString(cutoff.ISO)}')`);
            }
            const builderModRls = resolveBuilderIntersectionRlsClause(
                modEntity,
                context.BuildUser,
                audienceUser,
            );
            if (builderModRls) {
                modFilters.push(builderModRls);
            }

            // Always include required ID/exclusion/cutoff columns alongside configured modificationAllowedFields.
            const modQueryFieldSet = new Set<ContractModificationProjectionField>([
                'ID',
                'ContractID',
                'ContractTemplateProvisionID',
                '__mj_UpdatedAt',
                ...config.modificationAllowedFields,
            ]);

            const modQuery = await executeBoundedRunView(
                rv,
                {
                    EntityName: ENTITY_CONTRACT_TEMPLATE_MODIFICATIONS,
                    Fields: Array.from(modQueryFieldSet),
                    ExtraFilter: modFilters.join(' AND '),
                    OrderBy: '__mj_UpdatedAt DESC, ID ASC',
                    MaxRows: remainingForMods,
                },
                audienceUser,
                context,
            );
            if (modQuery.Expired) {
                timeExpired = true;
            } else {
                const modRows = modQuery.Results;
                for (let i = 0; i < modRows.length; i++) {
                    if (isDeadlineExpired(context)) {
                        timeExpired = true;
                        break;
                    }
                    if (examined >= budget.SourceCap) {
                        break;
                    }
                    // H-03: Index only after budget & deadline checks.
                    const rawMod = modRows[i];
                    examined += 1;

                    const modId = nonEmptyString(rawMod['ID']);
                    const rawContractId = nonEmptyString(rawMod['ContractID']);
                    const rawProvisionId = nonEmptyString(rawMod['ContractTemplateProvisionID']);
                    if (
                        !modId ||
                        isRecordExcluded(modId, context) ||
                        isRecordExcluded(rawContractId, context) ||
                        isRecordExcluded(rawProvisionId, context)
                    ) {
                        continue;
                    }
                    if (isAfterCutoff(parseDateISO(rawMod['__mj_UpdatedAt']), cutoff)) {
                        continue;
                    }

                    const modFields = projectAllowedFields<ContractModificationProjectionField>(
                        context.Provider,
                        modEntity,
                        rawMod,
                        context.BuildUser,
                        audienceUser,
                        config.modificationAllowedFields,
                        config.modificationAllowedFields,
                        context,
                    );
                    if (!modFields) {
                        timeExpired = true;
                        break;
                    }

                    const modText = nonEmptyString(modFields.ModificationText);
                    if (!modText) {
                        continue;
                    }
                    // H-02: Only emit contract number if 'Contract' was explicitly allowed and survived FLS.
                    const contractLabel = nonEmptyString(modFields.Contract) ?? 'Commercial Contract';
                    const provision = provisionEntityExcluded ? null : nonEmptyString(modFields.ContractTemplateProvision);
                    const rawModDate = parseDateISO(modFields.__mj_UpdatedAt);
                    const sourceDateISO = isAfterCutoff(rawModDate, cutoff) ? null : rawModDate;
                    const excerpt = SanitizeDigestEvidenceText(
                        `Negotiated modification on ${contractLabel}${provision ? ` (provision ${provision})` : ''}: ${modText}`,
                    );
                    const title = SanitizeDigestEvidenceText(
                        `Negotiated Modification — ${contractLabel}${provision ? ` (${provision})` : ''}`,
                        200,
                    );
                    if (!excerpt) {
                        continue;
                    }
                    const locator = `${ENTITY_CONTRACT_TEMPLATE_MODIFICATIONS}:${modId}`;
                    const fingerprint = ComputeContractsEvidenceFingerprint(locator, excerpt, sourceDateISO);
                    const modEvidenceItem: RecordDigestEvidenceItemLike = {
                        EvidenceID: `${context.Source.SourceKey}:mod:${modId}`,
                        SourceKey: context.Source.SourceKey,
                        SourceKind: context.Source.Kind,
                        OwnerApp: context.Source.OwnerApp || CONTRACTS_DIGEST_OWNER_APP,
                        SourceEntityID: modEntity.ID,
                        SourceEntityName: modEntity.Name,
                        SourceRecordID: modId,
                        EvidenceLocator: locator,
                        Title: title,
                        ExcerptText: excerpt,
                        SourceDateISO: sourceDateISO,
                        ObservedAtISO: observedAtISO,
                        TrustTier: context.Source.TrustTier,
                        IdentityStatus: 'Internal',
                        ConfidenceScore: 1.0,
                        AccessRuleLabel: 'BizApps Contracts Negotiated Modification (RLS + FLS)',
                        ContentFingerprint: fingerprint,
                    };
                    // H-04: Final deadline verification AFTER object construction & fingerprinting, BEFORE push.
                    if (isDeadlineExpired(context)) {
                        timeExpired = true;
                        break;
                    }
                    evidence.push(modEvidenceItem);
                }
            }
        }

        if (!timeExpired && isDeadlineExpired(context)) {
            timeExpired = true;
        }

        return {
            Evidence: evidence,
            HeldCandidates: [],
            CostUSD: 0,
            RecordsExamined: examined,
            LimitHit: resolvePostCollectionLimitHit(timeExpired, examined, budget),
            RevocationDependencies: revDeps,
        };
    }
}

/**
 * Collects commercial contracts where a `MJ_BizApps_Common: People` record is named as
 * `PrimaryContactPersonID` (named primary contact on the agreement) under strict
 * `BuildUser ∩ ReaderRoleID` RLS/FLS, cumulative examined-record accounting, and centralized
 * deadline checks. Retains the `contracts.person.signatory` provider key for cross-app compatibility.
 */
export class ContractsPersonSignatoryDigestProvider implements RecordDigestSourceProviderContract {
    public readonly ProviderKey = CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY;
    public readonly ProviderVersion = '1.0.0';
    public readonly SupportedKinds = ['Plugin'] as const;

    public ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike {
        return validateAndParsePersonConfig(source).validation;
    }

    public async Estimate(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike> {
        const budget = resolveEffectiveBudget(context);
        return { EstimatedCostUSD: 0, EstimatedRecords: budget.SourceCap, MaxPossibleCostUSD: 0 };
    }

    public async Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike> {
        if (isSourceExcluded(context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!isSupportedTargetEntity(context.TargetEntityName, ENTITY_PEOPLE)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (isEntityExcluded(ENTITY_PEOPLE, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!IsValidUUID(context.TargetRecordID) || isRecordExcluded(context.TargetRecordID, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const parsedConfig = validateAndParsePersonConfig(context.Source);
        if (!parsedConfig.validation.Valid || !parsedConfig.config) {
            throw new Error(
                `Invalid configuration for Record Digest source '${context.Source.SourceKey}': ${parsedConfig.validation.Errors.join('; ')}`,
            );
        }
        const config = parsedConfig.config;
        const cutoff = parseKnowledgeCutoff(context.Profile.KnowledgeCutoffISO, context.Source.SourceKey);

        const budget = resolveEffectiveBudget(context);
        if (budget.LimitHit || budget.SourceCap <= 0) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0, LimitHit: budget.LimitHit };
        }
        if (isEntityExcluded(ENTITY_CONTRACTS, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const readerRoleId = resolveValidatedReaderRoleId(context);
        if (!readerRoleId) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const audienceUser = buildAudienceScopedUser(context, readerRoleId);

        const contractEntity = resolveReadableEntity(
            context.Provider,
            ENTITY_CONTRACTS,
            context.BuildUser,
            audienceUser,
        );
        if (!contractEntity) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const revDeps = buildRevocationDependencies(context.Source, [contractEntity]);
        const rv = RunView.FromMetadataProvider(context.Provider);
        const safePersonId = EscapeSQLString(context.TargetRecordID);
        const filterClauses: string[] = [
            `PrimaryContactPersonID = '${safePersonId}'`,
            ...buildContractCutoffFilterClauses(cutoff, config.activeStatesOnly),
        ];
        const builderContractRls = resolveBuilderIntersectionRlsClause(
            contractEntity,
            context.BuildUser,
            audienceUser,
        );
        if (builderContractRls) {
            filterClauses.push(builderContractRls);
        }

        const contractQuery = await executeBoundedRunView(
            rv,
            {
                EntityName: ENTITY_CONTRACTS,
                Fields: buildContractSelectFieldsForQuery(cutoff),
                ExtraFilter: filterClauses.join(' AND '),
                OrderBy: cutoff ? HISTORICAL_CONTRACT_ORDER_BY : LIVE_CONTRACT_ORDER_BY,
                MaxRows: budget.SourceCap,
            },
            audienceUser,
            context,
        );
        if (contractQuery.Expired) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const observedAtISO = new Date().toISOString();
        const evidence: RecordDigestEvidenceItemLike[] = [];
        let examined = 0;
        let timeExpired = false;

        const orgEntityExcluded = isEntityExcluded(ENTITY_ORGANIZATIONS, context);
        const companyEntityExcluded = isEntityExcluded(ENTITY_COMPANIES, context);
        const contractTypeEntityExcluded = isEntityExcluded(ENTITY_CONTRACT_TYPES, context);
        const templateEntityExcluded = isEntityExcluded(ENTITY_CONTRACT_TEMPLATES, context);

        const contractRows = contractQuery.Results;
        for (let i = 0; i < contractRows.length; i++) {
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (examined >= budget.SourceCap) {
                break;
            }
            // H-03: Index only after budget & deadline checks.
            const raw = contractRows[i];
            examined += 1;

            const rowId = nonEmptyString(raw['ID']);
            const customerOrgId = nonEmptyString(raw['CustomerOrganizationID']);
            if (
                !rowId ||
                orgEntityExcluded ||
                isRecordExcluded(rowId, context) ||
                isRecordExcluded(customerOrgId, context)
            ) {
                continue;
            }
            if (isContractRowAfterCutoff(raw, cutoff, config.activeStatesOnly)) {
                continue;
            }

            const fields = projectAllowedFields<ContractProjectionField>(
                context.Provider,
                contractEntity,
                raw,
                context.BuildUser,
                audienceUser,
                context.AllowedFields,
                CONTRACT_DEFAULT_ALLOWED_FIELDS,
                context,
            );
            if (!fields) {
                timeExpired = true;
                break;
            }

            const item = buildContractEvidenceItem(
                context,
                contractEntity,
                rowId,
                fields,
                observedAtISO,
                {
                    Perspective: 'primaryContact',
                    Cutoff: cutoff,
                    RedactContractType: contractTypeEntityExcluded || isRecordExcluded(nonEmptyString(raw['ContractTypeID']), context),
                    RedactPrimaryContact: false,
                    RedactCompany: companyEntityExcluded || isRecordExcluded(nonEmptyString(raw['CompanyID']), context),
                    RedactTemplate: templateEntityExcluded || isRecordExcluded(nonEmptyString(raw['ContractTemplateID']), context),
                    RedactParentContract: isRecordExcluded(nonEmptyString(raw['ParentContractID']), context),
                    RedactSupersededBy: isRecordExcluded(nonEmptyString(raw['SupersededByContractID']), context),
                },
            );
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (!item) {
                continue;
            }
            evidence.push(item);
        }

        if (!timeExpired && isDeadlineExpired(context)) {
            timeExpired = true;
        }

        return {
            Evidence: evidence,
            HeldCandidates: [],
            CostUSD: 0,
            RecordsExamined: examined,
            LimitHit: resolvePostCollectionLimitHit(timeExpired, examined, budget),
            RevocationDependencies: revDeps,
        };
    }
}

/** Instantiates all BizApps Contracts Record Digest source providers. */
export function CreateContractsRecordDigestProviders(): readonly RecordDigestSourceProviderContract[] {
    return [
        new ContractsOrgActiveDigestProvider(),
        new ContractsPersonSignatoryDigestProvider(),
    ];
}

function isRegistryLike(candidate: unknown): candidate is RecordDigestSourceProviderRegistryLike {
    return (
        typeof candidate === 'object' &&
        candidate !== null &&
        'Register' in candidate &&
        typeof (candidate as { Register: unknown }).Register === 'function'
    );
}

function getPendingProviderMap(store: Record<string, unknown>): Map<string, RecordDigestSourceProviderContract> {
    const existing = store[PENDING_PROVIDERS_GLOBAL_KEY];
    if (existing instanceof Map) {
        return existing as Map<string, RecordDigestSourceProviderContract>;
    }
    const created = new Map<string, RecordDigestSourceProviderContract>();
    store[PENDING_PROVIDERS_GLOBAL_KEY] = created;
    return created;
}

function drainPendingProviders(
    store: Record<string, unknown>,
    registry: RecordDigestSourceProviderRegistryLike,
): void {
    const pending = store[PENDING_PROVIDERS_GLOBAL_KEY];
    if (!(pending instanceof Map) || pending.size === 0) {
        return;
    }
    const snapshot = Array.from(pending.entries());
    for (const [key, provider] of snapshot) {
        registry.Register(provider);
        pending.delete(key);
    }
}

/**
 * Installs a transparent, ES2022-class-field-safe hook on the global singleton store so
 * OpenApp providers registered BEFORE `RecordDigestSourceProviderRegistry.Instance` is first
 * constructed are drained automatically on the first lookup or microtask (H1).
 */
function attachDeferredRegistryDrain(
    store: Record<string, unknown>,
    registry: RecordDigestSourceProviderRegistryLike,
): void {
    const drain = (): void => {
        drainPendingProviders(store, registry);
    };
    const origGet = registry.Get?.bind(registry);
    const origHas = registry.Has?.bind(registry);
    const origList = registry.List?.bind(registry);
    const origResolve = registry.ResolveForSource?.bind(registry);

    if (origGet) {
        registry.Get = (providerKey: string) => {
            drain();
            return origGet(providerKey);
        };
    }
    if (origHas) {
        registry.Has = (providerKey: string) => {
            drain();
            return origHas(providerKey);
        };
    }
    if (origList) {
        registry.List = () => {
            drain();
            return origList();
        };
    }
    if (origResolve) {
        registry.ResolveForSource = (source: RecordDigestTypeSourceLike) => {
            drain();
            return origResolve(source);
        };
    }
    queueMicrotask(drain);
}

function installLateRegistryHook(store: Record<string, unknown>): void {
    if (store[REGISTRY_HOOK_GLOBAL_KEY]) {
        return;
    }
    const descriptor = Object.getOwnPropertyDescriptor(store, REGISTRY_SINGLETON_GLOBAL_KEY);
    if (descriptor && descriptor.configurable === false) {
        return;
    }
    let currentValue: unknown = store[REGISTRY_SINGLETON_GLOBAL_KEY];
    Object.defineProperty(store, REGISTRY_SINGLETON_GLOBAL_KEY, {
        configurable: true,
        enumerable: true,
        get(): unknown {
            return currentValue;
        },
        set(nextValue: unknown): void {
            currentValue = nextValue;
            if (isRegistryLike(nextValue)) {
                Object.defineProperty(store, REGISTRY_SINGLETON_GLOBAL_KEY, {
                    value: nextValue,
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
                delete store[REGISTRY_HOOK_GLOBAL_KEY];
                attachDeferredRegistryDrain(store, nextValue);
            }
        },
    });
    store[REGISTRY_HOOK_GLOBAL_KEY] = true;
}

/**
 * Registers all BizApps Contracts Record Digest providers into the provided registry or the live
 * `RecordDigestSourceProviderRegistry` singleton in `GetGlobalObjectStore()`. When invoked
 * before the core registry initializes, queues the providers and hooks registry creation so
 * all providers drain automatically without startup-order sensitivity (H1).
 */
export function RegisterContractsRecordDigestProviders(
    registry?: RecordDigestSourceProviderRegistryLike,
): readonly RecordDigestSourceProviderContract[] {
    const providers = CreateContractsRecordDigestProviders();
    if (registry) {
        for (const provider of providers) {
            registry.Register(provider);
        }
        return providers;
    }

    const store = GetGlobalObjectStore();
    if (!store) {
        return providers;
    }

    const liveRegistry = store[REGISTRY_SINGLETON_GLOBAL_KEY];
    if (isRegistryLike(liveRegistry)) {
        drainPendingProviders(store, liveRegistry);
        for (const provider of providers) {
            liveRegistry.Register(provider);
        }
        return providers;
    }

    const pending = getPendingProviderMap(store);
    for (const provider of providers) {
        pending.set(provider.ProviderKey.trim().toLowerCase(), provider);
    }
    installLateRegistryHook(store);
    return providers;
}

/** Server bootstrap entrypoint invoked by `LoadMjBizappsContractsServer()`. */
export function LoadContractsRecordDigestProviders(): void {
    RegisterContractsRecordDigestProviders();
}
