#!/usr/bin/env node
/**
 * Standalone Angular 21 Browser Test Harness Server for `@mj-biz-apps/contracts-ng`.
 *
 * Compiles and serves a live browser bundle of the actual `ContractsSectionResource`,
 * `ContractsTemplatesSectionResource`, `ContractsConfigurationSectionResource`,
 * `MJCSectionShellComponent`, `MJCContractsDashboardPageComponent`, and grid/worklist
 * pages using `@memberjunction/ui-primitives-core/angular` and semantic `--mj-*` tokens.
 *
 * Exports `StartHarnessServer()` returning `{ url, close }` for deterministic headless
 * Playwright + `@axe-core/playwright` browser smoke verification.
 */
import http from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../..');

function resolveSearchRoots() {
    return [
        REPO_ROOT,
        resolve(REPO_ROOT, '..'),
        resolve(REPO_ROOT, '../..'),
        resolve(REPO_ROOT, '../../..'),
    ];
}

function resolvePackageDir(pkgName) {
    const req = createRequire(import.meta.url);
    try {
        const entry = req.resolve(`${pkgName}/package.json`);
        return dirname(entry);
    } catch {
        // Fallback across joined workspace / worktree parent roots
    }
    const parts = pkgName.split('/');
    for (const root of resolveSearchRoots()) {
        const candidate = join(root, 'node_modules', ...parts);
        if (existsSync(join(candidate, 'package.json'))) {
            return candidate;
        }
        const pnpmPrefix = `${pkgName.replace('/', '+')}@`;
        const pnpmDir = join(root, 'node_modules', '.pnpm');
        if (existsSync(pnpmDir)) {
            for (const entry of readdirSync(pnpmDir)) {
                if (entry.startsWith(pnpmPrefix)) {
                    const storeCandidate = join(pnpmDir, entry, 'node_modules', ...parts);
                    if (existsSync(join(storeCandidate, 'package.json'))) {
                        return storeCandidate;
                    }
                }
            }
        }
    }
    // Fallback directly to MJ workspace packages for ui-primitives-core if not hoisted
    if (pkgName === '@memberjunction/ui-primitives-core') {
        for (const root of resolveSearchRoots()) {
            const direct = join(root, 'MJ', 'packages', 'UI', 'primitives-core');
            if (existsSync(join(direct, 'package.json'))) {
                return direct;
            }
        }
    }
    throw new Error(`[serve-harness] Unable to locate package '${pkgName}'.`);
}

function loadEsbuild() {
    const esbuildDir = resolvePackageDir('esbuild');
    const req = createRequire(join(esbuildDir, 'package.json'));
    return req(esbuildDir);
}

function resolveFontAwesomeDir() {
    const req = createRequire(import.meta.url);
    try {
        return dirname(req.resolve('@fortawesome/fontawesome-free/package.json'));
    } catch {
        // Check pnpm virtual store or MJExplorer node_modules
    }
    for (const root of resolveSearchRoots()) {
        const direct = join(root, 'node_modules', '@fortawesome', 'fontawesome-free');
        if (existsSync(join(direct, 'package.json'))) return direct;
        const mjExplorerFa = join(root, 'MJ', 'packages', 'MJExplorer', 'node_modules', '@fortawesome', 'fontawesome-free');
        if (existsSync(join(mjExplorerFa, 'package.json'))) return mjExplorerFa;
        const pnpmStore = join(root, 'node_modules', '.pnpm');
        if (existsSync(pnpmStore)) {
            const entries = ['6.7.2', '6.7.1', '6.6.0', '6.5.2'];
            for (const ver of entries) {
                const candidate = join(pnpmStore, `@fortawesome+fontawesome-free@${ver}`, 'node_modules', '@fortawesome', 'fontawesome-free');
                if (existsSync(join(candidate, 'package.json'))) return candidate;
            }
        }
    }
    return null;
}

function buildHarnessEntrySource() {
    const angularPublicApi = join(REPO_ROOT, 'packages', 'Angular', 'dist', 'public-api.js');
    const entitiesEntry = join(REPO_ROOT, 'packages', 'Entities', 'dist', 'index.js');

    return `
import 'zone.js';
import '@angular/compiler';
import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    ViewEncapsulation,
    inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { of, Subject } from 'rxjs';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
    EntityInfo,
    Metadata,
    SetProductionStatus,
    UserInfo,
} from '@memberjunction/core';
import { UserInfoEngine } from '@memberjunction/core-entities';
import { NavigationService, SharedService } from '@memberjunction/ng-shared';
import { ExportService } from '@memberjunction/ng-export-service';
import {
    ContractsSectionResource,
    ContractsTemplatesSectionResource,
    ContractsConfigurationSectionResource,
    MJC_ENTITIES,
    MJC_FOREIGN_ENTITIES,
} from ${JSON.stringify(angularPublicApi)};

SetProductionStatus(false);

const COMPANIES = [
    { ID: 'c-icf', Name: 'More Cheese Federation' },
    { ID: 'c-sidecar', Name: 'Sidecar Systems' },
    { ID: 'c-rasa', Name: 'Rasa Financial Tech' },
];

const CONTRACTS = [
    {
        ID: '11111111-1111-4111-8111-111111111101',
        ContractNumber: 'ICF-MSA-2026-001',
        Description: 'International Cheese Federation Annual Exhibitor Master Agreement',
        CustomerOrganization: 'Cascadia Health Society',
        CompanyID: 'c-icf',
        Company: 'More Cheese Federation',
        ContractTypeID: 'ct-order-form',
        ContractType: 'Order Form',
        State: 'Active',
        EffectiveDate: '2026-01-15',
        EndDate: '2027-01-15',
        AutoRenew: true,
        NoticePeriodDays: 60,
        RenewalNoticeDeadline: '2026-11-16',
        DaysToEnd: 47,
        DaysUntilNoticeDeadline: -13,
        HasModifications: true,
        IsAwaitingDocument: true,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 5,
        PredictedRenewalRiskBand: 'High',
        __mj_CreatedAt: '2026-01-15T10:00:00Z',
    },
    {
        ID: '11111111-1111-4111-8111-111111111102',
        ContractNumber: 'SAAS-2026-042',
        Description: 'Enterprise Analytics Subscription Order Form',
        CustomerOrganization: 'Northwind Cloud Platform',
        CompanyID: 'c-sidecar',
        Company: 'Sidecar Systems',
        ContractTypeID: 'ct-msa',
        ContractType: 'Master Agreement',
        State: 'Active',
        EffectiveDate: '2026-02-28',
        EndDate: '2027-02-28',
        AutoRenew: true,
        NoticePeriodDays: 60,
        RenewalNoticeDeadline: '2026-12-30',
        DaysToEnd: 91,
        DaysUntilNoticeDeadline: 31,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: true,
        AnnualIncreasePercent: 3.5,
        PredictedRenewalRiskBand: 'Medium',
        __mj_CreatedAt: '2026-02-28T10:00:00Z',
    },
    {
        ID: '11111111-1111-4111-8111-111111111103',
        ContractNumber: 'FIN-2026-088',
        Description: 'Core Ledger Compliance & Audit Statement of Work',
        CustomerOrganization: 'Meridian Credit Union',
        CompanyID: 'c-rasa',
        Company: 'Rasa Financial Tech',
        ContractTypeID: 'ct-sow',
        ContractType: 'Statement of Work',
        State: 'Active',
        EffectiveDate: '2026-03-15',
        EndDate: '2027-03-15',
        AutoRenew: false,
        NoticePeriodDays: 30,
        RenewalNoticeDeadline: null,
        DaysToEnd: 106,
        DaysUntilNoticeDeadline: null,
        HasModifications: true,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: null,
        PredictedRenewalRiskBand: 'Low',
        __mj_CreatedAt: '2026-03-15T10:00:00Z',
    },
    {
        ID: '11111111-1111-4111-8111-111111111104',
        ContractNumber: 'PRO-2027-004',
        Description: '2027 Regional Dairy Sponsorship Agreement',
        CustomerOrganization: 'Alpine Dairy Partners',
        CompanyID: 'c-icf',
        Company: 'More Cheese Federation',
        ContractTypeID: 'ct-order-form',
        ContractType: 'Order Form',
        State: 'Executed',
        EffectiveDate: '2027-01-01',
        EndDate: '2028-01-01',
        AutoRenew: false,
        NoticePeriodDays: 45,
        RenewalNoticeDeadline: '2027-11-17',
        DaysToEnd: 397,
        DaysUntilNoticeDeadline: 352,
        HasModifications: false,
        IsAwaitingDocument: true,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 4,
        PredictedRenewalRiskBand: 'Low',
        __mj_CreatedAt: '2026-11-20T10:00:00Z',
    },
    {
        ID: '11111111-1111-4111-8111-111111111105',
        ContractNumber: 'ICF-DRF-2026-009',
        Description: 'Draft Lab Sensory Accreditation Renewal',
        CustomerOrganization: 'Gruyere Cooperative Lab',
        CompanyID: 'c-icf',
        Company: 'More Cheese Federation',
        ContractTypeID: 'ct-sow',
        ContractType: 'Statement of Work',
        State: 'Draft',
        EffectiveDate: null,
        EndDate: null,
        AutoRenew: false,
        NoticePeriodDays: 30,
        RenewalNoticeDeadline: null,
        DaysToEnd: null,
        DaysUntilNoticeDeadline: null,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: null,
        PredictedRenewalRiskBand: null,
        __mj_CreatedAt: '2026-11-28T10:00:00Z',
    },
];

const TEMPLATES = [
    {
        ID: 'tpl-1',
        Name: 'ICF Master Exhibitor & Sponsorship Agreement',
        VersionNumber: '2026.1',
        ContractTemplateType: 'Master Agreement',
        Status: 'Published',
        IsUsable: true,
        __mj_CreatedAt: '2026-01-01T00:00:00Z',
    },
    {
        ID: 'tpl-2',
        Name: 'ICF Sensory Accreditation & Lab Services SOW',
        VersionNumber: '2026.1',
        ContractTemplateType: 'Statement of Work',
        Status: 'Published',
        IsUsable: true,
        __mj_CreatedAt: '2026-01-10T00:00:00Z',
    },
];

const PROVISIONS = [
    {
        ID: 'prov-1',
        Name: 'Limitation of Liability',
        ClauseNumber: '8.1',
        ContractTemplate: 'ICF Master Exhibitor & Sponsorship Agreement',
        IsModifiable: true,
        __mj_CreatedAt: '2026-01-01T00:00:00Z',
    },
    {
        ID: 'prov-2',
        Name: 'Renewal Notice Period',
        ClauseNumber: '11.2',
        ContractTemplate: 'ICF Master Exhibitor & Sponsorship Agreement',
        IsModifiable: true,
        __mj_CreatedAt: '2026-01-01T00:00:00Z',
    },
];

const MODIFICATIONS = [
    {
        ID: 'mod-1',
        Contract: 'ICF-MSA-2026-001',
        ContractTemplateProvisionID: 'prov-1',
        ContractTemplateProvision: 'Limitation of Liability',
        ModificationSummary: 'Mutual liability cap set to 12 months of fees.',
        __mj_CreatedAt: '2026-01-16T00:00:00Z',
    },
    {
        ID: 'mod-2',
        Contract: 'FIN-2026-088',
        ContractTemplateProvisionID: 'prov-2',
        ContractTemplateProvision: 'Renewal Notice Period',
        ModificationSummary: 'Notice window shortened from 60 to 30 days.',
        __mj_CreatedAt: '2026-03-16T00:00:00Z',
    },
];

const CONTRACT_TYPES = [
    { ID: 'ct-order-form', Name: 'Order Form', Code: 'ORDER_FORM', RequiresExecutedDocument: true },
    { ID: 'ct-msa', Name: 'Master Agreement', Code: 'MSA', RequiresExecutedDocument: true },
    { ID: 'ct-sow', Name: 'Statement of Work', Code: 'SOW', RequiresExecutedDocument: true },
    { ID: 'ct-paylink', Name: 'Payment Link', Code: 'PAYMENT_LINK', RequiresExecutedDocument: false },
];

const TEMPLATE_TYPES = [
    { ID: 'tt-msa', Name: 'Master Agreement', Description: 'Standard governing terms' },
    { ID: 'tt-sow', Name: 'Statement of Work', Description: 'Project scope and deliverables' },
];

const TASKS = [
    {
        ID: 'task-1',
        Title: 'Review draft agreement ICF-DRF-2026-009',
        Status: 'Pending',
        RecordID: '11111111-1111-4111-8111-111111111105',
        __mj_CreatedAt: '2026-11-28T12:00:00Z',
    },
];

function buildEntityInfo(id, name, displayPlural, fields) {
    return new EntityInfo({
        ID: id,
        Name: name,
        DisplayName: displayPlural,
        DisplayNamePlural: displayPlural,
        BaseView: 'vw' + name.replace(/[^a-zA-Z0-9]/g, ''),
        BaseTable: name.replace(/[^a-zA-Z0-9]/g, ''),
        SchemaName: name.startsWith('MJ:') ? '__mj' : '__mj_BizAppsContracts',
        IncludeInAPI: true,
        AllowCreateAPI: true,
        AllowUpdateAPI: true,
        AllowDeleteAPI: true,
        EntityFields: fields.map((f, idx) => ({
            ID: id + '-f-' + idx,
            EntityID: id,
            Name: f.Name,
            DisplayName: f.DisplayName || f.Name,
            Type: f.Type || 'nvarchar',
            TSType: f.TSType || 'string',
            IsPrimaryKey: Boolean(f.IsPrimaryKey),
            DefaultInView: f.DefaultInView !== false,
            Sequence: idx + 1,
            AllowUpdateAPI: true,
        })),
        EntityRelationships: [],
    });
}

const ENTITY_INFOS = [
    buildEntityInfo('ent-contracts', MJC_ENTITIES.Contract, 'Contracts', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'ContractNumber', DisplayName: 'Contract #' },
        { Name: 'Description', DisplayName: 'Description' },
        { Name: 'CustomerOrganization', DisplayName: 'Customer' },
        { Name: 'Company', DisplayName: 'Company' },
        { Name: 'ContractType', DisplayName: 'Type' },
        { Name: 'State', DisplayName: 'State' },
        { Name: 'EffectiveDate', DisplayName: 'Effective' },
        { Name: 'EndDate', DisplayName: 'Term ends' },
        { Name: 'AutoRenew', DisplayName: 'Auto-renew', Type: 'bit', TSType: 'boolean' },
        { Name: 'HasModifications', DisplayName: 'Modified', Type: 'bit', TSType: 'boolean' },
    ]),
    buildEntityInfo('ent-templates', MJC_ENTITIES.ContractTemplate, 'Contract Templates', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Name', DisplayName: 'Template' },
        { Name: 'VersionNumber', DisplayName: 'Version' },
        { Name: 'ContractTemplateType', DisplayName: 'Type' },
        { Name: 'Status', DisplayName: 'Status' },
    ]),
    buildEntityInfo('ent-provisions', MJC_ENTITIES.ContractTemplateProvision, 'Template Provisions', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'ClauseNumber', DisplayName: 'Clause #' },
        { Name: 'Name', DisplayName: 'Provision' },
        { Name: 'ContractTemplate', DisplayName: 'Template' },
    ]),
    buildEntityInfo('ent-mods', MJC_ENTITIES.ContractTemplateModification, 'Modifications', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Contract', DisplayName: 'Contract' },
        { Name: 'ContractTemplateProvision', DisplayName: 'Provision' },
        { Name: 'ModificationSummary', DisplayName: 'Summary' },
    ]),
    buildEntityInfo('ent-ctypes', MJC_ENTITIES.ContractType, 'Contract Types', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Name', DisplayName: 'Name' },
        { Name: 'Code', DisplayName: 'Code' },
        { Name: 'RequiresExecutedDocument', DisplayName: 'Requires Executed Paper', Type: 'bit', TSType: 'boolean' },
    ]),
    buildEntityInfo('ent-ttypes', MJC_ENTITIES.ContractTemplateType, 'Template Types', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Name', DisplayName: 'Name' },
        { Name: 'Description', DisplayName: 'Description' },
    ]),
    buildEntityInfo('ent-companies', MJC_FOREIGN_ENTITIES.Company, 'Companies', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Name', DisplayName: 'Name' },
    ]),
    buildEntityInfo('ent-tasks', MJC_FOREIGN_ENTITIES.Task, 'Tasks', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Title', DisplayName: 'Title' },
        { Name: 'Status', DisplayName: 'Status' },
    ]),
    buildEntityInfo('ent-task-links', MJC_FOREIGN_ENTITIES.TaskLink, 'Task Links', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'EntityID', DisplayName: 'Entity' },
        { Name: 'RecordID', DisplayName: 'Record' },
        { Name: 'TaskID', DisplayName: 'Task' },
    ]),
    buildEntityInfo('ent-task-types', MJC_FOREIGN_ENTITIES.TaskType, 'Task Types', [
        { Name: 'ID', IsPrimaryKey: true, DefaultInView: false },
        { Name: 'Name', DisplayName: 'Name' },
        { Name: 'Code', DisplayName: 'Code' },
    ]),
];

function filterContracts(extraFilter) {
    if (!extraFilter || !extraFilter.trim()) return [...CONTRACTS];
    const f = extraFilter;
    const isWatchScope = f.includes('DaysUntilNoticeDeadline IS NOT NULL OR IsAwaitingDocument = 1');
    const isOpenTaskFilter = f.includes('EXISTS (SELECT 1');
    const isOverdueTaskFilter = f.includes('DueAt <');
    return CONTRACTS.filter((row) => {
        if (f.includes('CompanyID IN (')) {
            const m = f.match(/CompanyID IN \\(([^)]+)\\)/);
            if (m) {
                const ids = m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
                if (!ids.includes(row.CompanyID)) return false;
            }
        }
        if (f.includes("State = 'Draft'") && row.State !== 'Draft') return false;
        if (f.includes("State = 'Active'") && !f.includes("State IN ('Active','Executed')") && !f.includes("State IN ('Draft','Executed','Active')") && row.State !== 'Active') return false;
        if (f.includes("State IN ('Active','Executed')") && row.State !== 'Active' && row.State !== 'Executed') return false;
        if (f.includes("State IN ('Draft','Executed','Active')") && row.State !== 'Draft' && row.State !== 'Active' && row.State !== 'Executed') return false;
        if (isOpenTaskFilter) {
            return isOverdueTaskFilter ? false : row.ID === '11111111-1111-4111-8111-111111111105';
        }
        if (isWatchScope) {
            return (
                row.DaysUntilNoticeDeadline !== null ||
                row.IsAwaitingDocument ||
                row.HasModifications ||
                (typeof row.DaysToEnd === 'number' && row.DaysToEnd >= 0 && row.DaysToEnd <= 120)
            );
        }
        if (f.includes('IsAwaitingDocument = 1') && !row.IsAwaitingDocument) return false;
        if (f.includes('HasModifications = 1') && !row.HasModifications) return false;
        if (f.includes('AutoRenew = 1') && !row.AutoRenew) return false;
        if (f.includes('IsInCancellationWindow = 1') && !row.IsInCancellationWindow) return false;
        if (f.includes('DaysToEnd BETWEEN 0 AND 120') && !(typeof row.DaysToEnd === 'number' && row.DaysToEnd >= 0 && row.DaysToEnd <= 120)) return false;
        if (f.includes('DaysUntilNoticeDeadline < 0') && !(typeof row.DaysUntilNoticeDeadline === 'number' && row.DaysUntilNoticeDeadline < 0)) return false;
        if (f.includes('DaysUntilNoticeDeadline <= 60') && !(typeof row.DaysUntilNoticeDeadline === 'number' && row.DaysUntilNoticeDeadline <= 60)) return false;
        if (f.includes('DaysUntilNoticeDeadline <= 120') && !(typeof row.DaysUntilNoticeDeadline === 'number' && row.DaysUntilNoticeDeadline <= 120)) return false;
        if (f.includes('DaysUntilNoticeDeadline IS NOT NULL') && row.DaysUntilNoticeDeadline === null) return false;
        if (f.includes("PredictedRenewalRiskBand IN ('High','Critical')") && row.PredictedRenewalRiskBand !== 'High' && row.PredictedRenewalRiskBand !== 'Critical') return false;
        return true;
    });
}

function getDataset(entityName, extraFilter) {
    switch (entityName) {
        case MJC_ENTITIES.Contract:
            return filterContracts(extraFilter);
        case MJC_ENTITIES.ContractTemplate:
            return [...TEMPLATES];
        case MJC_ENTITIES.ContractTemplateProvision:
            return [...PROVISIONS];
        case MJC_ENTITIES.ContractTemplateModification:
            return [...MODIFICATIONS];
        case MJC_ENTITIES.ContractType:
            return [...CONTRACT_TYPES];
        case MJC_ENTITIES.ContractTemplateType:
            return [...TEMPLATE_TYPES];
        case MJC_FOREIGN_ENTITIES.Company:
            return [...COMPANIES];
        case MJC_FOREIGN_ENTITIES.Task:
            return [...TASKS];
        case MJC_FOREIGN_ENTITIES.TaskType:
            return [{ ID: 'tt-contract-proc', Name: 'Contract Processing', Code: 'CONTRACT_PROCESSING' }];
        case MJC_FOREIGN_ENTITIES.TaskLink:
            return [];
        default:
            return [];
    }
}

const currentUser = new UserInfo(null, {
    ID: 'user-claire-icf',
    Name: 'Claire Dubois',
    FirstName: 'Claire',
    LastName: 'Dubois',
    Email: 'claire.dubois@morecheese.org',
    Type: 'Owner',
    UserRoles: [],
});

const userSettings = new Map();
const mockProvider = {
    CurrentUser: currentUser,
    Entities: ENTITY_INFOS,
    EntityByName: (name) => ENTITY_INFOS.find((e) => e.Name.toLowerCase() === String(name).toLowerCase()) || null,
    EntityCommunicationMessageTypes: [],
    EntityCommunicationFields: [],
    Applications: [],
    Roles: [],
    LatestRemoteMetadata: () => ({}),
    Config: async () => true,
    Refresh: async () => true,
    RunView: async (params) => {
        const rows = getDataset(params.EntityName, params.ExtraFilter);
        const results = params.ResultType === 'count_only' ? [] : rows;
        return {
            Success: true,
            Results: results,
            UserView: null,
            RowCount: results.length,
            TotalRowCount: rows.length,
            ExecutionTime: 2,
            ErrorMessage: '',
        };
    },
    RunViews: async (paramsArray) => {
        return Promise.all(paramsArray.map((p) => mockProvider.RunView(p)));
    },
    RunQuery: async (params) => {
        if (params.QueryName === 'Contracts Special Terms') {
            return {
                Success: true,
                Results: [{ CustomerCount: 2, ContractCount: 2 }],
                RowCount: 1,
                TotalRowCount: 1,
                ExecutionTime: 1,
                ErrorMessage: '',
            };
        }
        return {
            Success: true,
            Results: [],
            RowCount: 0,
            TotalRowCount: 0,
            ExecutionTime: 1,
            ErrorMessage: '',
        };
    },
    GetEntityObject: async () => null,
};

Metadata.Provider = mockProvider;

try {
    Object.defineProperty(UserInfoEngine, 'Instance', {
        configurable: true,
        get: () => ({
            GetSetting: (k) => userSettings.get(k) ?? null,
            SetSetting: async (k, v) => {
                userSettings.set(k, v);
                return true;
            },
            SetSettingDebounced: (k, v) => {
                userSettings.set(k, v);
            },
            Config: async () => true,
        }),
    });
} catch {
    // Fallback if UserInfoEngine.Instance is non-configurable
}

const navEvents = [];
const mockNavigationService = {
    QueryParamChanged$: new Subject(),
    ObserveTabQueryParams: () => of({}),
    IsTabShowingResource: () => true,
    UpdateTabQueryParams: () => {},
    SetAgentContext: () => {},
    SetAgentClientTools: () => {},
    OpenEntityRecord: (entityName, pk) => {
        navEvents.push({ type: 'record', entityName, pk });
    },
    OpenNewEntityRecord: (entityName) => {
        navEvents.push({ type: 'new-record', entityName });
    },
    GetActiveResource: () => null,
};

const mockExportService = {
    exportToExcel: async () => {},
    exportToCSV: async () => {},
    exportToJSON: async () => {},
};

const mockSharedService = {
    InvokeManualResize: () => {},
};

@Component({
    selector: 'mjc-harness-root',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [
        CommonModule,
        ContractsSectionResource,
        ContractsTemplatesSectionResource,
        ContractsConfigurationSectionResource,
    ],
    template: \`
        <div class="mjc-harness-frame">
            <header class="mjc-harness-topbar">
                <div class="mjc-harness-brand">
                    <i class="fa-solid fa-file-signature" aria-hidden="true"></i>
                    <span class="mjc-harness-brand-title">BizApps Contracts Workspace</span>
                </div>
                <nav class="mjc-harness-tabs" role="tablist" aria-label="Contracts sections">
                    <button
                        type="button"
                        role="tab"
                        class="mjc-harness-tab"
                        [class.is-active]="ActiveSection === 'contracts'"
                        [attr.aria-selected]="ActiveSection === 'contracts'"
                        (click)="SelectSection('contracts')">
                        <i class="fa-solid fa-briefcase" aria-hidden="true"></i>
                        <span>Contracts</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        class="mjc-harness-tab"
                        [class.is-active]="ActiveSection === 'templates'"
                        [attr.aria-selected]="ActiveSection === 'templates'"
                        (click)="SelectSection('templates')">
                        <i class="fa-solid fa-file-lines" aria-hidden="true"></i>
                        <span>Templates</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        class="mjc-harness-tab"
                        [class.is-active]="ActiveSection === 'configuration'"
                        [attr.aria-selected]="ActiveSection === 'configuration'"
                        (click)="SelectSection('configuration')">
                        <i class="fa-solid fa-sliders" aria-hidden="true"></i>
                        <span>Configuration</span>
                    </button>
                </nav>
            </header>

            <main class="mjc-harness-main">
                @if (ActiveSection === 'contracts') {
                    <mjc-contracts-section />
                } @else if (ActiveSection === 'templates') {
                    <mjc-templates-section />
                } @else {
                    <mjc-configuration-section />
                }
            </main>
        </div>
    \`,
})
class ContractsHarnessRootComponent {
    private readonly cdr = inject(ChangeDetectorRef);
    public ActiveSection = 'contracts';

    public SelectSection(section) {
        this.ActiveSection = section;
        this.cdr.markForCheck();
    }
}

bootstrapApplication(ContractsHarnessRootComponent, {
    providers: [
        provideNoopAnimations(),
        { provide: NavigationService, useValue: mockNavigationService },
        { provide: ExportService, useValue: mockExportService },
        { provide: SharedService, useValue: mockSharedService },
    ],
}).catch((err) => {
    console.error('Contracts harness bootstrap failed:', err);
});
`;
}

function buildHarnessStylesheet() {
    const primitivesDir = resolvePackageDir('@memberjunction/ui-primitives-core');
    const tokensCss = readFileSync(join(primitivesDir, 'styles', 'tokens.css'), 'utf8');
    const primitivesCss = readFileSync(join(primitivesDir, 'styles', 'primitives.css'), 'utf8');
    const contractsKitCss = readFileSync(
        join(REPO_ROOT, 'packages', 'Angular', 'src', 'lib', 'styles', 'contracts-kit.css'),
        'utf8',
    );

    // Semantic --mj-* only harness shell rules (zero raw hex/rgb/hsl)
    const harnessShellCss = `
html, body {
  margin: 0;
  padding: 0;
  height: 100%;
  background: var(--mj-bg-page);
  color: var(--mj-text-primary);
  font-family: var(--mj-font-family);
  font-size: var(--mj-text-sm);
}

.mjc-harness-frame {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--mj-bg-page);
}

.mjc-harness-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--mj-space-3);
  padding: var(--mj-space-3) var(--mj-space-5);
  background: var(--mj-bg-surface);
  border-bottom: 1px solid var(--mj-border-default);
}

.mjc-harness-brand {
  display: flex;
  align-items: center;
  gap: var(--mj-space-2);
  color: var(--mj-text-primary);
  font-weight: var(--mj-font-bold);
  font-size: var(--mj-text-base);
}

.mjc-harness-tabs {
  display: flex;
  align-items: center;
  gap: var(--mj-space-2);
  flex-wrap: wrap;
}

.mjc-harness-tab {
  display: inline-flex;
  align-items: center;
  gap: var(--mj-space-1-5);
  padding: var(--mj-space-1-5) var(--mj-space-3);
  min-height: var(--mj-control-height-sm);
  border-radius: var(--mj-radius-control);
  border: 1px solid var(--mj-border-default);
  background: var(--mj-bg-surface);
  color: var(--mj-text-primary);
  font-size: var(--mj-text-sm);
  font-weight: var(--mj-font-medium);
  cursor: pointer;
}

.mjc-harness-tab.is-active {
  background: var(--mj-brand-primary);
  color: var(--mj-brand-on-primary);
  border-color: var(--mj-brand-primary);
}

.mjc-harness-main {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

mj-page-layout {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

mj-left-nav .mj-left-nav__item.mj-left-nav__item--active {
  color: var(--mj-brand-primary-hover);
}

@media (min-width: 701px) {
  .mj-left-nav__switcher,
  .mj-left-nav__switcher *,
  .mj-left-nav__drawer-header,
  .mj-left-nav__drawer-header *,
  .mj-left-nav__drawer-close,
  .mj-left-nav__drawer-close * {
    display: none !important;
  }
}

@media (max-width: 900px) {
  .mj-page-header-icon,
  .mj-page-header-icon * {
    display: none !important;
  }
}

.mj-filter-popover-trigger .mj-filter-popover-label {
  display: inline !important;
}

.ag-hidden,
.ag-hidden * {
  display: none !important;
}
`;

    return [tokensCss, primitivesCss, contractsKitCss, harnessShellCss].join('\n');
}

function buildHtmlDocument() {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BizApps Contracts — MJ UI Primitives Harness</title>
  <link rel="stylesheet" href="/assets/fontawesome/css/all.min.css" />
  <link rel="stylesheet" href="/harness.css" />
</head>
<body>
  <mjc-harness-root></mjc-harness-root>
  <script type="module" src="/harness.js"></script>
</body>
</html>
`;
}

function bundleHarnessJs() {
    const esbuild = loadEsbuild();
    const entitiesDist = join(REPO_ROOT, 'packages', 'Entities', 'dist', 'index.js');
    const angularDist = join(REPO_ROOT, 'packages', 'Angular', 'dist', 'public-api.js');
    const safeResolve = (pkg) => {
        try {
            return resolvePackageDir(pkg);
        } catch {
            return undefined;
        }
    };
    const optionalAliases = {};
    const zoneDir = safeResolve('zone.js');
    if (zoneDir) optionalAliases['zone.js'] = join(zoneDir, 'fesm2015', 'zone.js');
    const rxjsDir = safeResolve('rxjs');
    if (rxjsDir) optionalAliases['rxjs'] = rxjsDir;

    const result = esbuild.buildSync({
        stdin: {
            contents: buildHarnessEntrySource(),
            resolveDir: REPO_ROOT,
            sourcefile: 'contracts-harness-entry.ts',
            loader: 'ts',
        },
        tsconfigRaw: JSON.stringify({
            compilerOptions: {
                experimentalDecorators: true,
                useDefineForClassFields: false,
            },
        }),
        bundle: true,
        write: false,
        format: 'esm',
        platform: 'browser',
        target: ['es2022'],
        mainFields: ['browser', 'module', 'main'],
        conditions: ['browser', 'module', 'import', 'default'],
        nodePaths: resolveSearchRoots().map((r) => join(r, 'node_modules')),
        alias: {
            ...optionalAliases,
            '@mj-biz-apps/contracts-entities': entitiesDist,
            '@mj-biz-apps/contracts-ng': angularDist,
        },
        define: {
            'process.env.NODE_ENV': '"production"',
        },
    });

    if (result.errors.length > 0) {
        const formatted = result.errors.map((e) => e.text).join('\n');
        throw new Error(`[serve-harness] esbuild failed:\n${formatted}`);
    }
    return result.outputFiles[0].text;
}

const MIME_TYPES = {
    '.css': 'text/css; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.svg': 'image/svg+xml',
    '.eot': 'application/vnd.ms-fontobject',
};

export async function StartHarnessServer() {
    const bundleJs = bundleHarnessJs();
    const stylesCss = buildHarnessStylesheet();
    const htmlDoc = buildHtmlDocument();
    const faDir = resolveFontAwesomeDir();

    const server = http.createServer((req, res) => {
        const reqPath = (req.url ?? '/').split('?')[0];
        if (reqPath === '/' || reqPath === '/index.html') {
            res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
            res.end(htmlDoc);
            return;
        }
        if (reqPath === '/harness.js') {
            res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
            res.end(bundleJs);
            return;
        }
        if (reqPath === '/harness.css') {
            res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
            res.end(stylesCss);
            return;
        }
        if (reqPath === '/favicon.ico') {
            res.writeHead(204);
            res.end();
            return;
        }
        if (faDir && reqPath.startsWith('/assets/fontawesome/')) {
            const rel = reqPath.slice('/assets/fontawesome/'.length);
            const target = resolve(faDir, rel);
            if (target.startsWith(faDir) && existsSync(target)) {
                const ext = extname(target).toLowerCase();
                res.writeHead(200, { 'content-type': MIME_TYPES[ext] ?? 'application/octet-stream' });
                res.end(readFileSync(target));
                return;
            }
        }
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
    });

    await new Promise((resolveListen, rejectListen) => {
        server.once('error', rejectListen);
        server.listen(0, '127.0.0.1', () => resolveListen());
    });

    const address = server.address();
    if (!address || typeof address === 'string') {
        throw new Error('[serve-harness] Failed to bind ephemeral loopback port.');
    }

    return {
        url: `http://127.0.0.1:${address.port}/`,
        close: () =>
            new Promise((resolveClose) => {
                server.close(() => resolveClose());
            }),
    };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const handle = await StartHarnessServer();
    console.log(`Contracts Angular harness listening at ${handle.url}`);
}
