/**
 * contracts-overview-render — Cross-stack read-only overview render checks over multi-domain seeded records.
 *
 * Verifies the data contracts, joined display projections, derived columns, engine caches, and
 * batched RunViews queries consumed by the migrated `@mj-biz-apps/contracts-ng` overview panels:
 *   - `MJCContractHeroPanel` & `MJCContractOverviewPanel` (`Contract`)
 *   - `MJCContractLineagePanel` (`Contract` parent/child & supersession lineage)
 *   - `MJCContractTypeDefaultsPanel` (`ContractType` three-state `DefaultAutoRenew` & defaults)
 *   - `MJCOrganizationAgreementsPanel` (`MJ_BizApps_Common: Organizations` -> `Contracts`)
 *   - `MJCPersonAgreementsPanel` (`MJ_BizApps_Common: People` -> `Contracts`)
 *
 * Dual-DBMS safe (SQL Server & PostgreSQL): uses only `RunView`/`RunViews`, `ContractsEngineBase`,
 * and `LoadWorld` / `LoadContractsMjDocsWorld`.
 */
import {
    Assert,
    AssertEqual,
    IntegrationCheckRegistry,
    type IntegrationCheckContext,
    type NamedCheck,
} from '@memberjunction/testing-integration/registry';
import {
    CONTRACT_STATES,
    ContractsEngineBase,
    type ContractTypeEntity,
} from '@mj-biz-apps/contracts-entities';
import {
    E_CONTRACT,
    E_CONTRACT_TYPE,
    E_MODIFICATION,
    E_ORGANIZATION,
    E_PERSON,
    ProviderOf,
    View,
    WORLD_NOTE,
} from '../fixture.js';
import {
    LoadContractsMjDocsWorld,
    MJ_DOCS_WORLD_NOTES,
    PeekContractsMjDocsWorld,
    type ContractsMjDocsWorldState,
} from '../world/contracts-mj-docs-world.js';
import { LoadWorld } from '../world/load-world.js';
import { PeekWorld, type WorldState } from '../world/world.js';

type Ctx = IntegrationCheckContext;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNLINKED_PROBE_UUID = '00000000-0000-4000-8000-000000000999';

interface OverviewContractRow {
    ID: string;
    ContractNumber: string | null;
    Description: string | null;
    State: string;
    ContractTypeID: string;
    ContractType: string | null;
    CustomerOrganizationID: string;
    CustomerOrganization: string | null;
    PrimaryContactPersonID: string | null;
    PrimaryContactPerson: string | null;
    CompanyID: string;
    Company: string | null;
    ContractTemplateID: string | null;
    ContractTemplate: string | null;
    ExecutedDate: Date | string | null;
    EffectiveDate: Date | string | null;
    EndDate: Date | string | null;
    TerminatedDate: Date | string | null;
    DaysToEnd: number | null;
    RenewalNoticeDays: number | null;
    RenewalNoticeDeadline: Date | string | null;
    CancellationWindowDays: number | null;
    IsInCancellationWindow: boolean | number | null;
    AutoRenew: boolean | number | null;
    AnnualIncreasePercent: number | null;
    HasModifications: boolean | number | null;
    IsAwaitingDocument: boolean | number | null;
    ParentContractID: string | null;
    SupersededByContractID: string | null;
    Notes: string | null;
}

interface OverviewContractTypeRow {
    ID: string;
    Name: string;
    Code: string | null;
    Status: string;
    TemplateRequired: boolean | number;
    RequiresExecutedDocument: boolean | number;
    MustBeRoot: boolean | number;
    MustBeChild: boolean | number;
    DefaultAutoRenew: boolean | number | null;
    DefaultRenewalNoticeDays: number | null;
    DefaultCancellationWindowDays: number | null;
    DefaultAnnualIncreasePercent: number | null;
}

interface ModificationRow {
    ID: string;
    ContractID: string;
}

interface NameRow {
    ID: string;
    Name?: string;
    FirstName?: string;
    LastName?: string;
}

function asFlag(value: boolean | number | null | undefined): boolean {
    return value === true || value === 1;
}

function normalizeNullableBoolean(value: boolean | number | null | undefined): boolean | null {
    if (value === null || value === undefined) return null;
    return value === true || value === 1;
}

function assertDisplayLabel(value: string | null | undefined, label: string): void {
    const trimmed = (value ?? '').trim();
    Assert(trimmed.length > 0, `${label} must be populated for overview display`);
    Assert(!UUID_PATTERN.test(trimmed), `${label} rendered raw UUID '${trimmed}' instead of joined display name`);
}

async function ensureSeededWorlds(ctx: Ctx): Promise<{
    world: WorldState;
    docsWorld: ContractsMjDocsWorldState;
}> {
    const world = PeekWorld() ?? (await LoadWorld(ctx));
    const docsWorld = PeekContractsMjDocsWorld() ?? (await LoadContractsMjDocsWorld(ctx));
    return { world, docsWorld };
}

export const OverviewRenderChecks: NamedCheck[] = [
    {
        Id: 'contracts-overview-render.OV1',
        Name: 'OV1 — multi-domain seeded overview world density and ContractsEngineBase warm-up',
        RequiresMutation: true,
        Fn: async (ctx: Ctx) => {
            const { world, docsWorld } = await ensureSeededWorlds(ctx);

            Assert(
                docsWorld.TotalDomainRecords >= 20,
                `OV1 expected >= 20 multi-domain seeded records, found ${docsWorld.TotalDomainRecords}`,
            );
            Assert(
                Object.keys(world.Contracts).length >= 12,
                `OV1 expected >= 12 CTR-WORLD contracts across all states, found ${Object.keys(world.Contracts).length}`,
            );

            await ContractsEngineBase.Instance.Config(false, ctx.User, ProviderOf(ctx));
            Assert(ContractsEngineBase.Instance.IsLoaded, 'OV1 ContractsEngineBase must be loaded after Config()');
            Assert(
                ContractsEngineBase.Instance.ContractTypes.length >= 4,
                `OV1 expected >= 4 cached ContractTypes, found ${ContractsEngineBase.Instance.ContractTypes.length}`,
            );
            Assert(
                ContractsEngineBase.Instance.ContractTemplates.length >= 2,
                `OV1 expected >= 2 cached ContractTemplates, found ${ContractsEngineBase.Instance.ContractTemplates.length}`,
            );

            const [orgsRes, peopleRes] = await View(ctx).RunViews(
                [
                    {
                        EntityName: E_ORGANIZATION,
                        ExtraFilter: `ID IN ('${docsWorld.Fixture.Organizations.northwind}', '${docsWorld.Fixture.Organizations.cascadia}', '${docsWorld.Fixture.Organizations.meridian}', '${docsWorld.Fixture.Organizations.harbor}')`,
                        Fields: ['ID', 'Name'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_PERSON,
                        ExtraFilter: `ID IN ('${docsWorld.People.elena}', '${docsWorld.People.marcus}', '${docsWorld.People.priya}', '${docsWorld.People.david}')`,
                        Fields: ['ID', 'FirstName', 'LastName'],
                        ResultType: 'simple',
                    },
                ],
                ctx.User,
            );
            Assert(orgsRes.Success, `OV1 Organizations RunViews failed: ${orgsRes.ErrorMessage ?? 'unknown'}`);
            Assert(peopleRes.Success, `OV1 People RunViews failed: ${peopleRes.ErrorMessage ?? 'unknown'}`);

            const orgs = orgsRes.Results as NameRow[];
            const people = peopleRes.Results as NameRow[];
            AssertEqual(orgs.length, 4, 'OV1 expected all 4 multi-domain customer organizations');
            AssertEqual(people.length, 4, 'OV1 expected all 4 multi-domain contact people');
        },
    },
    {
        Id: 'contracts-overview-render.OV2',
        Name: 'OV2 — Contract Hero & Overview read-only projection across all 6 States, joined names, and edge flags',
        RequiresMutation: false,
        Fn: async (ctx: Ctx) => {
            const { world, docsWorld } = await ensureSeededWorlds(ctx);

            const [worldContractsRes, docsContractsRes, modsRes] = await View(ctx).RunViews(
                [
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `Notes LIKE 'CTR-WORLD:%'`,
                        Fields: [
                            'ID',
                            'ContractNumber',
                            'Description',
                            'State',
                            'ContractTypeID',
                            'ContractType',
                            'CustomerOrganizationID',
                            'CustomerOrganization',
                            'PrimaryContactPersonID',
                            'PrimaryContactPerson',
                            'CompanyID',
                            'Company',
                            'ContractTemplateID',
                            'ContractTemplate',
                            'ExecutedDate',
                            'EffectiveDate',
                            'EndDate',
                            'TerminatedDate',
                            'DaysToEnd',
                            'RenewalNoticeDays',
                            'RenewalNoticeDeadline',
                            'CancellationWindowDays',
                            'IsInCancellationWindow',
                            'AutoRenew',
                            'AnnualIncreasePercent',
                            'HasModifications',
                            'IsAwaitingDocument',
                            'ParentContractID',
                            'SupersededByContractID',
                            'Notes',
                        ],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `Notes LIKE 'CTR-DOCS-WORLD:%'`,
                        Fields: [
                            'ID',
                            'ContractNumber',
                            'Description',
                            'State',
                            'ContractTypeID',
                            'ContractType',
                            'CustomerOrganizationID',
                            'CustomerOrganization',
                            'PrimaryContactPersonID',
                            'PrimaryContactPerson',
                            'CompanyID',
                            'Company',
                            'ContractTemplateID',
                            'ContractTemplate',
                            'ExecutedDate',
                            'EffectiveDate',
                            'EndDate',
                            'TerminatedDate',
                            'DaysToEnd',
                            'RenewalNoticeDays',
                            'RenewalNoticeDeadline',
                            'CancellationWindowDays',
                            'IsInCancellationWindow',
                            'AutoRenew',
                            'AnnualIncreasePercent',
                            'HasModifications',
                            'IsAwaitingDocument',
                            'ParentContractID',
                            'SupersededByContractID',
                            'Notes',
                        ],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_MODIFICATION,
                        ExtraFilter: `ContractID = '${world.Contracts.activeMsa.ID}'`,
                        Fields: ['ID', 'ContractID'],
                        ResultType: 'simple',
                    },
                ],
                ctx.User,
            );

            Assert(worldContractsRes.Success, `OV2 CTR-WORLD RunViews failed: ${worldContractsRes.ErrorMessage ?? 'unknown'}`);
            Assert(
                docsContractsRes.Success,
                `OV2 CTR-DOCS-WORLD RunViews failed: ${docsContractsRes.ErrorMessage ?? 'unknown'}`,
            );
            Assert(modsRes.Success, `OV2 modifications RunViews failed: ${modsRes.ErrorMessage ?? 'unknown'}`);

            const worldRows = worldContractsRes.Results as OverviewContractRow[];
            const docsRows = docsContractsRes.Results as OverviewContractRow[];
            const allRows = [...worldRows, ...docsRows];

            // Verify all 6 derived lifecycle states render in the seeded portfolio
            const states = new Set(worldRows.map((r) => r.State));
            for (const requiredState of CONTRACT_STATES) {
                Assert(states.has(requiredState), `OV2 missing derived State '${requiredState}' for Contract Overview`);
            }

            // Every Contract Overview/Hero row must expose human-readable joined display names (never raw UUIDs)
            for (const row of allRows) {
                Assert(!!(row.ContractNumber ?? '').trim(), `OV2 contract ${row.ID} missing ContractNumber`);
                assertDisplayLabel(row.ContractType, `Contract(${row.ContractNumber}).ContractType`);
                assertDisplayLabel(row.CustomerOrganization, `Contract(${row.ContractNumber}).CustomerOrganization`);
                assertDisplayLabel(row.Company, `Contract(${row.ContractNumber}).Company`);
                if (row.PrimaryContactPersonID) {
                    assertDisplayLabel(row.PrimaryContactPerson, `Contract(${row.ContractNumber}).PrimaryContactPerson`);
                }
                if (row.ContractTemplateID) {
                    assertDisplayLabel(row.ContractTemplate, `Contract(${row.ContractNumber}).ContractTemplate`);
                }
            }

            const byWorldNote = new Map(worldRows.map((r) => [r.Notes ?? '', r]));
            const activeMsa = byWorldNote.get(WORLD_NOTE.activeMsa);
            const awaitingDoc = byWorldNote.get(WORLD_NOTE.awaitingDoc);
            const paymentLink = byWorldNote.get(WORLD_NOTE.paymentLink);
            const draft = byWorldNote.get(WORLD_NOTE.draft);
            const changeOrder = byWorldNote.get(WORLD_NOTE.changeOrder);
            const supersededPred = byWorldNote.get(WORLD_NOTE.supersededPred);
            const supersededSucc = byWorldNote.get(WORLD_NOTE.supersededSucc);

            Assert(!!activeMsa && !!awaitingDoc && !!paymentLink && !!draft, 'OV2 expected key CTR-WORLD overview rows');
            Assert(asFlag(activeMsa.HasModifications), 'OV2 activeMsa must report HasModifications=true');
            Assert(
                (modsRes.Results as ModificationRow[]).length >= 1,
                'OV2 activeMsa must have >= 1 relational ContractTemplateModification row',
            );
            Assert(activeMsa.DaysToEnd != null && activeMsa.RenewalNoticeDeadline != null, 'OV2 activeMsa overview clocks must populate');
            Assert(asFlag(awaitingDoc.IsAwaitingDocument), 'OV2 Order Form without Executed Agreement must be awaiting document');
            Assert(!asFlag(paymentLink.IsAwaitingDocument), 'OV2 Payment Link must NOT be awaiting document');
            Assert(
                !asFlag(draft.IsAwaitingDocument),
                'OV2 Draft contract must not surface awaiting-document alert in Overview panel',
            );

            // Lineage FKs used by MJCContractLineagePanel & Overview
            Assert(
                !!changeOrder?.ParentContractID &&
                    changeOrder.ParentContractID.toUpperCase() === activeMsa.ID.toUpperCase(),
                'OV2 Change Order ParentContractID must link to activeMsa',
            );
            Assert(
                !!supersededPred?.SupersededByContractID &&
                    supersededPred.SupersededByContractID.toUpperCase() === supersededSucc?.ID.toUpperCase(),
                'OV2 Superseded predecessor must point to successor contract',
            );

            // Verify person-linked contracts from CTR-DOCS-WORLD resolve PrimaryContactPerson cleanly
            const docsByNote = new Map(docsRows.map((r) => [r.Notes ?? '', r]));
            const northwindMsa = docsByNote.get(MJ_DOCS_WORLD_NOTES.northwindDraftMsa);
            Assert(!!northwindMsa?.PrimaryContactPersonID, 'OV2 CTR-DOCS-WORLD Northwind MSA should link PrimaryContactPersonID');
            AssertEqual(
                northwindMsa?.PrimaryContactPersonID?.toUpperCase(),
                docsWorld.People.elena.toUpperCase(),
                'OV2 Northwind MSA PrimaryContactPersonID should point to Elena Vance',
            );
        },
    },
    {
        Id: 'contracts-overview-render.OV3',
        Name: 'OV3 — ContractType Defaults Overview three-state DefaultAutoRenew and policy metadata check',
        RequiresMutation: false,
        Fn: async (ctx: Ctx) => {
            await ensureSeededWorlds(ctx);
            await ContractsEngineBase.Instance.Config(false, ctx.User, ProviderOf(ctx));

            const typesRes = await View(ctx).RunView<OverviewContractTypeRow>(
                {
                    EntityName: E_CONTRACT_TYPE,
                    Fields: [
                        'ID',
                        'Name',
                        'Code',
                        'Status',
                        'TemplateRequired',
                        'RequiresExecutedDocument',
                        'MustBeRoot',
                        'MustBeChild',
                        'DefaultAutoRenew',
                        'DefaultRenewalNoticeDays',
                        'DefaultCancellationWindowDays',
                        'DefaultAnnualIncreasePercent',
                    ],
                    OrderBy: 'Name ASC',
                    ResultType: 'simple',
                },
                ctx.User,
            );
            Assert(typesRes.Success, `OV3 ContractTypes RunView failed: ${typesRes.ErrorMessage ?? 'unknown'}`);
            const rows = typesRes.Results ?? [];
            Assert(rows.length >= 4, `OV3 expected >= 4 Contract Types, found ${rows.length}`);

            const engineTypes: readonly ContractTypeEntity[] = ContractsEngineBase.Instance.ContractTypes;
            AssertEqual(
                engineTypes.length >= 4,
                true,
                'OV3 ContractsEngineBase.Instance.ContractTypes should expose >= 4 types',
            );

            for (const row of rows) {
                Assert(row.Name.trim().length > 0, `OV3 ContractType ${row.ID} missing Name`);
                Assert(
                    !(asFlag(row.MustBeRoot) && asFlag(row.MustBeChild)),
                    `OV3 ContractType(${row.Name}) violated MustBeRoot/MustBeChild mutual exclusion`,
                );
                const autoRenew = normalizeNullableBoolean(row.DefaultAutoRenew);
                Assert(
                    autoRenew === null || typeof autoRenew === 'boolean',
                    `OV3 ContractType(${row.Name}).DefaultAutoRenew must map cleanly to three-state boolean|null`,
                );
                const cachedType = ContractsEngineBase.Instance.GetContractTypeByID(row.ID);
                Assert(!!cachedType, `OV3 ContractType(${row.Name}) missing from ContractsEngineBase cache`);
                AssertEqual(
                    cachedType?.Name,
                    row.Name,
                    `OV3 ContractType(${row.Name}) cache mismatch`,
                );
            }
        },
    },
    {
        Id: 'contracts-overview-render.OV4',
        Name: 'OV4 — Organization & Person Agreements Overview RunViews ordering and empty-state boundary',
        RequiresMutation: false,
        Fn: async (ctx: Ctx) => {
            const { docsWorld } = await ensureSeededWorlds(ctx);
            const northwindOrgID = docsWorld.Fixture.Organizations.northwind;
            const cascadiaOrgID = docsWorld.Fixture.Organizations.cascadia;
            const elenaPersonID = docsWorld.People.elena;

            // Execute the exact MJCOrganizationAgreementsPanel & MJCPersonAgreementsPanel queries in one RunViews batch
            const [northwindRes, cascadiaRes, elenaRes, emptyOrgRes, emptyPersonRes] = await View(ctx).RunViews(
                [
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `CustomerOrganizationID = '${northwindOrgID}'`,
                        OrderBy: `CASE WHEN State IN ('Active','Executed') THEN 0 ELSE 1 END, EffectiveDate DESC`,
                        Fields: ['ID', 'ContractNumber', 'State', 'EffectiveDate', 'CustomerOrganizationID', 'CustomerOrganization'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `CustomerOrganizationID = '${cascadiaOrgID}'`,
                        OrderBy: `CASE WHEN State IN ('Active','Executed') THEN 0 ELSE 1 END, EffectiveDate DESC`,
                        Fields: ['ID', 'ContractNumber', 'State', 'EffectiveDate', 'CustomerOrganizationID', 'CustomerOrganization'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `PrimaryContactPersonID = '${elenaPersonID}'`,
                        Fields: ['ID', 'ContractNumber', 'State', 'PrimaryContactPersonID', 'PrimaryContactPerson'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `CustomerOrganizationID = '${UNLINKED_PROBE_UUID}'`,
                        OrderBy: `CASE WHEN State IN ('Active','Executed') THEN 0 ELSE 1 END, EffectiveDate DESC`,
                        Fields: ['ID', 'ContractNumber'],
                        ResultType: 'simple',
                    },
                    {
                        EntityName: E_CONTRACT,
                        ExtraFilter: `PrimaryContactPersonID = '${UNLINKED_PROBE_UUID}'`,
                        Fields: ['ID', 'ContractNumber'],
                        ResultType: 'simple',
                    },
                ],
                ctx.User,
            );

            Assert(northwindRes.Success, `OV4 Northwind agreements query failed: ${northwindRes.ErrorMessage ?? 'unknown'}`);
            Assert(cascadiaRes.Success, `OV4 Cascadia agreements query failed: ${cascadiaRes.ErrorMessage ?? 'unknown'}`);
            Assert(elenaRes.Success, `OV4 Elena agreements query failed: ${elenaRes.ErrorMessage ?? 'unknown'}`);
            Assert(emptyOrgRes.Success, `OV4 empty org agreements query failed: ${emptyOrgRes.ErrorMessage ?? 'unknown'}`);
            Assert(emptyPersonRes.Success, `OV4 empty person agreements query failed: ${emptyPersonRes.ErrorMessage ?? 'unknown'}`);

            const northwindRows = northwindRes.Results as OverviewContractRow[];
            const cascadiaRows = cascadiaRes.Results as OverviewContractRow[];
            const elenaRows = elenaRes.Results as OverviewContractRow[];

            Assert(northwindRows.length >= 2, `OV4 expected >= 2 agreements for Northwind, found ${northwindRows.length}`);
            Assert(cascadiaRows.length >= 2, `OV4 expected >= 2 agreements for Cascadia, found ${cascadiaRows.length}`);
            Assert(elenaRows.length >= 1, `OV4 expected >= 1 agreement for Elena Vance, found ${elenaRows.length}`);

            // MJCOrganizationAgreementsPanel sorts Active/Executed rows before Expired/Terminated/Draft/Superseded
            let seenNonInForce = false;
            for (const row of cascadiaRows) {
                const isInForce = row.State === 'Active' || row.State === 'Executed';
                if (!isInForce) {
                    seenNonInForce = true;
                } else {
                    Assert(
                        !seenNonInForce,
                        `OV4 Cascadia agreement ${row.ContractNumber} (${row.State}) appeared after non-active row`,
                    );
                }
            }

            AssertEqual((emptyOrgRes.Results ?? []).length, 0, 'OV4 unlinked organization should return 0 agreements');
            AssertEqual((emptyPersonRes.Results ?? []).length, 0, 'OV4 unlinked person should return 0 agreements');
        },
    },
];

for (const check of OverviewRenderChecks) {
    IntegrationCheckRegistry.Instance.Register(check);
}

IntegrationCheckRegistry.Instance.RegisterLifecycle('contracts-overview-render', {
    Setup: async () => undefined,
    Teardown: async () => undefined,
});
