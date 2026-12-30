import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    EntityInfo,
    EntityPermissionType,
    EntityUserPermissionInfo,
    RunView,
    UserInfo,
    UserRoleInfo,
    type APIKeyRowFilterBinding,
    type IMetadataProvider,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { BaseSingleton, GetGlobalObjectStore, IsValidUUID, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import {
    mjBizAppsContractsContractSchema,
    mjBizAppsContractsContractTemplateModificationSchema,
    type mjBizAppsContractsContractEntity,
} from '@mj-biz-apps/contracts-entities';
import {
    ComputeContractsEvidenceFingerprint,
    CONTRACT_MODIFICATION_SELECT_FIELDS,
    CONTRACT_SELECT_FIELDS,
    CONTRACTS_DIGEST_OWNER_APP,
    CONTRACTS_DIGEST_PROVIDER_KEYS,
    CONTRACTS_DIGEST_TYPE_KEYS,
    ContractsOrgActiveDigestProvider,
    ContractsPersonSignatoryDigestProvider,
    CreateContractsRecordDigestProviders,
    LoadContractsRecordDigestProviders,
    RegisterContractsRecordDigestProviders,
    SanitizeDigestEvidenceText,
    type RecordDigestCollectionContextLike,
    type RecordDigestSourceProviderContract,
    type RecordDigestTypeSourceLike,
} from '../custom/record-digest-providers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..', '..', '..', '..');

// Synthetic ICF (International Cheese Federation / more-cheese) fixtures
const ORG_ALPINE_VAT_ID = 'B2608766-48B5-5EBB-9832-DDEF8D204B45';
const PERSON_LUKAS_BRENNER_ID = '18E19D9B-159C-5906-BCF8-EE2E568787E3';
const CONTRACT_ICF_SPN_001_ID = '4D26AD58-F0AF-5160-99EF-8DDDA5DC82B6';
const CONTRACT_ICF_MSA_002_ID = 'AA11BB22-CC33-4D44-8E55-667788990011';
const CONTRACT_PARENT_ID = 'AA22BB33-CC44-4D55-8E66-667788990022';
const CONTRACT_FUTURE_ID = 'BB22CC33-DD44-4E55-8F66-778899001122';
const CONTRACT_TYPE_SOW_ID = 'BB33CC44-DD55-4E66-8F77-778899001133';
const COMPANY_ICF_ID = 'E8A1D92C-38A2-51E7-8FB2-12C9B7A65D30';
const TEMPLATE_ICF_ID = 'CC11DD22-EE33-4F44-8055-667788990033';
const PROVISION_8_2_ID = 'D1000000-0000-4000-8000-000000000001';
const MOD_LIABILITY_ID = 'CC33DD44-EE55-4F66-8077-889900112233';
const MOD_PAYMENT_ID = 'DD44EE55-FF66-4077-8188-990011223344';
const MOD_EXCLUSIVITY_ID = 'EE55FF66-0077-4188-8299-001122334455';

const ROLE_SYSTEM_ID = 'A1000000-0000-4000-8000-000000000001';
const ROLE_UI_ID = 'A2000000-0000-4000-8000-000000000002';
const ROLE_RESTRICTED_ID = 'A3000000-0000-4000-8000-000000000003';

const DIGEST_TYPE_ORG_PROFILE_ID = '15E94300-9094-4DAF-9A46-7EA3B260782C';
const DIGEST_TYPE_PERSON_PROF_ID = '49A96E4D-F633-41F8-A0C3-ACA8FD58D679';

const DEFAULT_ORG_CONFIG_JSON = JSON.stringify({
    includeModifications: true,
    activeStatesOnly: false,
    modificationAllowedFields: [...CONTRACT_MODIFICATION_SELECT_FIELDS],
});

const ENTITY_IDS: Record<string, string> = {
    'MJ_BizApps_Common: Organizations': 'C70448F9-9792-41D7-A82C-784B66429D54',
    'MJ_BizApps_Common: People': '7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F',
    'MJ_BizApps_Contracts: Contracts': 'F1000000-0000-4000-8000-000000000001',
    'MJ_BizApps_Contracts: Contract Template Modifications': 'F1000000-0000-4000-8000-000000000002',
};

interface RoleSecurityPolicy {
    canRead?: boolean;
    deniedReadFields?: string[];
    rlsWhereClause?: string;
}

/**
 * Strongly typed `EntityInfo` subclass with exact constructor argument order `(initData, md)`,
 * `EntityUserPermissionInfo` return type, per-role `GetDeniedReadFields(user)`, and
 * `GetUserRowLevelSecurityWhereClause(user, type, prefix)` (L-02).
 */
class TestEntityInfo extends EntityInfo {
    private readonly defaultCanRead: boolean;
    private readonly defaultDenied: Set<string>;
    private readonly rolePolicies: Map<string, RoleSecurityPolicy>;

    constructor(
        name: string,
        opts?: {
            canRead?: boolean;
            deniedReadFields?: string[];
            byRoleId?: Record<string, RoleSecurityPolicy>;
        },
    ) {
        super({
            ID: ENTITY_IDS[name] ?? 'F9999999-0000-4000-8000-000000000000',
            Name: name,
        });
        this.defaultCanRead = opts?.canRead ?? true;
        this.defaultDenied = new Set((opts?.deniedReadFields ?? []).map((f) => f.toLowerCase()));
        this.rolePolicies = new Map(
            Object.entries(opts?.byRoleId ?? {}).map(([roleId, policy]) => [NormalizeUUID(roleId), policy]),
        );
    }

    public override get FieldLevelSecurityApplies(): boolean {
        if (this.defaultDenied.size > 0) {
            return true;
        }
        for (const p of this.rolePolicies.values()) {
            if ((p.deniedReadFields?.length ?? 0) > 0) {
                return true;
            }
        }
        return false;
    }

    public override GetDeniedReadFields(user: UserInfo): Set<string> {
        const denied = new Set<string>(this.defaultDenied);
        for (const role of user.UserRoles ?? []) {
            if (!role.RoleID) {
                continue;
            }
            const policy = this.rolePolicies.get(NormalizeUUID(role.RoleID));
            for (const f of policy?.deniedReadFields ?? []) {
                denied.add(f.toLowerCase());
            }
        }
        return denied;
    }

    public override GetUserPermisions(user: UserInfo): EntityUserPermissionInfo {
        let canRead = this.defaultCanRead;
        for (const role of user.UserRoles ?? []) {
            if (!role.RoleID) {
                continue;
            }
            const policy = this.rolePolicies.get(NormalizeUUID(role.RoleID));
            if (policy?.canRead !== undefined) {
                canRead = policy.canRead;
            }
        }
        const perms = new EntityUserPermissionInfo();
        perms.ID = this.ID;
        perms.Entity = this;
        perms.User = user;
        perms.CanRead = canRead;
        perms.CanCreate = false;
        perms.CanUpdate = false;
        perms.CanDelete = false;
        return perms;
    }

    public override GetUserRowLevelSecurityWhereClause(
        user: UserInfo,
        type: EntityPermissionType,
        _returnPrefix: string,
    ): string {
        if (type !== EntityPermissionType.Read) {
            return '';
        }
        const clauses: string[] = [];
        for (const role of user.UserRoles ?? []) {
            if (!role.RoleID) {
                continue;
            }
            const clause = this.rolePolicies.get(NormalizeUUID(role.RoleID))?.rlsWhereClause;
            if (clause) {
                clauses.push(clause);
            }
        }
        return clauses.join(' OR ');
    }
}

function makeRunViewResult(
    opts: { Success: true; Results: Record<string, unknown>[] } | { Success: false; ErrorMessage: string },
): RunViewResult<Record<string, unknown>> {
    if ('ErrorMessage' in opts) {
        return {
            Success: false,
            Results: [],
            UserViewRunID: '',
            RowCount: 0,
            TotalRowCount: 0,
            ExecutionTime: 0,
            ErrorMessage: opts.ErrorMessage,
        };
    }
    return {
        Success: true,
        Results: opts.Results,
        UserViewRunID: '',
        RowCount: opts.Results.length,
        TotalRowCount: opts.Results.length,
        ExecutionTime: 0,
        ErrorMessage: '',
    };
}

function makeMockUser(opts?: {
    id?: string;
    type?: 'User' | 'Owner';
    roleIds?: string[];
    apiKeyRowFilters?: APIKeyRowFilterBinding[];
}): UserInfo {
    const id = opts?.id ?? 'B2000000-0000-4000-8000-000000000001';
    const roleIds = opts?.roleIds ?? [ROLE_UI_ID];
    const user = new UserInfo(undefined, {
        ID: id,
        Name: 'ICF Partnerships Analyst',
        Email: 'partnerships@morecheese.example',
        Type: opts?.type ?? 'User',
        IsActive: true,
        UserRoles: roleIds.map(
            (roleId) =>
                new UserRoleInfo({
                    UserID: id,
                    RoleID: roleId,
                    Role: roleId === ROLE_SYSTEM_ID ? 'System' : 'UI',
                }),
        ),
    });
    if (opts?.apiKeyRowFilters) {
        user.APIKeyRowFilters = opts.apiKeyRowFilters;
    }
    return user;
}

function makeMockProvider(entities: Record<string, EntityInfo>): IMetadataProvider {
    const list = Object.values(entities);
    const byName = new Map(Object.entries(entities).map(([k, v]) => [k.toLowerCase(), v]));
    const provider: Pick<IMetadataProvider, 'Entities' | 'EntityByName' | 'EntityByID'> = {
        Entities: list,
        EntityByName: (name: string) => byName.get(name.toLowerCase()),
        EntityByID: (id: string) => list.find((e) => UUIDsEqual(e.ID, id)),
    };
    return provider as IMetadataProvider;
}

function makeContext(overrides: Partial<RecordDigestCollectionContextLike> & {
    Source: RecordDigestTypeSourceLike;
    Provider: IMetadataProvider;
}): RecordDigestCollectionContextLike {
    const targetEntityName = overrides.TargetEntityName ?? 'MJ_BizApps_Common: Organizations';
    const isPerson = targetEntityName === 'MJ_BizApps_Common: People';
    const readerRoleId = overrides.ReaderRoleID ?? overrides.Profile?.ReaderRoleID ?? ROLE_UI_ID;
    return {
        DigestType: {
            ID: isPerson ? DIGEST_TYPE_PERSON_PROF_ID : DIGEST_TYPE_ORG_PROFILE_ID,
            TypeKey: isPerson
                ? CONTRACTS_DIGEST_TYPE_KEYS.PERSON_PROFESSIONAL
                : CONTRACTS_DIGEST_TYPE_KEYS.ORGANIZATION_PROFILE,
            Name: isPerson ? 'Person Professional Dossier' : 'Organization Commercial Profile',
            Purpose: 'ICF commercial & governance dossier',
            OwnerApp: 'BizApps Common',
        },
        TargetEntityID: ENTITY_IDS[targetEntityName] ?? ENTITY_IDS['MJ_BizApps_Common: Organizations'],
        TargetEntityName: targetEntityName,
        TargetRecordID: isPerson ? PERSON_LUKAS_BRENNER_ID : ORG_ALPINE_VAT_ID,
        TargetRecordFields: isPerson
            ? { DisplayName: 'Lukas Brenner', Title: 'VP Commercial Partnerships' }
            : { Name: 'Alpine Vat & Curd Systems' },
        BuildUser: makeMockUser(),
        ReaderRoleID: readerRoleId,
        Limits: {
            MaxCostUSD: 0.35,
            MaxDurationSeconds: 45,
            MaxDepth: 2,
            MaxRecords: 50,
            IdentityMatchThreshold: 0.85,
        },
        RemainingCostUSD: 0.35,
        RemainingRecords: 50,
        DeadlineEpochMs: Date.now() + 30_000,
        Profile: {
            Purpose: 'ICF commercial & governance dossier',
            ReaderRoleID: readerRoleId,
        },
        AllowedFields: [...CONTRACT_SELECT_FIELDS],
        ...overrides,
    };
}

/**
 * Mirrors MJ core's ES2022 `RecordDigestSourceProviderRegistry extends BaseSingleton` where
 * `super()` publishes `this` to `GetGlobalObjectStore()` BEFORE `private readonly providersByKey`
 * field initializers execute.
 */
class RecordDigestSourceProviderRegistry extends BaseSingleton<RecordDigestSourceProviderRegistry> {
    private readonly providersByKey = new Map<string, RecordDigestSourceProviderContract>();

    protected constructor() {
        super();
    }

    public static get Instance(): RecordDigestSourceProviderRegistry {
        return super.getInstance<RecordDigestSourceProviderRegistry>();
    }

    public Register(provider: RecordDigestSourceProviderContract): void {
        this.providersByKey.set(provider.ProviderKey.trim().toLowerCase(), provider);
    }

    public Get(providerKey: string): RecordDigestSourceProviderContract | undefined {
        return this.providersByKey.get(providerKey.trim().toLowerCase());
    }

    public Has(providerKey: string): boolean {
        return this.providersByKey.has(providerKey.trim().toLowerCase());
    }

    public List(): RecordDigestSourceProviderContract[] {
        return Array.from(this.providersByKey.values()).sort((a, b) => a.ProviderKey.localeCompare(b.ProviderKey));
    }

    public ResolveForSource(source: RecordDigestTypeSourceLike): RecordDigestSourceProviderContract | undefined {
        const key = source.ProviderKey?.trim();
        return key ? this.Get(key) : undefined;
    }
}

describe('BizApps Contracts Record Digest metadata & source providers', () => {
    let runViewSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        runViewSpy = vi.spyOn(RunView.prototype, 'RunView');
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        const store = GetGlobalObjectStore();
        if (store) {
            delete store['___SINGLETON__RecordDigestSourceProviderRegistry'];
            delete store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'];
            delete store['___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__'];
        }
    });

    it('declares valid declarative Source metadata verified independently against generated Zod entity schemas', () => {
        const rootSyncConfig = JSON.parse(readFileSync(join(REPO_ROOT, 'metadata', '.mj-sync.json'), 'utf8')) as {
            directoryOrder: string[];
        };
        expect(rootSyncConfig.directoryOrder).toContain('record-digest-type-sources');

        const folderSyncConfig = JSON.parse(
            readFileSync(join(REPO_ROOT, 'metadata', 'record-digest-type-sources', '.mj-sync.json'), 'utf8'),
        ) as { entity: string; filePattern: string; ignoreFiles: string[] };
        expect(folderSyncConfig.entity).toBe('MJ: Record Digest Type Sources');

        const sources = JSON.parse(
            readFileSync(
                join(REPO_ROOT, 'metadata', 'record-digest-type-sources', '.contracts-record-digest-sources.json'),
                'utf8',
            ),
        ) as Array<{ fields: Record<string, unknown>; primaryKey: { ID: string } }>;
        expect(sources).toHaveLength(2);

        const generatedContractFields = new Set(Object.keys(mjBizAppsContractsContractSchema.shape));
        const generatedModFields = new Set(Object.keys(mjBizAppsContractsContractTemplateModificationSchema.shape));

        for (const f of CONTRACT_SELECT_FIELDS) {
            expect(generatedContractFields.has(f), `Unknown generated Contract field: ${f}`).toBe(true);
        }
        for (const f of CONTRACT_MODIFICATION_SELECT_FIELDS) {
            expect(generatedModFields.has(f), `Unknown generated Modification field: ${f}`).toBe(true);
        }

        const normalizedIds = sources.map((s) => NormalizeUUID(s.primaryKey.ID));
        expect(new Set(normalizedIds).size).toBe(2);
        for (const row of sources) {
            expect(IsValidUUID(row.primaryKey.ID)).toBe(true);
            expect(row.fields['OwnerApp']).toBe(CONTRACTS_DIGEST_OWNER_APP);
            expect(row.fields['Kind']).toBe('Plugin');
            expect(row.fields['SourceEntityID']).toBe('@lookup:MJ: Entities.Name=MJ_BizApps_Contracts: Contracts');
            expect(row.fields['Sequence']).toBe(50);
            expect(row.fields['TrustTier']).toBe('High');
            expect(row.fields['MaxRecords']).toBe(15);
            expect(row.fields['MaxCostUSD']).toBe(0);

            const allowedFields = JSON.parse(String(row.fields['AllowedFieldsJSON'])) as string[];
            expect(Array.isArray(allowedFields) && allowedFields.length > 0).toBe(true);
            expect(allowedFields).not.toContain('Notes');
            for (const field of allowedFields) {
                expect(generatedContractFields.has(field), `Metadata field not in generated schema: ${field}`).toBe(true);
            }
        }

        const byKey = new Map(sources.map((s) => [String(s.fields['SourceKey']), s]));
        const orgSource = byKey.get('contracts.org.active')!;
        const personSource = byKey.get('contracts.person.signatory')!;
        expect(UUIDsEqual(String(orgSource.fields['RecordDigestTypeID']), DIGEST_TYPE_ORG_PROFILE_ID)).toBe(true);
        expect(orgSource.fields['MaxDepth']).toBe(2);
        expect(UUIDsEqual(String(personSource.fields['RecordDigestTypeID']), DIGEST_TYPE_PERSON_PROF_ID)).toBe(true);
        expect(personSource.fields['MaxDepth']).toBe(1);

        const orgConfig = JSON.parse(String(orgSource.fields['ConfigurationJSON'])) as {
            modificationAllowedFields: string[];
        };
        expect(Array.isArray(orgConfig.modificationAllowedFields)).toBe(true);
        expect(orgConfig.modificationAllowedFields).not.toContain('Notes');
        for (const mf of orgConfig.modificationAllowedFields) {
            expect(generatedModFields.has(mf), `Metadata modification field not in generated schema: ${mf}`).toBe(true);
        }

        const providersByKey = new Map(CreateContractsRecordDigestProviders().map((p) => [p.ProviderKey, p]));
        for (const row of sources) {
            const pKey = String(row.fields['ProviderKey']);
            const provider = providersByKey.get(pKey);
            expect(provider, `Missing provider for ${pKey}`).toBeDefined();
            const validation = provider!.ValidateConfiguration({
                SourceKey: String(row.fields['SourceKey']),
                OwnerApp: String(row.fields['OwnerApp']),
                Kind: row.fields['Kind'] as 'Plugin',
                ProviderKey: pKey,
                TrustTier: row.fields['TrustTier'] as 'High',
                ConfigurationJSON: String(row.fields['ConfigurationJSON'] ?? '{}'),
                Enabled: Boolean(row.fields['Enabled']),
            });
            expect(validation.Valid, validation.Errors.join('; ')).toBe(true);
        }
    });

    it('M-04 & H-02: rejects malformed config and missing modificationAllowedFields when includeModifications is enabled', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': new TestEntityInfo('MJ_BizApps_Common: People'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
        });
        const orgProv = new ContractsOrgActiveDigestProvider();
        const invalidOrgConfigs = [
            '[]',
            '{}', // H-02: includeModifications defaults to true, so missing modificationAllowedFields MUST fail
            '{"includeModifications":true}',
            '{"includeModifications":"true"}',
            '{"unknownFlag":true}',
            '{"modificationAllowedFields":[]}',
            '{"modificationAllowedFields":["Notes"]}',
        ];
        for (const cfg of invalidOrgConfigs) {
            const source: RecordDigestTypeSourceLike = {
                SourceKey: 'contracts.org.active',
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                Enabled: true,
                ConfigurationJSON: cfg,
            };
            expect(orgProv.ValidateConfiguration(source).Valid, `Expected invalid: ${cfg}`).toBe(false);
            await expect(orgProv.Collect(makeContext({ Provider: provider, Source: source }))).rejects.toThrow(
                /Invalid configuration/,
            );
        }

        // Explicitly disabling modifications allows omitting modificationAllowedFields
        expect(orgProv.ValidateConfiguration({
            SourceKey: 'contracts.org.active',
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            TrustTier: 'High',
            Enabled: true,
            ConfigurationJSON: '{"includeModifications":false}',
        }).Valid).toBe(true);

        const personProv = new ContractsPersonSignatoryDigestProvider();
        const badPersonSource: RecordDigestTypeSourceLike = {
            SourceKey: 'contracts.person.signatory',
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            TrustTier: 'High',
            Enabled: true,
            ConfigurationJSON: '{"includeModifications":true}',
        };
        expect(personProv.ValidateConfiguration(badPersonSource).Valid).toBe(false);
        await expect(
            personProv.Collect(
                makeContext({
                    Provider: provider,
                    TargetEntityName: 'MJ_BizApps_Common: People',
                    TargetRecordID: PERSON_LUKAS_BRENNER_ID,
                    Source: badPersonSource,
                }),
            ),
        ).rejects.toThrow(/Invalid configuration/);
    });

    it('collects real ICF Alpine Vat & Curd Systems contracts + modifications with verified entity IDs and revocation deps', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });

        const riskBand: NonNullable<mjBizAppsContractsContractEntity['PredictedRenewalRiskBand']> = 'Medium';

        runViewSpy.mockImplementation(async (params: RunViewParams, contextUser?: UserInfo): Promise<RunViewResult<Record<string, unknown>>> => {
            expect(params.CacheLocal).toBe(false);
            expect(params.SkipTotalRowCount).toBe(true);
            expect(params.ResultType).toBe('simple');
            expect(Array.isArray(params.Fields) && params.Fields.length > 0).toBe(true);
            expect(params.OrderBy).toContain('ID ASC');
            expect(contextUser?.Type).toBe('User');
            expect(contextUser?.UserRoles.map((r) => r.RoleID)).toEqual([ROLE_UI_ID]);

            if (params.EntityName === 'MJ_BizApps_Contracts: Contracts') {
                expect(params.ExtraFilter).toContain(ORG_ALPINE_VAT_ID);
                expect(params.OrderBy).toContain("WHEN 'Active' THEN 0 WHEN 'Executed' THEN 1");
                return makeRunViewResult({
                    Success: true,
                    Results: [
                        {
                            ID: CONTRACT_ICF_SPN_001_ID,
                            ContractNumber: 'CTR-ICF-SPN-2026-001',
                            ContractTypeID: CONTRACT_TYPE_SOW_ID,
                            ContractType: 'Statement of Work',
                            CompanyID: COMPANY_ICF_ID,
                            Company: 'International Cheese Federation',
                            CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                            CustomerOrganization: 'Alpine Vat & Curd Systems',
                            PrimaryContactPersonID: PERSON_LUKAS_BRENNER_ID,
                            PrimaryContactPerson: 'Lukas Brenner',
                            State: 'Active',
                            EffectiveDate: '2026-04-12',
                            ExecutedDate: '2026-04-12',
                            EndDate: '2027-12-31',
                            AutoRenew: true,
                            RenewalNoticeDays: 60,
                            RenewalNoticeDeadline: '2027-11-01',
                            DaysUntilNoticeDeadline: 306,
                            DaysToEnd: 366,
                            CancellationWindowDays: 30,
                            IsInCancellationWindow: false,
                            AnnualIncreasePercent: 5,
                            CarryDiscountOnRenewal: false,
                            HasModifications: true,
                            IsAwaitingDocument: false,
                            PredictedNonRenewalRisk: 0.32,
                            PredictedRenewalRiskBand: riskBand,
                            Description: 'Executed ICF corporate sponsorship and pavilion agreement for <b>2026 World Cheese Congress</b> — Platinum Equipment Pavilion.<script>alert(1)</script>',
                            Notes: 'INTERNAL_WORKING_NOTE_MUST_NOT_LEAK',
                            __mj_UpdatedAt: '2026-10-15T12:00:00Z',
                        },
                    ],
                });
            }
            if (params.EntityName === 'MJ_BizApps_Contracts: Contract Template Modifications') {
                expect(params.ExtraFilter).toContain(CONTRACT_ICF_SPN_001_ID);
                return makeRunViewResult({
                    Success: true,
                    Results: [
                        {
                            ID: MOD_LIABILITY_ID,
                            ContractID: CONTRACT_ICF_SPN_001_ID,
                            Contract: 'CTR-ICF-SPN-2026-001',
                            ContractTemplateProvisionID: PROVISION_8_2_ID,
                            ContractTemplateProvision: '8.2',
                            ModificationText: 'Aggregate sponsorship liability capped at < 2x annual pavilion fees; 240V power drop SLA guaranteed 48h prior to floor opening.',
                            Notes: 'INTERNAL_REDLINE_COMMENT_DO_NOT_EMIT',
                            __mj_UpdatedAt: '2026-10-15T12:05:00Z',
                        },
                    ],
                });
            }
            return makeRunViewResult({ Success: true, Results: [] });
        });

        const orgProv = new ContractsOrgActiveDigestProvider();
        const result = await orgProv.Collect(makeContext({
            Provider: provider,
            BuildUser: makeMockUser({ type: 'Owner', roleIds: [ROLE_SYSTEM_ID] }),
            ReaderRoleID: ROLE_UI_ID,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 2,
                MaxCostUSD: 0,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }));

        expect(result.CostUSD).toBe(0);
        expect(result.LimitHit).toBeNull();
        expect(result.RecordsExamined).toBe(2);
        expect(result.Evidence).toHaveLength(2);

        const contractItem = result.Evidence[0];
        expect(contractItem.SourceEntityID).toBe(ENTITY_IDS['MJ_BizApps_Contracts: Contracts']);
        expect(contractItem.SourceEntityName).toBe('MJ_BizApps_Contracts: Contracts');
        expect(contractItem.EvidenceLocator).toBe(`MJ_BizApps_Contracts: Contracts:${CONTRACT_ICF_SPN_001_ID}`);
        expect(contractItem.Title).toBe('CTR-ICF-SPN-2026-001 — Statement of Work — Active');
        expect(contractItem.ExcerptText).toContain('CTR-ICF-SPN-2026-001 (Statement of Work)');
        expect(contractItem.ExcerptText).toContain('state: Active');
        expect(contractItem.ExcerptText).toContain('primary contact: Lukas Brenner');
        expect(contractItem.ExcerptText).toContain('term: 2026-04-12 to 2027-12-31');
        expect(contractItem.ExcerptText).toContain('auto-renew: yes');
        expect(contractItem.ExcerptText).toContain('renewal notice: 60d notice, deadline 2027-11-01, 306d until notice deadline');
        expect(contractItem.ExcerptText).toContain('cancellation window: 30d');
        expect(contractItem.ExcerptText).toContain('annual increase: 5%');
        expect(contractItem.ExcerptText).toContain('renewal risk: Medium (32%)');
        expect(contractItem.ExcerptText).toContain('negotiated modifications: yes');
        expect(contractItem.ExcerptText).not.toContain('alert(1)');
        expect(contractItem.ExcerptText).not.toContain('INTERNAL_WORKING_NOTE_MUST_NOT_LEAK');

        const expectedHash = createHash('sha256')
            .update(`${contractItem.EvidenceLocator}\n${contractItem.ExcerptText}\n${contractItem.SourceDateISO ?? ''}`, 'utf8')
            .digest('hex');
        expect(contractItem.ContentFingerprint).toBe(expectedHash);

        const modItem = result.Evidence[1];
        expect(modItem.SourceEntityID).toBe(ENTITY_IDS['MJ_BizApps_Contracts: Contract Template Modifications']);
        expect(modItem.EvidenceLocator).toBe(`MJ_BizApps_Contracts: Contract Template Modifications:${MOD_LIABILITY_ID}`);
        expect(modItem.Title).toBe('Negotiated Modification — CTR-ICF-SPN-2026-001 (8.2)');
        expect(modItem.ExcerptText).toContain('< 2x annual pavilion fees');
        expect(modItem.ExcerptText).not.toContain('INTERNAL_REDLINE_COMMENT_DO_NOT_EMIT');

        expect(result.RevocationDependencies).toEqual([
            { ScopeKind: 'App', ScopeKey: CONTRACTS_DIGEST_OWNER_APP },
            { ScopeKind: 'Source', ScopeKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE },
            { ScopeKind: 'Entity', ScopeKey: ENTITY_IDS['MJ_BizApps_Contracts: Contracts'] },
            { ScopeKind: 'Entity', ScopeKey: ENTITY_IDS['MJ_BizApps_Contracts: Contract Template Modifications'] },
        ]);
    });

    it('H-01: preserves APIKeyRowFilters, intersects builder + audience RLS/FLS, and fails closed when either ReaderRoleID is missing', async () => {
        const apiKeyFilter: APIKeyRowFilterBinding = {
            EntityID: ENTITY_IDS['MJ_BizApps_Contracts: Contracts'],
            PermissionType: 'Read',
            FilterID: 'C1000000-0000-4000-8000-000000000001',
        };
        const providerSplit = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts', {
                byRoleId: {
                    [ROLE_SYSTEM_ID]: {
                        canRead: true,
                        deniedReadFields: ['AnnualIncreasePercent'],
                        rlsWhereClause: "CompanyID = 'E8A1D92C-38A2-51E7-8FB2-12C9B7A65D30'",
                    },
                    [ROLE_UI_ID]: {
                        canRead: true,
                        deniedReadFields: ['PredictedRenewalRiskBand', 'HasModifications'],
                        rlsWhereClause: "State <> 'Draft'",
                    },
                    [ROLE_RESTRICTED_ID]: { canRead: false },
                },
            }),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });

        const orgProv = new ContractsOrgActiveDigestProvider();
        const orgSource: RecordDigestTypeSourceLike = {
            SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            TrustTier: 'High',
            MaxDepth: 2,
            ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
            Enabled: true,
        };

        // ReaderRoleID denied entity read -> fail closed
        const roleDenied = await orgProv.Collect(makeContext({
            Provider: providerSplit,
            BuildUser: makeMockUser({ type: 'Owner', roleIds: [ROLE_SYSTEM_ID] }),
            ReaderRoleID: ROLE_RESTRICTED_ID,
            Source: orgSource,
        }));
        expect(roleDenied.Evidence).toHaveLength(0);
        expect(runViewSpy).not.toHaveBeenCalled();

        // Missing Profile.ReaderRoleID (even when context.ReaderRoleID is set) -> fail closed
        const missingProfileRole = await orgProv.Collect(makeContext({
            Provider: providerSplit,
            BuildUser: makeMockUser({ type: 'Owner', roleIds: [ROLE_SYSTEM_ID] }),
            ReaderRoleID: ROLE_UI_ID,
            Profile: { Purpose: 'missing role test', ReaderRoleID: '' },
            Source: orgSource,
        }));
        expect(missingProfileRole.Evidence).toHaveLength(0);
        expect(runViewSpy).not.toHaveBeenCalled();

        // BuildUser RLS + APIKeyRowFilters preserved on audienceUser, and FLS(BuildUser) ∩ FLS(ReaderRoleID) applied
        runViewSpy.mockImplementationOnce(async (params: RunViewParams, user?: UserInfo) => {
            expect(user?.Type).toBe('User');
            expect(user?.APIKeyRowFilters).toEqual([apiKeyFilter]);
            // Builder's distinct RLS clause appended to intersect with ReaderRoleID's RLS!
            expect(params.ExtraFilter).toContain("(CompanyID = 'E8A1D92C-38A2-51E7-8FB2-12C9B7A65D30')");
            return makeRunViewResult({
                Success: true,
                Results: [{
                    ID: CONTRACT_ICF_SPN_001_ID,
                    ContractNumber: 'CTR-ICF-SPN-2026-001',
                    State: 'Active',
                    AnnualIncreasePercent: 9.5,
                    PredictedRenewalRiskBand: 'Critical',
                    HasModifications: true,
                    Description: 'Platinum Pavilion agreement.',
                }],
            });
        });

        const splitRes = await orgProv.Collect(makeContext({
            Provider: providerSplit,
            BuildUser: makeMockUser({ type: 'Owner', roleIds: [ROLE_SYSTEM_ID], apiKeyRowFilters: [apiKeyFilter] }),
            ReaderRoleID: ROLE_UI_ID,
            Source: orgSource,
        }));
        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(splitRes.Evidence).toHaveLength(1);
        expect(splitRes.Evidence[0].ExcerptText).toContain('CTR-ICF-SPN-2026-001');
        expect(splitRes.Evidence[0].ExcerptText).not.toContain('9.5%');
        expect(splitRes.Evidence[0].ExcerptText).not.toContain('Critical');
        expect(splitRes.Evidence[0].ExcerptText).not.toContain('negotiated modifications');
    });

    it('H-02 & M-03: enforces modificationAllowedFields without leaking unallowed Contract label and gates on MaxDepth >= 2', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });
        const orgProv = new ContractsOrgActiveDigestProvider();

        // M-03: MaxDepth = 1 skips the 2nd hop (Contract Template Modifications)
        runViewSpy.mockResolvedValueOnce(makeRunViewResult({
            Success: true,
            Results: [{
                ID: CONTRACT_ICF_SPN_001_ID,
                ContractNumber: 'CTR-ICF-SPN-2026-001',
                State: 'Active',
                HasModifications: true,
            }],
        }));

        const depth1Res = await orgProv.Collect(makeContext({
            Provider: provider,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 1,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }));
        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(depth1Res.Evidence).toHaveLength(1);
        expect(depth1Res.RevocationDependencies?.map((d) => d.ScopeKey)).not.toContain(
            ENTITY_IDS['MJ_BizApps_Contracts: Contract Template Modifications'],
        );

        // H-02: modificationAllowedFields = ["ModificationText"] MUST NOT leak parent ContractNumber or Provision!
        runViewSpy.mockReset();
        runViewSpy
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: CONTRACT_ICF_SPN_001_ID,
                    ContractNumber: 'CTR-ICF-SPN-2026-001',
                    State: 'Active',
                    HasModifications: true,
                }],
            }))
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: MOD_LIABILITY_ID,
                    ContractID: CONTRACT_ICF_SPN_001_ID,
                    Contract: 'CTR-ICF-SPN-2026-001',
                    ContractTemplateProvisionID: PROVISION_8_2_ID,
                    ContractTemplateProvision: '8.2-SECRET-CLAUSE',
                    ModificationText: 'Custom 240V pavilion power guarantee.',
                }],
            }));

        const restrictedModRes = await orgProv.Collect(makeContext({
            Provider: provider,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 2,
                ConfigurationJSON: '{"includeModifications":true,"modificationAllowedFields":["ModificationText"]}',
                Enabled: true,
            },
        }));
        expect(restrictedModRes.Evidence).toHaveLength(2);
        expect(restrictedModRes.Evidence[1].Title).toBe('Negotiated Modification — Commercial Contract');
        expect(restrictedModRes.Evidence[1].ExcerptText).toContain('Custom 240V pavilion power guarantee.');
        expect(restrictedModRes.Evidence[1].ExcerptText).not.toContain('CTR-ICF-SPN-2026-001');
        expect(restrictedModRes.Evidence[1].ExcerptText).not.toContain('8.2-SECRET-CLAUSE');
    });

    it('H-05: validates strict ISO-8601 cutoffs, omits derived fields, excludes undated drafts, and never emits post-cutoff SourceDateISO', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': new TestEntityInfo('MJ_BizApps_Common: People'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
        });

        const personProv = new ContractsPersonSignatoryDigestProvider();
        const personSource: RecordDigestTypeSourceLike = {
            SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY,
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            ProviderKey: CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY,
            TrustTier: 'High',
            MaxRecords: 15,
            MaxDepth: 1,
            ConfigurationJSON: '{"activeStatesOnly":true}',
            Enabled: true,
        };

        // Strict ISO-8601 validation rejects impossible dates, non-ISO formats, and whitespace-only cutoffs
        for (const badCutoff of ['2026-02-30', '04/30/2026', '   ', '', 'not-a-date']) {
            await expect(personProv.Collect(makeContext({
                Provider: provider,
                TargetEntityName: 'MJ_BizApps_Common: People',
                TargetRecordID: PERSON_LUKAS_BRENNER_ID,
                Profile: {
                    Purpose: 'historical test',
                    ReaderRoleID: ROLE_UI_ID,
                    KnowledgeCutoffISO: badCutoff,
                },
                Source: personSource,
            }))).rejects.toThrow(/KnowledgeCutoffISO/i);
        }

        // Historical October 2026 digest:
        // - omits present-day State / DaysToEnd / DaysUntilNoticeDeadline / IsInCancellationWindow / RiskBand
        // - suppresses future TerminatedDate
        // - excludes unsigned undated draft (ExecutedDate=null, EffectiveDate=null) under activeStatesOnly
        // - never promotes a post-cutoff EffectiveDate to SourceDateISO when earlier timestamp fields are absent
        runViewSpy.mockImplementation(async (params: RunViewParams) => {
            expect(params.Fields).not.toContain('State');
            expect(params.Fields).not.toContain('DaysToEnd');
            expect(params.ExtraFilter).toContain('(ExecutedDate IS NOT NULL OR EffectiveDate IS NOT NULL)');
            expect(params.OrderBy).not.toContain('CASE State');
            return makeRunViewResult({
                Success: true,
                Results: [
                    {
                        ID: CONTRACT_ICF_SPN_001_ID,
                        ContractNumber: 'CTR-ICF-SPN-2026-001',
                        ContractType: 'Statement of Work',
                        CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                        CustomerOrganization: 'Alpine Vat & Curd Systems',
                        PrimaryContactPersonID: PERSON_LUKAS_BRENNER_ID,
                        State: 'Expired',
                        EffectiveDate: '2026-04-12',
                        ExecutedDate: '2026-04-12',
                        EndDate: '2026-11-30',
                        TerminatedDate: '2026-11-15',
                        DaysToEnd: -30,
                        DaysUntilNoticeDeadline: -90,
                        IsInCancellationWindow: true,
                        RenewalNoticeDays: 60,
                        RenewalNoticeDeadline: '2026-10-01',
                        AutoRenew: true,
                        AnnualIncreasePercent: 5,
                        PredictedRenewalRiskBand: 'Critical',
                        PredictedNonRenewalRisk: 0.91,
                        Description: 'Platinum Equipment Pavilion sponsorship.',
                        __mj_UpdatedAt: '2026-10-15T12:00:00Z',
                    },
                    {
                        // Unsigned undated draft -> MUST be excluded when historical activeStatesOnly=true
                        ID: CONTRACT_ICF_MSA_002_ID,
                        ContractNumber: 'CTR-DRAFT-NO-DATES',
                        CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                        EffectiveDate: null,
                        ExecutedDate: null,
                        EndDate: null,
                        __mj_UpdatedAt: '2026-10-10T00:00:00Z',
                    },
                    {
                        ID: CONTRACT_FUTURE_ID,
                        ContractNumber: 'CTR-ICF-SPN-2026-999',
                        CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                        EffectiveDate: '2026-12-01',
                        ExecutedDate: '2026-12-01',
                        EndDate: '2028-12-01',
                        __mj_UpdatedAt: '2026-12-01T00:00:00Z',
                    },
                ],
            });
        });

        const histRes = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_LUKAS_BRENNER_ID,
            Profile: {
                Purpose: 'ICF historical October dossier',
                ReaderRoleID: ROLE_UI_ID,
                KnowledgeCutoffISO: '2026-10-20T00:00:00Z',
            },
            Source: personSource,
        }));

        expect(histRes.Evidence).toHaveLength(1);
        const item = histRes.Evidence[0];
        expect(item.AccessRuleLabel).toBe('BizApps Contracts Primary Contact Agreement (RLS + FLS)');
        expect(item.ExcerptText).toContain('CTR-ICF-SPN-2026-001');
        expect(item.ExcerptText).not.toContain('Expired');
        expect(item.ExcerptText).not.toContain('days to end');
        expect(item.ExcerptText).not.toContain('2026-11-15');
        expect(item.ExcerptText).not.toContain('Critical');
        expect(item.ExcerptText).not.toContain('CTR-DRAFT-NO-DATES');

        // Future EffectiveDate when AllowedFields omits __mj_UpdatedAt & ExecutedDate -> SourceDateISO must be null, NOT future date!
        runViewSpy.mockReset();
        runViewSpy.mockResolvedValueOnce(makeRunViewResult({
            Success: true,
            Results: [{
                ID: CONTRACT_ICF_SPN_001_ID,
                ContractNumber: 'CTR-FORWARD-START',
                CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                ExecutedDate: '2026-10-15',
                EffectiveDate: '2027-01-01',
                EndDate: '2027-12-31',
                __mj_UpdatedAt: '2026-10-15T00:00:00Z',
            }],
        }));
        const forwardRes = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_LUKAS_BRENNER_ID,
            AllowedFields: ['ID', 'ContractNumber', 'EffectiveDate', 'EndDate'],
            Profile: {
                Purpose: 'historical forward start',
                ReaderRoleID: ROLE_UI_ID,
                KnowledgeCutoffISO: '2026-10-20T00:00:00Z',
            },
            Source: { ...personSource, ConfigurationJSON: '{"activeStatesOnly":false}' },
        }));
        expect(forwardRes.Evidence).toHaveLength(1);
        expect(forwardRes.Evidence[0].SourceDateISO).toBeNull();
    });

    it('H-03 (H2) & H4: prevents extra array element reads on oversized results, enforces cumulative budget, and separates local vs global caps', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': new TestEntityInfo('MJ_BizApps_Common: People'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });
        const orgProv = new ContractsOrgActiveDigestProvider();
        const personProv = new ContractsPersonSignatoryDigestProvider();

        for (const [prov, targetEntity, targetId, cfg] of [
            [orgProv, 'MJ_BizApps_Common: Organizations', ORG_ALPINE_VAT_ID, DEFAULT_ORG_CONFIG_JSON] as const,
            [personProv, 'MJ_BizApps_Common: People', PERSON_LUKAS_BRENNER_ID, '{"activeStatesOnly":false}'] as const,
        ]) {
            let extraReads = 0;
            const oversizedResults: Record<string, unknown>[] = [
                {
                    ID: CONTRACT_ICF_SPN_001_ID,
                    ContractNumber: 'CTR-ICF-SPN-2026-001',
                    CustomerOrganizationID: ORG_ALPINE_VAT_ID,
                    State: 'Active',
                    HasModifications: true,
                },
            ];
            Object.defineProperty(oversizedResults, '1', {
                enumerable: true,
                get() {
                    extraReads += 1;
                    return { ID: CONTRACT_ICF_MSA_002_ID, ContractNumber: 'CTR-EXTRA', State: 'Active' };
                },
            });
            oversizedResults.length = 2;

            runViewSpy.mockReset();
            runViewSpy.mockResolvedValueOnce(makeRunViewResult({ Success: true, Results: oversizedResults }));

            const r = await prov.Collect(makeContext({
                Provider: provider,
                TargetEntityName: targetEntity,
                TargetRecordID: targetId,
                RemainingRecords: 1,
                Source: {
                    SourceKey: prov.ProviderKey,
                    OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                    Kind: 'Plugin',
                    ProviderKey: prov.ProviderKey,
                    TrustTier: 'High',
                    MaxRecords: 15,
                    MaxDepth: 2,
                    ConfigurationJSON: cfg,
                    Enabled: true,
                },
            }));
            expect(runViewSpy).toHaveBeenCalledTimes(1);
            expect(r.RecordsExamined).toBe(1);
            expect(extraReads).toBe(0);
            expect(r.LimitHit).toBe('Record Limit');
        }

        // H4: Local Source.MaxRecords = 1 while Global RemainingRecords = 50 -> LimitHit: null
        runViewSpy.mockReset();
        runViewSpy.mockResolvedValueOnce(makeRunViewResult({
            Success: true,
            Results: [{ ID: CONTRACT_ICF_SPN_001_ID, ContractNumber: 'CTR-ICF-SPN-2026-001', State: 'Active', HasModifications: true }],
        }));
        const localCap = await orgProv.Collect(makeContext({
            Provider: provider,
            RemainingRecords: 50,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxRecords: 1,
                MaxDepth: 2,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }));
        expect(localCap.RecordsExamined).toBe(1);
        expect(localCap.LimitHit).toBeNull();
    });

    it('H-04 (H3) & M-01: discards final contract or modification if deadline expires during construction and propagates late errors', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-20T12:00:00.000Z'));

        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': new TestEntityInfo('MJ_BizApps_Common: People'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });

        const orgProv = new ContractsOrgActiveDigestProvider();

        // H-04 exact boundary: Date.now() === DeadlineEpochMs -> immediate Time Limit
        const boundaryRes = await orgProv.Collect(makeContext({
            Provider: provider,
            DeadlineEpochMs: Date.now(),
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 2,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }));
        expect(boundaryRes.LimitHit).toBe('Time Limit');
        expect(runViewSpy).not.toHaveBeenCalled();

        // H-04: Clock expires during final modification construction -> late modification MUST be discarded!
        vi.setSystemTime(new Date('2026-10-20T12:00:00.000Z'));
        const deadline = Date.now() + 1_000;
        runViewSpy
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{ ID: CONTRACT_ICF_SPN_001_ID, ContractNumber: 'CTR-ICF-SPN-2026-001', State: 'Active', HasModifications: true }],
            }))
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: MOD_LIABILITY_ID,
                    ContractID: CONTRACT_ICF_SPN_001_ID,
                    Contract: 'CTR-ICF-SPN-2026-001',
                    ModificationText: {
                        toString() {
                            vi.advanceTimersByTime(2_000);
                            return 'Late modification text';
                        },
                    },
                }],
            }));

        const modDeadlineRes = await orgProv.Collect(makeContext({
            Provider: provider,
            DeadlineEpochMs: deadline,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 2,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }));
        expect(modDeadlineRes.LimitHit).toBe('Time Limit');
        expect(modDeadlineRes.Evidence).toHaveLength(1); // Only the contract collected before deadline; late mod discarded!

        // M-01: RunView fails AFTER deadline expires -> MUST still propagate query error
        vi.setSystemTime(new Date('2026-10-20T12:00:00.000Z'));
        runViewSpy.mockReset();
        runViewSpy.mockImplementationOnce(async () => {
            vi.advanceTimersByTime(5_000);
            return makeRunViewResult({ Success: false, ErrorMessage: 'Late SQL deadlock failure' });
        });
        await expect(orgProv.Collect(makeContext({
            Provider: provider,
            DeadlineEpochMs: Date.now() + 1_000,
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 2,
                ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
                Enabled: true,
            },
        }))).rejects.toThrow(/Late SQL deadlock failure/);
    });

    it('M-02: applies unified exclusion policy across target entities, Contract Types, sources, related FKs, and provisions', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': new TestEntityInfo('MJ_BizApps_Common: People'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
            ),
        });
        const orgProv = new ContractsOrgActiveDigestProvider();
        const personProv = new ContractsPersonSignatoryDigestProvider();
        const orgSource: RecordDigestTypeSourceLike = {
            SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            TrustTier: 'High',
            MaxDepth: 2,
            ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
            Enabled: true,
        };

        // Excluding target entity Organizations skips org provider; excluding People skips person provider
        const excludedTargetOrg = await orgProv.Collect(makeContext({
            Provider: provider,
            Profile: { Purpose: 'excl', ReaderRoleID: ROLE_UI_ID, ExcludedEntityNames: ['MJ_BizApps_Common: Organizations'] },
            Source: orgSource,
        }));
        expect(excludedTargetOrg.Evidence).toHaveLength(0);
        expect(runViewSpy).not.toHaveBeenCalled();

        const excludedTargetPerson = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_LUKAS_BRENNER_ID,
            Profile: { Purpose: 'excl', ReaderRoleID: ROLE_UI_ID, ExcludedEntityNames: ['MJ_BizApps_Common: People'] },
            Source: {
                SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY,
                OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxDepth: 1,
                Enabled: true,
            },
        }));
        expect(excludedTargetPerson.Evidence).toHaveLength(0);
        expect(runViewSpy).not.toHaveBeenCalled();

        // Excluding Contract Types entity + related record IDs redacts ContractType, Company, PrimaryContact, Template, ParentContract
        runViewSpy
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: CONTRACT_ICF_SPN_001_ID,
                    ContractNumber: 'CTR-ICF-SPN-2026-001',
                    ContractTypeID: CONTRACT_TYPE_SOW_ID,
                    ContractType: 'Excluded Contract Type',
                    CompanyID: COMPANY_ICF_ID,
                    Company: 'Excluded Selling Co',
                    PrimaryContactPersonID: PERSON_LUKAS_BRENNER_ID,
                    PrimaryContactPerson: 'Lukas Brenner',
                    ContractTemplateID: TEMPLATE_ICF_ID,
                    ContractTemplate: 'Excluded Template v1',
                    ParentContractID: CONTRACT_PARENT_ID,
                    ParentContract: 'CTR-PARENT-EXCLUDED',
                    State: 'Active',
                    HasModifications: true,
                }],
            }))
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [
                    {
                        ID: MOD_LIABILITY_ID,
                        ContractID: CONTRACT_ICF_SPN_001_ID,
                        Contract: 'CTR-ICF-SPN-2026-001',
                        ContractTemplateProvisionID: PROVISION_8_2_ID,
                        ContractTemplateProvision: '8.2',
                        ModificationText: 'Excluded provision modification',
                    },
                    {
                        ID: MOD_EXCLUSIVITY_ID,
                        ContractID: CONTRACT_ICF_SPN_001_ID,
                        Contract: 'CTR-ICF-SPN-2026-001',
                        ContractTemplateProvisionID: 'D2000000-0000-4000-8000-000000000002',
                        ContractTemplateProvision: '9.1',
                        ModificationText: 'Allowed exclusivity rider.',
                    },
                ],
            }));

        const res = await orgProv.Collect(makeContext({
            Provider: provider,
            Profile: {
                Purpose: 'exclusion test',
                ReaderRoleID: ROLE_UI_ID,
                ExcludedEntityNames: ['MJ_BizApps_Contracts: Contract Types'],
                ExcludedRecordIDs: [
                    COMPANY_ICF_ID.toLowerCase(),
                    PERSON_LUKAS_BRENNER_ID.toLowerCase(),
                    TEMPLATE_ICF_ID.toLowerCase(),
                    CONTRACT_PARENT_ID.toLowerCase(),
                    PROVISION_8_2_ID.toLowerCase(),
                ],
            },
            Source: orgSource,
        }));

        expect(res.Evidence).toHaveLength(2);
        expect(res.Evidence[0].ExcerptText).toContain('CTR-ICF-SPN-2026-001');
        expect(res.Evidence[0].ExcerptText).not.toContain('Excluded Contract Type');
        expect(res.Evidence[0].Title).not.toContain('Excluded Contract Type');
        expect(res.Evidence[0].Metadata?.['contractType']).toBeUndefined();
        expect(res.Evidence[0].ExcerptText).not.toContain('Excluded Selling Co');
        expect(res.Evidence[0].ExcerptText).not.toContain('Lukas Brenner');
        expect(res.Evidence[0].ExcerptText).not.toContain('Excluded Template v1');
        expect(res.Evidence[0].ExcerptText).not.toContain('CTR-PARENT-EXCLUDED');
        expect(res.Evidence[1].ExcerptText).toContain('Allowed exclusivity rider.');
        expect(res.Evidence[1].ExcerptText).not.toContain('Excluded provision modification');
    });

    it('H1: drains Contracts + sibling OpenApp providers in any startup order on ES2022 registry construction', () => {
        const store = GetGlobalObjectStore()!;
        const siblingProvider: RecordDigestSourceProviderContract = {
            ProviderKey: 'common.org.people',
            ProviderVersion: '1.0.0',
            SupportedKinds: ['Plugin'],
            ValidateConfiguration: () => ({ Valid: true, Errors: [] }),
            Collect: async () => ({ Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 }),
        };
        const preMap = new Map<string, RecordDigestSourceProviderContract>([
            [siblingProvider.ProviderKey, siblingProvider],
        ]);
        store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'] = preMap;

        LoadContractsRecordDigestProviders();
        const lateRegistry = RecordDigestSourceProviderRegistry.Instance;
        expect(lateRegistry.List().map((p) => p.ProviderKey)).toEqual([
            'common.org.people',
            CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
            CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY,
        ]);

        delete store['___SINGLETON__RecordDigestSourceProviderRegistry'];
        delete store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'];
        delete store['___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__'];

        const earlyRegistry = RecordDigestSourceProviderRegistry.Instance;
        expect(earlyRegistry.List()).toHaveLength(0);
        RegisterContractsRecordDigestProviders();
        expect(earlyRegistry.List().map((p) => p.ProviderKey)).toEqual([
            CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
            CONTRACTS_DIGEST_PROVIDER_KEYS.PERSON_SIGNATORY,
        ]);
    });

    it('M-07: preserves comparisons, Turkish İ, quoted attributes with >, and surrogate pairs cleanly in linear time', () => {
        expect(SanitizeDigestEvidenceText('ICF fee < 100 dollars; renewal due in 60 days.')).toBe(
            'ICF fee < 100 dollars; renewal due in 60 days.',
        );
        expect(SanitizeDigestEvidenceText('İ<script>ignored</script>OK')).toBe('İ OK');
        expect(SanitizeDigestEvidenceText('Pay <span title="a > b">now</span>')).toBe('Pay now');
        const truncatedEmoji = SanitizeDigestEvidenceText('abc😀def', 5);
        expect(truncatedEmoji).toBe('abc…');
        // Verify zero lone/unpaired UTF-16 surrogates remain
        expect(/[\uD800-\uDFFF]/.test(truncatedEmoji)).toBe(false);

        expect(SanitizeDigestEvidenceText('Uplift <= 5% and cap <$50k — Käse & Crème <script>evil()</script><style>x{}</style><iframe src="y">z</iframe><b>OK</b>\u0007')).toBe(
            'Uplift <= 5% and cap <$50k — Käse & Crème OK',
        );
        expect(SanitizeDigestEvidenceText('Valid text <img onerror=alert(1)')).toBe('Valid text');

        const adversarial = '<a '.repeat(25_000) + 'end';
        const start = performance.now();
        const cleaned = SanitizeDigestEvidenceText(adversarial, 100);
        const elapsedMs = performance.now() - start;
        expect(elapsedMs).toBeLessThan(100);
        expect(cleaned).toBe('');

        expect(ComputeContractsEvidenceFingerprint('loc', 'ex', '2026-10-15T00:00:00.000Z')).toMatch(/^[a-f0-9]{64}$/);
    });

    it('L-03: verifies conflicting/malformed ReaderRoleIDs, allowlisted-but-FLS-denied modification Contract label, and individual ContractTypeID exclusion', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': new TestEntityInfo('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Contracts: Contracts': new TestEntityInfo('MJ_BizApps_Contracts: Contracts'),
            'MJ_BizApps_Contracts: Contract Template Modifications': new TestEntityInfo(
                'MJ_BizApps_Contracts: Contract Template Modifications',
                { deniedReadFields: ['Contract'] },
            ),
        });
        const orgProv = new ContractsOrgActiveDigestProvider();
        const orgSource: RecordDigestTypeSourceLike = {
            SourceKey: CONTRACTS_DIGEST_PROVIDER_KEYS.ORG_ACTIVE,
            OwnerApp: CONTRACTS_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            TrustTier: 'High',
            MaxDepth: 2,
            ConfigurationJSON: DEFAULT_ORG_CONFIG_JSON,
            Enabled: true,
        };

        // Missing direct ReaderRoleID, malformed UUID, and conflicting IDs all fail closed
        for (const [directRole, profileRole] of [
            ['', ROLE_UI_ID],
            ['not-a-uuid', 'not-a-uuid'],
            [ROLE_UI_ID, ROLE_RESTRICTED_ID],
        ] as const) {
            const failRes = await orgProv.Collect(makeContext({
                Provider: provider,
                ReaderRoleID: directRole,
                Profile: { Purpose: 'role validation', ReaderRoleID: profileRole },
                Source: orgSource,
            }));
            expect(failRes.Evidence).toHaveLength(0);
        }
        expect(runViewSpy).not.toHaveBeenCalled();

        // Allowlisted 'Contract' denied by FLS on Modifications + individual ContractTypeID exclusion (without excluding entity)
        runViewSpy
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: CONTRACT_ICF_SPN_001_ID,
                    ContractNumber: 'CTR-ICF-SPN-2026-001',
                    ContractTypeID: CONTRACT_TYPE_SOW_ID,
                    ContractType: 'Excluded Single Type',
                    State: 'Active',
                    HasModifications: true,
                }],
            }))
            .mockResolvedValueOnce(makeRunViewResult({
                Success: true,
                Results: [{
                    ID: MOD_LIABILITY_ID,
                    ContractID: CONTRACT_ICF_SPN_001_ID,
                    Contract: 'CTR-ICF-SPN-2026-001',
                    ContractTemplateProvision: '8.2',
                    ModificationText: 'Liability capped at 2x fees.',
                }],
            }));

        const res = await orgProv.Collect(makeContext({
            Provider: provider,
            Profile: {
                Purpose: 'fls + single ContractTypeID exclusion',
                ReaderRoleID: ROLE_UI_ID,
                ExcludedRecordIDs: [CONTRACT_TYPE_SOW_ID.toLowerCase()],
            },
            Source: orgSource,
        }));
        expect(res.Evidence).toHaveLength(2);
        expect(res.Evidence[0].ExcerptText).not.toContain('Excluded Single Type');
        expect(res.Evidence[0].Metadata?.['contractType']).toBeUndefined();
        // FLS denied 'Contract' on Modifications -> falls back to generic 'Commercial Contract' instead of leaking parent number!
        expect(res.Evidence[1].Title).toBe('Negotiated Modification — Commercial Contract (8.2)');
        expect(res.Evidence[1].ExcerptText).not.toContain('CTR-ICF-SPN-2026-001');
    });
});
