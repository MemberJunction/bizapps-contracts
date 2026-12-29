/**
 * Unit tests for Contracts overview & renewal dashboards with MJ UI Primitives.
 *
 * Covers:
 *   - Pure view-model builders (`BuildContractObligationRows`, `ResolveRenewalStatusBadge`,
 *     `ResolveObligationBadge`, `BuildRenewalSummaryTiles`, `StripMarkdownToPlainTextSingleLine`)
 *     across realistic multi-domain fixtures (SaaS, Healthcare, Financial Services, Association).
 *   - `MJCContractsDashboardPageComponent` lifecycle (populated, empty, error states, company filter,
 *     navigation, and `ResultType: 'simple'` / `'count_only'` queries).
 *   - `MJCRenewalsPageComponent` summary metric tiles and pill selection state.
 *   - Static compliance invariants across `sections/` and `pages/` (zero `any`, zero lazy
 *     `unknown` casts, zero `.Get()`/`.Set()`, zero `localStorage`, zero cross-package re-exports).
 */
import '@angular/compiler';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, runInInjectionContext } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    EntityInfo,
    Metadata,
    RunQuery,
    RunView,
    UserInfo,
    type IMetadataProvider,
    type RunQueryResult,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { NavigationService, BaseDashboard, BaseResourceComponent } from '@memberjunction/ng-shared';
import { MJC_ENTITIES, MJC_FOREIGN_ENTITIES } from '../../data/entity-names';
import {
    BuildContractObligationRow,
    BuildContractObligationRows,
    BuildRenewalSummaryTiles,
    CONTRACT_WATCH_FIELDS,
    ResolveObligationBadge,
    ResolveRenewalStatusBadge,
    StripMarkdownToPlainTextSingleLine,
    type ContractWatchRow,
} from '../../data/dashboard-primitives';
import { MJCContractsDashboardPageComponent } from '../contracts-dashboard.page';
import { MJCRenewalsPageComponent } from '../contract-grid.page';

const LIB_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SECTIONS_DIR = join(LIB_DIR, 'sections');
const PAGES_DIR = join(LIB_DIR, 'pages');
const PUBLIC_API_PATH = fileURLToPath(new URL('../../../public-api.ts', import.meta.url));

class StubChangeDetectorRef extends ChangeDetectorRef {
    public readonly markForCheck = vi.fn();
    public readonly detectChanges = vi.fn();
    public readonly detach = vi.fn();
    public readonly reattach = vi.fn();
    public readonly checkNoChanges = vi.fn();
}

const MULTI_DOMAIN_FIXTURES: readonly ContractWatchRow[] = [
    {
        ID: '11111111-1111-4111-8111-111111111101',
        ContractNumber: 'ICF-MSA-2026-001',
        CustomerOrganization: 'Cascadia Health Society',
        Company: 'More Cheese Federation',
        ContractType: 'Order Form',
        State: 'Active',
        EndDate: '2027-01-15',
        RenewalNoticeDeadline: '2026-11-16',
        DaysToEnd: 47,
        DaysUntilNoticeDeadline: -13,
        AutoRenew: true,
        HasModifications: true,
        IsAwaitingDocument: true,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 5,
        PredictedRenewalRiskBand: 'High',
    },
    {
        ID: '11111111-1111-4111-8111-111111111102',
        ContractNumber: 'SAAS-2026-042',
        CustomerOrganization: 'Northwind Cloud Platform',
        Company: 'Sidecar Systems',
        ContractType: 'Master Agreement',
        State: 'Active',
        EndDate: '2027-02-28',
        RenewalNoticeDeadline: '2026-12-30',
        DaysToEnd: 91,
        DaysUntilNoticeDeadline: 31,
        AutoRenew: true,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: true,
        AnnualIncreasePercent: 3.5,
        PredictedRenewalRiskBand: 'Medium',
    },
    {
        ID: '11111111-1111-4111-8111-111111111103',
        ContractNumber: 'FIN-2026-088',
        CustomerOrganization: 'Meridian Credit Union',
        Company: 'Rasa Financial Tech',
        ContractType: 'Statement of Work',
        State: 'Active',
        EndDate: '2027-03-15',
        RenewalNoticeDeadline: null,
        DaysToEnd: 106,
        DaysUntilNoticeDeadline: null,
        AutoRenew: false,
        HasModifications: true,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: null,
        PredictedRenewalRiskBand: 'Low',
    },
    {
        ID: '11111111-1111-4111-8111-111111111104',
        ContractNumber: 'PRO-2027-004',
        CustomerOrganization: '### **Alpine Dairy Partners** [link](https://example.test)',
        Company: 'More Cheese Federation',
        ContractType: 'Order Form',
        State: 'Executed',
        EndDate: '2028-01-01',
        RenewalNoticeDeadline: '2027-11-01',
        DaysToEnd: 398,
        DaysUntilNoticeDeadline: 337,
        AutoRenew: true,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 4,
        PredictedRenewalRiskBand: 'Low',
    },
];

function createNavigationStub(): {
    service: NavigationService;
    SetAgentContext: ReturnType<typeof vi.fn>;
    SetAgentClientTools: ReturnType<typeof vi.fn>;
    OpenEntityRecord: ReturnType<typeof vi.fn>;
} {
    const SetAgentContext = vi.fn();
    const SetAgentClientTools = vi.fn();
    const OpenEntityRecord = vi.fn();
    const service = Object.assign(Object.create(NavigationService.prototype) as NavigationService, {
        SetAgentContext,
        SetAgentClientTools,
        OpenEntityRecord,
        OpenNewEntityRecord: vi.fn(),
    });
    return { service, SetAgentContext, SetAgentClientTools, OpenEntityRecord };
}

function createMockProvider(userName: string): IMetadataProvider {
    const base = Metadata.Provider;
    const entities: EntityInfo[] = [
        new EntityInfo({
            ID: 'E-CONTRACTS',
            Name: MJC_ENTITIES.Contract,
            SchemaName: '__mj_BizAppsContracts',
            BaseTable: 'Contract',
            BaseView: 'vwContracts',
        }),
        new EntityInfo({
            ID: 'E-TASKS',
            Name: MJC_FOREIGN_ENTITIES.Task,
            SchemaName: '__mj_BizAppsTasks',
            BaseTable: 'Task',
            BaseView: 'vwTasks',
        }),
        new EntityInfo({
            ID: 'E-TASK-LINKS',
            Name: MJC_FOREIGN_ENTITIES.TaskLink,
            SchemaName: '__mj_BizAppsTasks',
            BaseTable: 'TaskLink',
            BaseView: 'vwTaskLinks',
        }),
    ];
    const provider = Object.create(base ?? Object.prototype) as IMetadataProvider;
    Object.defineProperty(provider, 'CurrentUser', {
        value: new UserInfo(undefined, { ID: `user-${userName.toLowerCase().replace(/\s+/g, '-')}`, Name: userName }),
        configurable: true,
    });
    Object.defineProperty(provider, 'Entities', {
        value: entities,
        configurable: true,
    });
    Object.defineProperty(provider, 'EntityByName', {
        value: (name: string) => entities.find((e) => e.Name === name),
        configurable: true,
    });
    return provider;
}

class TestableDashboardPage extends MJCContractsDashboardPageComponent {
    public Init(): void {
        this.initDashboard();
    }

    public async Load(): Promise<void> {
        await this.loadData();
    }
}

function createDashboardInDi(): {
    component: TestableDashboardPage;
    cdrStub: StubChangeDetectorRef;
    navStub: ReturnType<typeof createNavigationStub>;
} {
    const cdrStub = new StubChangeDetectorRef();
    const navStub = createNavigationStub();
    const injector = Injector.create({
        providers: [
            { provide: ChangeDetectorRef, useValue: cdrStub },
            { provide: NavigationService, useValue: navStub.service },
        ],
    });
    const component = runInInjectionContext(injector, () => new TestableDashboardPage());
    return { component, cdrStub, navStub };
}

function createRenewalsPageInDi(): {
    component: MJCRenewalsPageComponent;
    cdrStub: StubChangeDetectorRef;
    navStub: ReturnType<typeof createNavigationStub>;
} {
    const cdrStub = new StubChangeDetectorRef();
    const navStub = createNavigationStub();
    const injector = Injector.create({
        providers: [
            { provide: ChangeDetectorRef, useValue: cdrStub },
            { provide: NavigationService, useValue: navStub.service },
        ],
    });
    const component = runInInjectionContext(injector, () => new MJCRenewalsPageComponent());
    return { component, cdrStub, navStub };
}

function listTsFiles(dir: string): string[] {
    const out: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === '__tests__') continue;
            out.push(...listTsFiles(full));
        } else if (entry.name.endsWith('.ts')) {
            out.push(full);
        }
    }
    return out;
}

describe('Contracts dashboard & renewal MJ UI Primitives view-model helpers', () => {
    it('resolves renewal status badges, obligation badges, and plain-text summaries across multi-domain fixtures', () => {
        const rows = BuildContractObligationRows(MULTI_DOMAIN_FIXTURES);
        expect(rows).toHaveLength(4);

        // 1. Notice missed + awaiting executed paper (Healthcare / Association), preserving hyphens
        expect(rows[0].ContractNumber).toBe('ICF-MSA-2026-001');
        expect(rows[0].RenewalStatusLabel).toBe('Notice Missed');
        expect(rows[0].RenewalStatusTone).toBe('error');
        expect(rows[0].ObligationBadgeLabel).toBe('Awaiting Paper');
        expect(rows[0].ObligationBadgeTone).toBe('error');
        expect(rows[0].RowTone).toBe('error');
        expect(rows[0].SummaryLine).toContain('Notice overdue by 13 days');
        expect(rows[0].SummaryLine).toContain('5% uplift');

        // 2. Notice open + cancellation window (SaaS)
        expect(rows[1].RenewalStatusLabel).toBe('Notice Open');
        expect(rows[1].RenewalStatusTone).toBe('warning');
        expect(rows[1].ObligationBadgeLabel).toBe('Cancellation Window');
        expect(rows[1].ObligationBadgeTone).toBe('warning');
        expect(rows[1].SummaryLine).toContain('31 days to notice deadline');

        // 3. Due soon + special terms (Financial Services)
        expect(rows[2].RenewalStatusLabel).toBe('Due Soon');
        expect(rows[2].RenewalStatusTone).toBe('warning');
        expect(rows[2].ObligationBadgeLabel).toBe('Special Terms');
        expect(rows[2].ObligationBadgeTone).toBe('info');

        // 4. Executed auto-renew + strips raw Markdown cleanly
        expect(rows[3].CustomerOrganization).toBe('Alpine Dairy Partners link');
        expect(rows[3].CustomerOrganization).not.toMatch(/###|\*\*|\[link\]/);
        expect(rows[3].RenewalStatusLabel).toBe('Auto-Renew');
        expect(rows[3].RenewalStatusTone).toBe('success');
        expect(rows[3].ObligationBadgeLabel).toBeNull();
    });

    it('handles Critical risk band, Executed non-auto-renew, and Markdown code fences cleanly', () => {
        const criticalRow: ContractWatchRow = {
            ...MULTI_DOMAIN_FIXTURES[2],
            DaysToEnd: 200,
            DaysUntilNoticeDeadline: 120,
            PredictedRenewalRiskBand: 'Critical',
            HasModifications: false,
        };
        expect(ResolveRenewalStatusBadge(criticalRow)).toEqual({ Label: 'Critical Risk', Tone: 'error' });

        const executedManual: ContractWatchRow = {
            ...MULTI_DOMAIN_FIXTURES[3],
            State: 'Executed',
            AutoRenew: false,
            DaysUntilNoticeDeadline: null,
            DaysToEnd: 240,
            PredictedRenewalRiskBand: 'Low',
        };
        expect(ResolveRenewalStatusBadge(executedManual)).toEqual({ Label: 'Executed', Tone: 'info' });
        expect(ResolveObligationBadge(executedManual)).toBeNull();

        expect(
            StripMarkdownToPlainTextSingleLine('## Heading\n- `code` **bold** ```ts\nconst a = 1;\n```'),
        ).toBe('Heading code bold');

        const built = BuildContractObligationRow({
            ...executedManual,
            ContractNumber: null,
            CustomerOrganization: null,
            Company: null,
            ContractType: null,
            DaysToEnd: null,
            AnnualIncreasePercent: null,
        });
        expect(built.ContractNumber).toBe('Pending #');
        expect(built.CustomerOrganization).toBe('Unnamed customer');
        expect(built.SummaryLine).toBe('Active agreement');
    });

    it('maps renewal filter pills into <mj-stat-tile> view models with semantic tones and null fallback', () => {
        const tiles = BuildRenewalSummaryTiles([
            { Id: 'next120', Label: 'Ends in 120 days', Count: 7, Hint: 'Quarter ahead', BadgeTone: 'info' },
            { Id: 'notice-open', Label: 'Notice window open', Count: 3, Hint: 'Still open', BadgeTone: 'warning' },
            { Id: 'notice-missed', Label: 'Notice window passed', Count: 1, Hint: 'Overdue', BadgeTone: 'error' },
            { Id: 'auto', Label: 'Auto-renewing', Count: 9, Hint: 'Auto', BadgeTone: 'success' },
            { Id: 'cancellation', Label: 'In cancellation window', Count: undefined, Hint: 'Cancel window', BadgeTone: 'info' },
        ]);

        expect(tiles.map((t) => ({ Id: t.Id, Value: t.Value, Tone: t.Tone, IconName: t.IconName }))).toEqual([
            { Id: 'next120', Value: 7, Tone: 'info', IconName: 'chart-line' },
            { Id: 'notice-open', Value: 3, Tone: 'warning', IconName: 'activity' },
            { Id: 'notice-missed', Value: 1, Tone: 'error', IconName: 'alert-triangle' },
            { Id: 'auto', Value: 9, Tone: 'success', IconName: 'check' },
            { Id: 'cancellation', Value: null, Tone: 'info', IconName: 'info' },
        ]);
    });
});

describe('MJCContractsDashboardPageComponent & MJCRenewalsPageComponent lifecycle', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('loads KPI tiles, obligation rows, companies, and special terms cleanly in populated state', async () => {
        Metadata.Provider = createMockProvider('Claire Dubois');

        const runViewsSpy = vi.fn(async (paramsList: RunViewParams[]): Promise<RunViewResult[]> =>
            paramsList.map((p) => {
                const filter = typeof p.ExtraFilter === 'string' ? p.ExtraFilter : '';
                if (filter.includes('IsAwaitingDocument = 1') && filter.includes("State = 'Active'")) {
                    return { Success: true, TotalRowCount: 1, RowCount: 0, ExecutionTime: 2, ErrorMessage: '', Results: [] };
                }
                if (filter.includes('IsAwaitingDocument = 1')) {
                    return { Success: true, TotalRowCount: 3, RowCount: 0, ExecutionTime: 2, ErrorMessage: '', Results: [] };
                }
                if (filter.includes('DaysUntilNoticeDeadline < 0')) {
                    return { Success: true, TotalRowCount: 2, RowCount: 0, ExecutionTime: 2, ErrorMessage: '', Results: [] };
                }
                return { Success: true, TotalRowCount: 5, RowCount: 0, ExecutionTime: 2, ErrorMessage: '', Results: [] };
            }),
        );

        const runViewSpy = vi.fn(async (params: RunViewParams): Promise<RunViewResult> => {
            if (params.EntityName === MJC_FOREIGN_ENTITIES.TaskType) {
                return {
                    Success: true,
                    TotalRowCount: 1,
                    RowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [{ ID: 'tt-contract-processing' }],
                };
            }
            if (params.EntityName === MJC_FOREIGN_ENTITIES.Company) {
                return {
                    Success: true,
                    TotalRowCount: 1,
                    RowCount: 1,
                    ExecutionTime: 2,
                    ErrorMessage: '',
                    Results: [{ ID: '22222222-2222-4222-8222-222222222222', Name: 'More Cheese Federation' }],
                };
            }
            expect(params.ResultType).toBe('simple');
            expect(params.Fields).toEqual([...CONTRACT_WATCH_FIELDS]);
            return {
                Success: true,
                TotalRowCount: MULTI_DOMAIN_FIXTURES.length,
                RowCount: MULTI_DOMAIN_FIXTURES.length,
                ExecutionTime: 3,
                ErrorMessage: '',
                Results: [...MULTI_DOMAIN_FIXTURES],
            };
        });

        const rvInstance = new RunView();
        vi.spyOn(rvInstance, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(rvInstance, 'RunView').mockImplementation(runViewSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rvInstance);

        const queryResult: RunQueryResult = {
            QueryID: 'q-special-terms',
            QueryName: 'Contracts Special Terms',
            Success: true,
            Results: [{ CustomerCount: 4, ContractCount: 6 }],
            RowCount: 1,
            TotalRowCount: 1,
            ExecutionTime: 2,
            ErrorMessage: '',
            AppliedParameters: {},
            CacheHit: false,
        };
        vi.spyOn(RunQuery.prototype, 'RunQuery').mockResolvedValue(queryResult);

        const { component, cdrStub, navStub } = createDashboardInDi();
        expect(component).toBeInstanceOf(BaseDashboard);
        expect(component).toBeInstanceOf(BaseResourceComponent);
        expect(() => new TestableDashboardPage()).toThrow();

        component.Init();
        await component.Load();

        expect(component.CountError).toBeNull();
        expect(component.WatchError).toBeNull();
        expect(component.IsWatchLoading).toBe(false);
        expect(component.ObligationRows).toHaveLength(4);
        expect(component.Tiles.find((t) => t.Id === 'awaiting-document')?.Count).toBe(3);
        expect(component.Tiles.find((t) => t.Id === 'awaiting-document')?.Tone).toBe('error');
        expect(component.Tiles.find((t) => t.Id === 'notice-deadlines')?.Count).toBe(5);
        expect(component.Tiles.find((t) => t.Id === 'notice-deadlines')?.Tone).toBe('warning');
        expect(component.Tiles.find((t) => t.Id === 'special-terms')?.Count).toBe(4);
        expect(component.Tiles.find((t) => t.Id === 'special-terms')?.Detail).toBe('across 6 contracts');

        expect(cdrStub.detectChanges).toHaveBeenCalled();
        expect(navStub.SetAgentContext).toHaveBeenCalled();
        expect(navStub.SetAgentClientTools).toHaveBeenCalled();

        // Clicking an obligation row opens the contract record via NavigationService
        component.OpenContractById(MULTI_DOMAIN_FIXTURES[0].ID);
        expect(navStub.OpenEntityRecord).toHaveBeenCalledTimes(1);

        // Clicking "View renewals" navigates section rail to renewals
        const navEvents: Array<{ PageId: string; Preset?: string }> = [];
        component.NavigateToPage.subscribe((ev) => navEvents.push(ev));
        component.OpenWorklist('renewals');
        expect(navEvents).toEqual([{ PageId: 'renewals' }]);
    });

    it('renders empty and error states without coercing unreadable counts to zero', async () => {
        Metadata.Provider = createMockProvider('Alex Rivera');

        // First: empty obligation watch + successful zero counts
        const runViewsSpy = vi.fn(async (paramsList: RunViewParams[]): Promise<RunViewResult[]> =>
            paramsList.map(() => ({
                Success: true,
                TotalRowCount: 0,
                RowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: '',
                Results: [],
            })),
        );
        const runViewSpy = vi.fn(async (params: RunViewParams): Promise<RunViewResult> => {
            if (params.EntityName === MJC_FOREIGN_ENTITIES.TaskType) {
                return {
                    Success: true,
                    TotalRowCount: 1,
                    RowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [{ ID: 'tt-contract-processing' }],
                };
            }
            if (params.EntityName === MJC_FOREIGN_ENTITIES.Company) {
                return { Success: true, TotalRowCount: 0, RowCount: 0, ExecutionTime: 1, ErrorMessage: '', Results: [] };
            }
            return { Success: true, TotalRowCount: 0, RowCount: 0, ExecutionTime: 1, ErrorMessage: '', Results: [] };
        });

        const rvInstance = new RunView();
        vi.spyOn(rvInstance, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(rvInstance, 'RunView').mockImplementation(runViewSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rvInstance);

        const emptyQueryResult: RunQueryResult = {
            QueryID: 'q-special-terms',
            QueryName: 'Contracts Special Terms',
            Success: true,
            Results: [{ CustomerCount: 0, ContractCount: 0 }],
            RowCount: 1,
            TotalRowCount: 1,
            ExecutionTime: 1,
            ErrorMessage: '',
            AppliedParameters: {},
            CacheHit: false,
        };
        vi.spyOn(RunQuery.prototype, 'RunQuery').mockResolvedValue(emptyQueryResult);

        const { component } = createDashboardInDi();
        await component.Load();
        expect(component.ObligationRows).toEqual([]);
        expect(component.WatchError).toBeNull();
        expect(component.CountError).toBeNull();

        // Second: failed watch read + failed special-terms query -> Count stays null, WatchError populated
        runViewSpy.mockImplementation(async (params: RunViewParams) => {
            if (params.EntityName === MJC_FOREIGN_ENTITIES.TaskType) {
                return {
                    Success: true,
                    TotalRowCount: 1,
                    RowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [{ ID: 'tt-contract-processing' }],
                };
            }
            if (params.EntityName === MJC_FOREIGN_ENTITIES.Company) {
                return { Success: true, TotalRowCount: 0, RowCount: 0, ExecutionTime: 1, ErrorMessage: '', Results: [] };
            }
            return { Success: false, TotalRowCount: 0, RowCount: 0, ExecutionTime: 1, ErrorMessage: 'Permission denied', Results: [] };
        });
        vi.spyOn(RunQuery.prototype, 'RunQuery').mockRejectedValue(new Error('Query offline'));

        await component.Load();
        expect(component.ObligationRows).toEqual([]);
        expect(component.WatchError).toBe('Permission denied');
        expect(component.Tiles.find((t) => t.Id === 'special-terms')?.Count).toBeNull();
        expect(component.CountError).toContain('Clients with special terms');
    });

    it('populates MJCRenewalsPageComponent summary metric tiles and toggles active pill on tile click', async () => {
        Metadata.Provider = createMockProvider('Jordan Patel');

        const rvInstance = new RunView();
        vi.spyOn(rvInstance, 'RunViews').mockImplementation(async (paramsList: RunViewParams[]): Promise<RunViewResult[]> =>
            paramsList.map((_, idx) => ({
                Success: true,
                TotalRowCount: idx + 1,
                RowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: '',
                Results: [],
            })),
        );
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rvInstance);

        const { component } = createRenewalsPageInDi();
        component.ngOnInit();
        await vi.waitFor(() => {
            expect(component.RenewalMetricTiles.some((t) => t.Value !== null)).toBe(true);
        });

        expect(component.RenewalMetricTiles).toHaveLength(5);
        expect(component.ActivePillId).toBe('next120');
        expect(component.RenewalMetricTiles.find((t) => t.Id === 'notice-open')?.Tone).toBe('warning');
        expect(component.RenewalMetricTiles.find((t) => t.Id === 'notice-missed')?.Tone).toBe('error');

        component.SelectPill('notice-open');
        expect(component.ActivePillId).toBe('notice-open');

        // Re-selecting active tile clears filter pill
        component.SelectPill('notice-open');
        expect(component.ActivePillId).toBeNull();
    });
});

describe('MJ UI Primitives adoption & strict code quality gates across sections/ and pages/', () => {
    const targetFiles = [...listTsFiles(SECTIONS_DIR), ...listTsFiles(PAGES_DIR)];

    it('composes <mj-surface>, <mj-card>, <mj-stat-tile>, <mj-badge>, and <mj-row> from @memberjunction/ui-primitives-core/angular', () => {
        const combined = targetFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
        expect(combined).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(combined).toContain('<mj-surface');
        expect(combined).toContain('<mj-card');
        expect(combined).toContain('<mj-stat-tile');
        expect(combined).toContain('<mj-badge');
        expect(combined).toContain('<mj-row');
    });

    it('enforces zero any, zero lazy unknown casts, zero .Get()/.Set(), zero localStorage/sessionStorage, and zero cross-package re-exports', () => {
        const violations: string[] = [];

        for (const file of targetFiles) {
            const raw = readFileSync(file, 'utf8')
                .replace(/\/\*[\s\S]*?\*\//g, '')
                .replace(/^\s*\/\/.*$/gm, '');
            if (/:\s*any\b|\bas\s+any\b|<any>|Array<\s*any\s*>/.test(raw)) {
                violations.push(`${file}: uses forbidden 'any'`);
            }
            if (/as\s+unknown\s+as\s+Record<\s*string\s*,\s*unknown\s*>/.test(raw)) {
                violations.push(`${file}: uses lazy 'as unknown as Record<string, unknown>' cast`);
            }
            if (/\.\s*(Get|Set)\s*\(/.test(raw)) {
                violations.push(`${file}: uses forbidden .Get() / .Set()`);
            }
            if (/\blocalStorage\b|\bsessionStorage\b/.test(raw)) {
                violations.push(`${file}: uses forbidden localStorage / sessionStorage`);
            }
        }

        const publicApiSrc = readFileSync(PUBLIC_API_PATH, 'utf8');
        expect(publicApiSrc).not.toMatch(/export\s+[\s\S]*from\s+['"]@memberjunction\/ui-primitives-core/);
        expect(publicApiSrc).not.toMatch(/export\s+[\s\S]*from\s+['"]@memberjunction\/ng-dashboard-viewer/);
        expect(violations).toEqual([]);
    });
});
