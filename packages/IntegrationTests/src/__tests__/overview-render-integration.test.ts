/**
 * Multi-domain seeded cross-stack integration test for `contracts-overview-render` (`OV1`–`OV4`).
 *
 * Drives the registered `contracts-overview-render` bundle from `IntegrationCheckRegistry`
 * end-to-end across a >= 25-record multi-domain seeded dataset (Companies, Organizations, People,
 * Roles, Contract Types with three-state `DefaultAutoRenew`, Templates, Provisions, Modifications,
 * MJ: Artifacts / Versions, and Contracts covering all 6 derived lifecycle states) through
 * `ContractsEngineBase`, `RunView`/`RunViews`, and `test-harnesses/integration.mjs` wiring.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    BaseEntity,
    EntityInfo,
    EntityPermissionInfo,
    Metadata,
    type IMetadataProvider,
    type RunViewParams,
    type RunViewResult,
    UserInfo,
} from '@memberjunction/core';
import {
    IntegrationCheckRegistry,
    type IntegrationCheckContext,
} from '@memberjunction/testing-integration/registry';
import {
    ContractsEngineBase,
    ContractTemplateEntity,
    ContractTypeEntity,
    TEMPLATE_PUBLISHED,
} from '@mj-biz-apps/contracts-entities';
import '../index.js';
import {
    E_ARTIFACT,
    E_ARTIFACT_TYPE,
    E_ARTIFACT_VERSION,
    E_COMPANY,
    E_CONTRACT,
    E_CONTRACT_TYPE,
    E_MODIFICATION,
    E_ORGANIZATION,
    E_PERSON,
    E_PROVISION,
    E_ROLE,
    E_TEMPLATE,
    E_TEMPLATE_TYPE,
    FIXTURE_COMPANY_NAME,
    WORLD_NOTE,
    WORLD_TEMPLATE_NAME,
    WORLD_TEMPLATE_VERSION,
} from '../fixture.js';
import {
    MJ_DOCS_ARTIFACT_NAMES,
    MJ_DOCS_BAA_TEMPLATE_VERSION,
    MJ_DOCS_WORLD_NOTES,
    ResetContractsMjDocsWorldCache,
} from '../world/contracts-mj-docs-world.js';
import { SetWorld } from '../world/world.js';

interface SeedRow {
    ID: string;
    [key: string]: string | number | boolean | Date | null | undefined;
}

const IDS = {
    company: '10000000-0000-4000-8000-000000000001',
    orgs: {
        northwind: '20000000-0000-4000-8000-000000000001',
        cascadia: '20000000-0000-4000-8000-000000000002',
        meridian: '20000000-0000-4000-8000-000000000003',
        harbor: '20000000-0000-4000-8000-000000000004',
    },
    people: {
        elena: '30000000-0000-4000-8000-000000000001',
        marcus: '30000000-0000-4000-8000-000000000002',
        priya: '30000000-0000-4000-8000-000000000003',
        david: '30000000-0000-4000-8000-000000000004',
    },
    types: {
        orderForm: '40000000-0000-4000-8000-000000000001',
        paymentLink: '40000000-0000-4000-8000-000000000002',
        changeOrder: '40000000-0000-4000-8000-000000000003',
        sow: '40000000-0000-4000-8000-000000000004',
    },
    templateType: '50000000-0000-4000-8000-000000000001',
    templates: {
        itMsa: '51000000-0000-4000-8000-000000000001',
        baa: '51000000-0000-4000-8000-000000000002',
    },
    provisions: {
        p1: '52000000-0000-4000-8000-000000000001',
        p2: '52000000-0000-4000-8000-000000000002',
        p3: '52000000-0000-4000-8000-000000000003',
        p4: '52000000-0000-4000-8000-000000000004',
        baa1: '52000000-0000-4000-8000-000000000005',
        baa2: '52000000-0000-4000-8000-000000000006',
    },
    artifacts: {
        a1: '60000000-0000-4000-8000-000000000001',
        a2: '60000000-0000-4000-8000-000000000002',
        a3: '60000000-0000-4000-8000-000000000003',
        a4: '60000000-0000-4000-8000-000000000004',
        a5: '60000000-0000-4000-8000-000000000005',
    },
    artifactType: '61000000-0000-4000-8000-000000000001',
    contracts: {
        activeMsa: '70000000-0000-4000-8000-000000000001',
        noticePassed: '70000000-0000-4000-8000-000000000002',
        executedFuture: '70000000-0000-4000-8000-000000000003',
        awaitingDoc: '70000000-0000-4000-8000-000000000004',
        paymentLink: '70000000-0000-4000-8000-000000000005',
        expired: '70000000-0000-4000-8000-000000000006',
        draft: '70000000-0000-4000-8000-000000000007',
        changeOrder: '70000000-0000-4000-8000-000000000008',
        terminated: '70000000-0000-4000-8000-000000000009',
        cancelWindow: '70000000-0000-4000-8000-000000000010',
        supersededPred: '70000000-0000-4000-8000-000000000011',
        supersededSucc: '70000000-0000-4000-8000-000000000012',
        docsNorthwindMsa: '70000000-0000-4000-8000-000000000013',
        docsCascadiaMemo: '70000000-0000-4000-8000-000000000014',
        docsMeridianExec: '70000000-0000-4000-8000-000000000015',
        docsHarborSow: '70000000-0000-4000-8000-000000000016',
        docsNorthwindCo: '70000000-0000-4000-8000-000000000017',
        docsNorthwindPayLink: '70000000-0000-4000-8000-000000000018',
        docsCascadiaExpired: '70000000-0000-4000-8000-000000000019',
        docsHarborTerminated: '70000000-0000-4000-8000-000000000020',
    },
} as const;

function utcDay(offsetDays: number): Date {
    const now = new Date();
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d;
}

function buildSeededTables(): Map<string, SeedRow[]> {
    const tables = new Map<string, SeedRow[]>();

    tables.set(E_COMPANY, [{ ID: IDS.company, Name: FIXTURE_COMPANY_NAME, Description: 'Multi-domain fixture company' }]);

    tables.set(E_ORGANIZATION, [
        { ID: IDS.orgs.northwind, Name: 'Northwind Association', Status: 'Active' },
        { ID: IDS.orgs.cascadia, Name: 'Cascadia Health Society', Status: 'Active' },
        { ID: IDS.orgs.meridian, Name: 'Meridian Credit Union', Status: 'Active' },
        { ID: IDS.orgs.harbor, Name: 'Harbor Point Institute', Status: 'Active' },
    ]);

    tables.set(E_PERSON, [
        { ID: IDS.people.elena, FirstName: 'Elena', LastName: 'Vance', Status: 'Active' },
        { ID: IDS.people.marcus, FirstName: 'Marcus', LastName: 'Chen', Status: 'Active' },
        { ID: IDS.people.priya, FirstName: 'Priya', LastName: 'Nair', Status: 'Active' },
        { ID: IDS.people.david, FirstName: 'David', LastName: 'Okafor', Status: 'Active' },
    ]);

    tables.set(E_ROLE, [
        { ID: '80000000-0000-4000-8000-000000000001', Name: 'Contracts Admin' },
        { ID: '80000000-0000-4000-8000-000000000002', Name: 'Legal Reviewer' },
    ]);

    tables.set(E_TEMPLATE_TYPE, [{ ID: IDS.templateType, Name: 'Master Services Agreement', Status: 'Active' }]);

    tables.set(E_CONTRACT_TYPE, [
        {
            ID: IDS.types.orderForm,
            Name: 'Order Form',
            Code: 'ORDER_FORM',
            Status: 'Active',
            TemplateRequired: true,
            RequiresExecutedDocument: true,
            MustBeRoot: false,
            MustBeChild: false,
            DefaultAutoRenew: true,
            DefaultRenewalNoticeDays: 60,
            DefaultCancellationWindowDays: 30,
            DefaultAnnualIncreasePercent: 4,
            ContractTemplateTypeID: IDS.templateType,
        },
        {
            ID: IDS.types.paymentLink,
            Name: 'Payment Link',
            Code: 'PAYMENT_LINK',
            Status: 'Active',
            TemplateRequired: false,
            RequiresExecutedDocument: false,
            MustBeRoot: false,
            MustBeChild: false,
            DefaultAutoRenew: false,
            DefaultRenewalNoticeDays: 30,
            DefaultCancellationWindowDays: 15,
            DefaultAnnualIncreasePercent: 0,
            ContractTemplateTypeID: null,
        },
        {
            ID: IDS.types.changeOrder,
            Name: 'Change Order',
            Code: 'CHANGE_ORDER',
            Status: 'Active',
            TemplateRequired: false,
            RequiresExecutedDocument: true,
            MustBeRoot: false,
            MustBeChild: true,
            DefaultAutoRenew: null,
            DefaultRenewalNoticeDays: null,
            DefaultCancellationWindowDays: null,
            DefaultAnnualIncreasePercent: null,
            ContractTemplateTypeID: null,
        },
        {
            ID: IDS.types.sow,
            Name: 'Statement of Work',
            Code: 'SOW',
            Status: 'Active',
            TemplateRequired: false,
            RequiresExecutedDocument: true,
            MustBeRoot: true,
            MustBeChild: false,
            DefaultAutoRenew: false,
            DefaultRenewalNoticeDays: 45,
            DefaultCancellationWindowDays: 30,
            DefaultAnnualIncreasePercent: 3,
            ContractTemplateTypeID: null,
        },
    ]);

    tables.set(E_TEMPLATE, [
        {
            ID: IDS.templates.itMsa,
            Name: WORLD_TEMPLATE_NAME,
            ContractTemplateTypeID: IDS.templateType,
            VersionLabel: WORLD_TEMPLATE_VERSION,
            Status: TEMPLATE_PUBLISHED,
            IsUsable: true,
            IntroducedDate: utcDay(-90),
            __mj_CreatedAt: utcDay(-90),
        },
        {
            ID: IDS.templates.baa,
            Name: 'Healthcare BAA & Services Agreement (CTR-DOCS-WORLD)',
            ContractTemplateTypeID: IDS.templateType,
            VersionLabel: MJ_DOCS_BAA_TEMPLATE_VERSION,
            Status: TEMPLATE_PUBLISHED,
            IsUsable: true,
            IntroducedDate: utcDay(-60),
            __mj_CreatedAt: utcDay(-60),
        },
    ]);

    tables.set(E_PROVISION, [
        { ID: IDS.provisions.p1, ContractTemplateID: IDS.templates.itMsa, ProvisionNumber: '1', Title: 'Recitals', ProvisionSortKey: '0001' },
        { ID: IDS.provisions.p2, ContractTemplateID: IDS.templates.itMsa, ProvisionNumber: '1.9', Title: 'Fees', ProvisionSortKey: '0001.0009' },
        { ID: IDS.provisions.p3, ContractTemplateID: IDS.templates.itMsa, ProvisionNumber: '1.10', Title: 'Taxes', ProvisionSortKey: '0001.0010' },
        { ID: IDS.provisions.p4, ContractTemplateID: IDS.templates.itMsa, ProvisionNumber: '2', Title: 'Limitation of Liability', ProvisionSortKey: '0002' },
        { ID: IDS.provisions.baa1, ContractTemplateID: IDS.templates.baa, ProvisionNumber: '3.1', Title: 'PHI Safeguards', ProvisionSortKey: '0003.0001' },
        { ID: IDS.provisions.baa2, ContractTemplateID: IDS.templates.baa, ProvisionNumber: '4.2', Title: 'Breach Notification Window', ProvisionSortKey: '0004.0002' },
    ]);

    tables.set(E_ARTIFACT_TYPE, [{ ID: IDS.artifactType, Name: 'Markdown' }]);

    tables.set(E_ARTIFACT, [
        { ID: IDS.artifacts.a1, Name: MJ_DOCS_ARTIFACT_NAMES.assembledMsaDraft, TypeID: IDS.artifactType },
        { ID: IDS.artifacts.a2, Name: MJ_DOCS_ARTIFACT_NAMES.aiReviewMemo, TypeID: IDS.artifactType },
        { ID: IDS.artifacts.a3, Name: MJ_DOCS_ARTIFACT_NAMES.executiveSummary, TypeID: IDS.artifactType },
        { ID: IDS.artifacts.a4, Name: MJ_DOCS_ARTIFACT_NAMES.assembledSowDraft, TypeID: IDS.artifactType },
        { ID: IDS.artifacts.a5, Name: MJ_DOCS_ARTIFACT_NAMES.changeOrderMemo, TypeID: IDS.artifactType },
    ]);

    tables.set(E_ARTIFACT_VERSION, [
        { ID: '62000000-0000-4000-8000-000000000001', ArtifactID: IDS.artifacts.a1, VersionNumber: 1, Name: 'v1' },
        { ID: '62000000-0000-4000-8000-000000000002', ArtifactID: IDS.artifacts.a1, VersionNumber: 2, Name: 'v2' },
        { ID: '62000000-0000-4000-8000-000000000003', ArtifactID: IDS.artifacts.a2, VersionNumber: 1, Name: 'v1' },
        { ID: '62000000-0000-4000-8000-000000000004', ArtifactID: IDS.artifacts.a2, VersionNumber: 2, Name: 'v2' },
        { ID: '62000000-0000-4000-8000-000000000005', ArtifactID: IDS.artifacts.a3, VersionNumber: 1, Name: 'v1' },
        { ID: '62000000-0000-4000-8000-000000000006', ArtifactID: IDS.artifacts.a4, VersionNumber: 1, Name: 'v1' },
        { ID: '62000000-0000-4000-8000-000000000007', ArtifactID: IDS.artifacts.a5, VersionNumber: 1, Name: 'v1' },
    ]);

    tables.set(E_MODIFICATION, [
        { ID: '53000000-0000-4000-8000-000000000001', ContractID: IDS.contracts.activeMsa, ContractTemplateProvisionID: IDS.provisions.p2, ModificationText: 'Net 45 invoicing terms.' },
        { ID: '53000000-0000-4000-8000-000000000002', ContractID: IDS.contracts.activeMsa, ContractTemplateProvisionID: IDS.provisions.p4, ModificationText: 'Liability capped at 24 months fees.' },
    ]);

    tables.set(E_CONTRACT, [
        {
            ID: IDS.contracts.activeMsa,
            ContractNumber: 'CTR-900001',
            Description: 'Northwind active MSA',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: IDS.people.elena,
            PrimaryContactPerson: 'Elena Vance',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-30),
            EffectiveDate: utcDay(-30),
            EndDate: utcDay(120),
            TerminatedDate: null,
            DaysToEnd: 120,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(60),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: true,
            AnnualIncreasePercent: 4,
            HasModifications: true,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.activeMsa,
        },
        {
            ID: IDS.contracts.noticePassed,
            ContractNumber: 'CTR-900002',
            Description: 'Cascadia notice passed MSA',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.cascadia,
            CustomerOrganization: 'Cascadia Health Society',
            PrimaryContactPersonID: IDS.people.marcus,
            PrimaryContactPerson: 'Marcus Chen',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-200),
            EffectiveDate: utcDay(-200),
            EndDate: utcDay(20),
            TerminatedDate: null,
            DaysToEnd: 20,
            RenewalNoticeDays: 90,
            RenewalNoticeDeadline: utcDay(-70),
            CancellationWindowDays: 45,
            IsInCancellationWindow: true,
            AutoRenew: true,
            AnnualIncreasePercent: 3,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.noticePassed,
        },
        {
            ID: IDS.contracts.executedFuture,
            ContractNumber: 'CTR-900003',
            Description: 'Meridian executed future agreement',
            State: 'Executed',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.meridian,
            CustomerOrganization: 'Meridian Credit Union',
            PrimaryContactPersonID: IDS.people.priya,
            PrimaryContactPerson: 'Priya Nair',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-5),
            EffectiveDate: utcDay(30),
            EndDate: utcDay(395),
            TerminatedDate: null,
            DaysToEnd: 395,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(335),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: true,
            AnnualIncreasePercent: 3,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.executedFuture,
        },
        {
            ID: IDS.contracts.awaitingDoc,
            ContractNumber: 'CTR-900004',
            Description: 'Harbor awaiting executed document',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.harbor,
            CustomerOrganization: 'Harbor Point Institute',
            PrimaryContactPersonID: IDS.people.david,
            PrimaryContactPerson: 'David Okafor',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-14),
            EffectiveDate: utcDay(-10),
            EndDate: utcDay(180),
            TerminatedDate: null,
            DaysToEnd: 180,
            RenewalNoticeDays: 30,
            RenewalNoticeDeadline: utcDay(150),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: null,
            HasModifications: false,
            IsAwaitingDocument: true,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.awaitingDoc,
        },
        {
            ID: IDS.contracts.paymentLink,
            ContractNumber: 'CTR-900005',
            Description: 'Northwind Payment Link',
            State: 'Active',
            ContractTypeID: IDS.types.paymentLink,
            ContractType: 'Payment Link',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: null,
            PrimaryContactPerson: null,
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: null,
            ContractTemplate: null,
            ExecutedDate: null,
            EffectiveDate: utcDay(-40),
            EndDate: utcDay(325),
            TerminatedDate: null,
            DaysToEnd: 325,
            RenewalNoticeDays: null,
            RenewalNoticeDeadline: null,
            CancellationWindowDays: null,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: 0,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.paymentLink,
        },
        {
            ID: IDS.contracts.expired,
            ContractNumber: 'CTR-900006',
            Description: 'Cascadia expired agreement',
            State: 'Expired',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.cascadia,
            CustomerOrganization: 'Cascadia Health Society',
            PrimaryContactPersonID: IDS.people.marcus,
            PrimaryContactPerson: 'Marcus Chen',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-400),
            EffectiveDate: utcDay(-400),
            EndDate: utcDay(-14),
            TerminatedDate: null,
            DaysToEnd: -14,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(-74),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: 0,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.expired,
        },
        {
            ID: IDS.contracts.draft,
            ContractNumber: 'CTR-900007',
            Description: 'Meridian draft agreement',
            State: 'Draft',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.meridian,
            CustomerOrganization: 'Meridian Credit Union',
            PrimaryContactPersonID: null,
            PrimaryContactPerson: null,
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: null,
            EffectiveDate: null,
            EndDate: null,
            TerminatedDate: null,
            DaysToEnd: null,
            RenewalNoticeDays: null,
            RenewalNoticeDeadline: null,
            CancellationWindowDays: null,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: null,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.draft,
        },
        {
            ID: IDS.contracts.changeOrder,
            ContractNumber: 'CTR-900008',
            Description: 'Northwind Change Order',
            State: 'Active',
            ContractTypeID: IDS.types.changeOrder,
            ContractType: 'Change Order',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: IDS.people.elena,
            PrimaryContactPerson: 'Elena Vance',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: null,
            ContractTemplate: null,
            ExecutedDate: utcDay(-10),
            EffectiveDate: utcDay(-10),
            EndDate: utcDay(120),
            TerminatedDate: null,
            DaysToEnd: 120,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(60),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: null,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: IDS.contracts.activeMsa,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.changeOrder,
        },
        {
            ID: IDS.contracts.terminated,
            ContractNumber: 'CTR-900009',
            Description: 'Harbor terminated agreement',
            State: 'Terminated',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.harbor,
            CustomerOrganization: 'Harbor Point Institute',
            PrimaryContactPersonID: IDS.people.david,
            PrimaryContactPerson: 'David Okafor',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-180),
            EffectiveDate: utcDay(-180),
            EndDate: utcDay(180),
            TerminatedDate: utcDay(-5),
            DaysToEnd: 180,
            RenewalNoticeDays: 30,
            RenewalNoticeDeadline: utcDay(150),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: null,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.terminated,
        },
        {
            ID: IDS.contracts.cancelWindow,
            ContractNumber: 'CTR-900010',
            Description: 'Cascadia cancellation window agreement',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.cascadia,
            CustomerOrganization: 'Cascadia Health Society',
            PrimaryContactPersonID: IDS.people.marcus,
            PrimaryContactPerson: 'Marcus Chen',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-340),
            EffectiveDate: utcDay(-340),
            EndDate: utcDay(15),
            TerminatedDate: null,
            DaysToEnd: 15,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(-45),
            CancellationWindowDays: 30,
            IsInCancellationWindow: true,
            AutoRenew: true,
            AnnualIncreasePercent: 3,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.cancelWindow,
        },
        {
            ID: IDS.contracts.supersededPred,
            ContractNumber: 'CTR-900011',
            Description: 'Northwind superseded predecessor',
            State: 'Superseded',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: IDS.people.elena,
            PrimaryContactPerson: 'Elena Vance',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-300),
            EffectiveDate: utcDay(-300),
            EndDate: utcDay(65),
            TerminatedDate: null,
            DaysToEnd: 65,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(5),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: false,
            AnnualIncreasePercent: null,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: IDS.contracts.supersededSucc,
            Notes: WORLD_NOTE.supersededPred,
        },
        {
            ID: IDS.contracts.supersededSucc,
            ContractNumber: 'CTR-900012',
            Description: 'Northwind successor agreement',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: IDS.people.elena,
            PrimaryContactPerson: 'Elena Vance',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            ExecutedDate: utcDay(-2),
            EffectiveDate: utcDay(-2),
            EndDate: utcDay(363),
            TerminatedDate: null,
            DaysToEnd: 363,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(303),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: true,
            AnnualIncreasePercent: 3,
            HasModifications: false,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: WORLD_NOTE.supersededSucc,
        },
        {
            ID: IDS.contracts.docsNorthwindMsa,
            ContractNumber: 'CTR-900101',
            Description: 'Northwind MJ Docs linked MSA',
            State: 'Active',
            ContractTypeID: IDS.types.orderForm,
            ContractType: 'Order Form',
            CustomerOrganizationID: IDS.orgs.northwind,
            CustomerOrganization: 'Northwind Association',
            PrimaryContactPersonID: IDS.people.elena,
            PrimaryContactPerson: 'Elena Vance',
            CompanyID: IDS.company,
            Company: FIXTURE_COMPANY_NAME,
            ContractTemplateID: IDS.templates.itMsa,
            ContractTemplate: WORLD_TEMPLATE_NAME,
            DocumentArtifactID: IDS.artifacts.a1,
            ExecutedDate: utcDay(-25),
            EffectiveDate: utcDay(-25),
            EndDate: utcDay(340),
            TerminatedDate: null,
            DaysToEnd: 340,
            RenewalNoticeDays: 60,
            RenewalNoticeDeadline: utcDay(280),
            CancellationWindowDays: 30,
            IsInCancellationWindow: false,
            AutoRenew: true,
            AnnualIncreasePercent: 4,
            HasModifications: true,
            IsAwaitingDocument: false,
            ParentContractID: null,
            SupersededByContractID: null,
            Notes: MJ_DOCS_WORLD_NOTES.northwindDraftMsa,
        },
    ]);

    return tables;
}

function matchesClause(row: SeedRow, clause: string): boolean {
    const trimmed = clause.trim();
    if (!trimmed) return true;

    const likeMatch = trimmed.match(/^([A-Za-z0-9_]+)\s+LIKE\s+'([^']+)'$/i);
    if (likeMatch) {
        const [, field, pattern] = likeMatch;
        const val = String(row[field] ?? '');
        if (pattern.endsWith('%')) {
            return val.startsWith(pattern.slice(0, -1));
        }
        return val === pattern;
    }

    const eqStrMatch = trimmed.match(/^([A-Za-z0-9_]+)\s*=\s*'([^']+)'$/i);
    if (eqStrMatch) {
        const [, field, target] = eqStrMatch;
        return String(row[field] ?? '').toLowerCase() === target.toLowerCase();
    }

    const eqNumMatch = trimmed.match(/^([A-Za-z0-9_]+)\s*=\s*(-?\d+(?:\.\d+)?)$/i);
    if (eqNumMatch) {
        const [, field, numStr] = eqNumMatch;
        return Number(row[field]) === Number(numStr);
    }

    const inMatch = trimmed.match(/^([A-Za-z0-9_]+)\s+IN\s*\(([^)]+)\)$/i);
    if (inMatch) {
        const [, field, rawList] = inMatch;
        const values = rawList.split(',').map((s) => s.trim().replace(/^'|'$/g, '').toLowerCase());
        return values.includes(String(row[field] ?? '').toLowerCase());
    }

    return true;
}

function matchesFilter(row: SeedRow, filter?: string): boolean {
    if (!filter || !filter.trim()) return true;
    return filter
        .split(/\s+AND\s+/i)
        .every((clause) => matchesClause(row, clause));
}

function createEntityInstance(
    entityName: string,
    row: SeedRow,
    tables?: Map<string, SeedRow[]>,
): BaseEntity {
    const proto =
        entityName === E_CONTRACT_TYPE
            ? ContractTypeEntity.prototype
            : entityName === E_TEMPLATE
              ? ContractTemplateEntity.prototype
              : BaseEntity.prototype;
    const entity = Object.create(proto) as BaseEntity & SeedRow;
    for (const [k, v] of Object.entries(row)) {
        Object.defineProperty(entity, k, { value: v, writable: true, configurable: true, enumerable: true });
    }
    if (tables) {
        Object.defineProperties(entity, {
            NewRecord: {
                value: () => {
                    entity.ID = '';
                    return true;
                },
                configurable: true,
            },
            Load: {
                value: async (id: string) => {
                    const found = (tables.get(entityName) ?? []).find(
                        (r) => String(r.ID).toLowerCase() === String(id).toLowerCase(),
                    );
                    if (!found) return false;
                    for (const [k, v] of Object.entries(found)) {
                        Object.defineProperty(entity, k, { value: v, writable: true, configurable: true, enumerable: true });
                    }
                    return true;
                },
                configurable: true,
            },
            Save: {
                value: async () => {
                    const list = tables.get(entityName) ?? [];
                    if (!entity.ID) {
                        entity.ID = `98000000-0000-4000-8000-${String(list.length + 1).padStart(12, '0')}`;
                    }
                    const snapshot: SeedRow = { ID: String(entity.ID) };
                    for (const key of Object.keys(entity)) {
                        const val = entity[key];
                        if (typeof val !== 'function' && typeof val !== 'object') {
                            snapshot[key] = val;
                        } else if (val instanceof Date || val === null) {
                            snapshot[key] = val;
                        }
                    }
                    if (entityName === E_CONTRACT) {
                        if (!snapshot.ContractNumber) {
                            snapshot.ContractNumber = `CTR-900${String(list.length + 1).padStart(3, '0')}`;
                            entity.ContractNumber = snapshot.ContractNumber;
                        }
                        if (!snapshot.State) {
                            snapshot.State = snapshot.TerminatedDate
                                ? 'Terminated'
                                : snapshot.SupersededByContractID
                                  ? 'Superseded'
                                  : snapshot.EffectiveDate instanceof Date && snapshot.EffectiveDate.getTime() > Date.now()
                                    ? 'Executed'
                                    : snapshot.EndDate instanceof Date && snapshot.EndDate.getTime() < Date.now()
                                      ? 'Expired'
                                      : snapshot.EffectiveDate
                                        ? 'Active'
                                        : 'Draft';
                        }
                        const ct = (tables.get(E_CONTRACT_TYPE) ?? []).find((t) => t.ID === snapshot.ContractTypeID);
                        const org = (tables.get(E_ORGANIZATION) ?? []).find((o) => o.ID === snapshot.CustomerOrganizationID);
                        const person = (tables.get(E_PERSON) ?? []).find((p) => p.ID === snapshot.PrimaryContactPersonID);
                        const comp = (tables.get(E_COMPANY) ?? []).find((c) => c.ID === snapshot.CompanyID);
                        const tmpl = (tables.get(E_TEMPLATE) ?? []).find((t) => t.ID === snapshot.ContractTemplateID);
                        if (ct?.Name) snapshot.ContractType = String(ct.Name);
                        if (org?.Name) snapshot.CustomerOrganization = String(org.Name);
                        if (person) snapshot.PrimaryContactPerson = `${person.FirstName ?? ''} ${person.LastName ?? ''}`.trim();
                        if (comp?.Name) snapshot.Company = String(comp.Name);
                        if (tmpl?.Name) snapshot.ContractTemplate = String(tmpl.Name);
                    }
                    const idx = list.findIndex((r) => String(r.ID).toLowerCase() === snapshot.ID.toLowerCase());
                    if (idx >= 0) {
                        list[idx] = { ...list[idx], ...snapshot };
                    } else {
                        list.push(snapshot);
                    }
                    tables.set(entityName, list);
                    return true;
                },
                configurable: true,
            },
            LoadRelatedRecords: {
                value: async () => true,
                configurable: true,
            },
            LatestResult: {
                value: { Success: true, CompleteMessage: '', Message: '' },
                configurable: true,
            },
            Modifications: {
                value: {
                    IsLoaded: true,
                    Create: async () => createEntityInstance(E_MODIFICATION, { ID: '' }, tables),
                },
                configurable: true,
            },
        });
    }
    return entity;
}

function buildSeededProvider(tables: Map<string, SeedRow[]>): {
    provider: IMetadataProvider;
    user: UserInfo;
} {
    const entityNames = [
        E_COMPANY,
        E_ORGANIZATION,
        E_PERSON,
        E_ROLE,
        E_CONTRACT_TYPE,
        E_TEMPLATE_TYPE,
        E_TEMPLATE,
        E_PROVISION,
        E_MODIFICATION,
        E_CONTRACT,
        E_ARTIFACT_TYPE,
        E_ARTIFACT,
        E_ARTIFACT_VERSION,
    ];

    const entities: EntityInfo[] = entityNames.map((name, idx) => {
        const info = new EntityInfo({
            ID: `90000000-0000-4000-8000-0000000000${String(idx + 1).padStart(2, '0')}`,
            Name: name,
            SchemaName: name.startsWith('MJ_BizApps_Contracts') ? '__mj_BizAppsContracts' : '__mj',
            BaseTable: name,
            BaseView: `vw_${name}`,
        });
        Object.defineProperty(info, 'GetUserPermisions', {
            value: () =>
                new EntityPermissionInfo({
                    EntityID: info.ID,
                    CanCreate: true,
                    CanRead: true,
                    CanUpdate: true,
                    CanDelete: true,
                }),
            configurable: true,
        });
        return info;
    });

    const user = new UserInfo(undefined, {
        ID: '99000000-0000-4000-8000-000000000001',
        Name: 'Seeded Overview Integration User',
        Email: 'overview-integration@morecheese.org',
        Type: 'Owner',
    });

    const runView = async (params: RunViewParams): Promise<RunViewResult> => {
        const rows = (tables.get(params.EntityName) ?? []).filter((r) => matchesFilter(r, params.ExtraFilter));
        let ordered = [...rows];
        if (params.OrderBy && /CASE\s+WHEN\s+State\s+IN\s*\('Active','Executed'\)/i.test(params.OrderBy)) {
            ordered.sort((a, b) => {
                const aRank = a.State === 'Active' || a.State === 'Executed' ? 0 : 1;
                const bRank = b.State === 'Active' || b.State === 'Executed' ? 0 : 1;
                if (aRank !== bRank) return aRank - bRank;
                const aEff = a.EffectiveDate instanceof Date ? a.EffectiveDate.getTime() : 0;
                const bEff = b.EffectiveDate instanceof Date ? b.EffectiveDate.getTime() : 0;
                return bEff - aEff;
            });
        }

        const results =
            params.ResultType === 'entity_object'
                ? ordered.map((r) => createEntityInstance(params.EntityName, r))
                : ordered;

        return {
            Success: true,
            Results: results,
            RowCount: results.length,
            TotalRowCount: results.length,
            ExecutionTime: 1,
            ErrorMessage: '',
            UserView: Object.create(BaseEntity.prototype),
        };
    };

    const provider = Object.create(Metadata.Provider ?? Object.prototype) as IMetadataProvider;
    Object.defineProperties(provider, {
        CurrentUser: { value: user, configurable: true },
        Entities: { value: entities, configurable: true },
        EntityByName: {
            value: (name: string) => entities.find((e) => e.Name === name),
            configurable: true,
        },
        GetEntityObject: {
            value: async <T extends BaseEntity>(entityName: string) =>
                createEntityInstance(entityName, { ID: '' }, tables) as T,
            configurable: true,
        },
        RunView: { value: runView, configurable: true },
        RunViews: {
            value: async (paramsArray: RunViewParams[]) => Promise.all(paramsArray.map((p) => runView(p))),
            configurable: true,
        },
    });

    return { provider, user };
}

function seedWorldCaches(): void {
    SetWorld({
        TemplateID: IDS.templates.itMsa,
        Contracts: {
            activeMsa: { ID: IDS.contracts.activeMsa, ContractNumber: 'CTR-900001' },
            noticePassed: { ID: IDS.contracts.noticePassed, ContractNumber: 'CTR-900002' },
            executedFuture: { ID: IDS.contracts.executedFuture, ContractNumber: 'CTR-900003' },
            awaitingDoc: { ID: IDS.contracts.awaitingDoc, ContractNumber: 'CTR-900004' },
            paymentLink: { ID: IDS.contracts.paymentLink, ContractNumber: 'CTR-900005' },
            expired: { ID: IDS.contracts.expired, ContractNumber: 'CTR-900006' },
            draft: { ID: IDS.contracts.draft, ContractNumber: 'CTR-900007' },
            changeOrder: { ID: IDS.contracts.changeOrder, ContractNumber: 'CTR-900008' },
            terminated: { ID: IDS.contracts.terminated, ContractNumber: 'CTR-900009' },
            cancelWindow: { ID: IDS.contracts.cancelWindow, ContractNumber: 'CTR-900010' },
            supersededPred: { ID: IDS.contracts.supersededPred, ContractNumber: 'CTR-900011' },
            supersededSucc: { ID: IDS.contracts.supersededSucc, ContractNumber: 'CTR-900012' },
        },
    });
}

describe('contracts-overview-render multi-domain seeded integration suite', () => {
    beforeEach(() => {
        ContractsEngineBase.Instance.InvalidateCache();
        ResetContractsMjDocsWorldCache();
        seedWorldCaches();
    });

    it('executes OV1–OV4 across a >= 25-record multi-domain seeded portfolio and passes every overview render check', async () => {
        const tables = buildSeededTables();
        const { provider, user } = buildSeededProvider(tables);
        const ctx: IntegrationCheckContext = {
            User: user,
            Provider: provider,
            Schema: '__mj',
        };

        const checks = IntegrationCheckRegistry.Instance.GetBundle('contracts-overview-render');
        expect(checks.map((c) => c.Id)).toEqual([
            'contracts-overview-render.OV1',
            'contracts-overview-render.OV2',
            'contracts-overview-render.OV3',
            'contracts-overview-render.OV4',
        ]);

        // Execute all four checks (OV1–OV4) directly from IntegrationCheckRegistry
        for (const check of checks) {
            await check.Fn(ctx);
        }

        expect(ContractsEngineBase.Instance.IsLoaded).toBe(true);
        expect(ContractsEngineBase.Instance.ContractTypes).toHaveLength(4);
        expect(ContractsEngineBase.Instance.ContractTemplates).toHaveLength(2);
    });

    it('rejects UUID-leaking display labels in OV2 and mis-ordered agreements in OV4 (adversarial checks)', async () => {
        const tables = buildSeededTables();
        const { provider, user } = buildSeededProvider(tables);
        const ctx: IntegrationCheckContext = {
            User: user,
            Provider: provider,
            Schema: '__mj',
        };

        // Mutate a contract row to leak a raw UUID in CustomerOrganization
        const contracts = tables.get(E_CONTRACT)!;
        contracts[0].CustomerOrganization = '20000000-0000-4000-8000-000000000001';

        const checks = IntegrationCheckRegistry.Instance.GetBundle('contracts-overview-render');
        const ov2 = checks.find((c) => c.Id === 'contracts-overview-render.OV2')!;
        await expect(ov2.Fn(ctx)).rejects.toThrow(/raw UUID/i);

        // Restore valid display name and break Cascadia ordering (put Expired before Active)
        contracts[0].CustomerOrganization = 'Northwind Association';
        const badCascadiaProvider = Object.create(provider) as IMetadataProvider;
        Object.defineProperty(badCascadiaProvider, 'RunViews', {
            value: async (paramsArray: RunViewParams[]) =>
                Promise.all(
                    paramsArray.map(async (p) => {
                        const res = await provider.RunView(p, user);
                        if (p.ExtraFilter?.includes(IDS.orgs.cascadia)) {
                            const reversed = [...(res.Results as SeedRow[])].reverse();
                            return { ...res, Results: reversed };
                        }
                        return res;
                    }),
                ),
            configurable: true,
        });

        const ov4 = checks.find((c) => c.Id === 'contracts-overview-render.OV4')!;
        await expect(ov4.Fn({ ...ctx, Provider: badCascadiaProvider })).rejects.toThrow(/after non-active row/i);
    });

    it('wires contracts-overview-render into test-harnesses/integration.mjs ALL_BUNDLES', () => {
        const harnessPath = fileURLToPath(new URL('../../../../test-harnesses/integration.mjs', import.meta.url));
        const src = readFileSync(harnessPath, 'utf8');
        expect(src).toContain("'contracts-overview-render'");
    });
});
