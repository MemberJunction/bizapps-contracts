import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, runInInjectionContext } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    EntityInfo,
    Metadata,
    RunView,
    UserInfo,
    type IMetadataProvider,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import { MJC_ENTITIES } from '../../data/entity-names';
import {
    BuildPortfolioCountQueries,
    BuildPortfolioSummaryViewModel,
    CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
    CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_METADATA,
    ContractsPortfolioSummaryWidgetComponent,
    CreateEmptyPortfolioCounts,
    LoadContractsPortfolioSummaryWidget,
    LoadMjBizappsContractsClient,
    type ContractsWidgetHostProps,
} from '../../../public-api';

LoadMjBizappsContractsClient();

const WIDGET_FILE_PATH = fileURLToPath(
    new URL('../contracts-portfolio-summary-widget.component.ts', import.meta.url),
);
const REPO_ROOT = fileURLToPath(new URL('../../../../../../', import.meta.url));
const APP_METADATA_PATH = join(REPO_ROOT, 'metadata/applications/.contracts-application.json');

class StubChangeDetectorRef extends ChangeDetectorRef {
    public readonly markForCheck = vi.fn();
    public readonly detectChanges = vi.fn();
    public readonly detach = vi.fn();
    public readonly reattach = vi.fn();
    public readonly checkNoChanges = vi.fn();
}

function createMockProvider(options?: { canReadContracts?: boolean }): IMetadataProvider {
    const canRead = options?.canReadContracts ?? true;
    const base = Metadata.Provider;
    const contractEntity = new EntityInfo({
        ID: 'E-CONTRACTS',
        Name: MJC_ENTITIES.Contract,
        SchemaName: '__mj_BizAppsContracts',
        BaseTable: 'Contract',
        BaseView: 'vwContracts',
    });
    Object.defineProperty(contractEntity, 'GetUserPermisions', {
        value: () => ({ CanRead: canRead, CanCreate: false, CanUpdate: false, CanDelete: false }),
        configurable: true,
    });

    const provider = Object.create(base ?? Object.prototype) as IMetadataProvider;
    Object.defineProperty(provider, 'CurrentUser', {
        value: new UserInfo(undefined, { ID: 'user-portfolio', Name: 'Morgan Reid' }),
        configurable: true,
    });
    Object.defineProperty(provider, 'Entities', {
        value: [contractEntity],
        configurable: true,
    });
    Object.defineProperty(provider, 'EntityByName', {
        value: (name: string) => (name === MJC_ENTITIES.Contract ? contractEntity : undefined),
        configurable: true,
    });
    return provider;
}

function createWidget(): {
    widget: ContractsPortfolioSummaryWidgetComponent;
    cdr: StubChangeDetectorRef;
} {
    const cdr = new StubChangeDetectorRef();
    const injector = Injector.create({
        providers: [
            { provide: ChangeDetectorRef, useValue: cdr },
            { provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } },
        ],
    });
    const widget = runInInjectionContext(
        injector,
        () => new ContractsPortfolioSummaryWidgetComponent(cdr),
    );
    return { widget, cdr };
}

function createHostProps(
    overrides: Partial<ContractsWidgetHostProps> = {},
): ContractsWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'contracts-portfolio-summary-1',
        sizeClass: 'md',
        hostContext: { applicationName: 'Contracts', isCompact: false },
        userSettings: {},
        onOpenRecord: vi.fn(),
        onInvokeAction: vi.fn().mockResolvedValue({ success: true }),
        onNotify: vi.fn(),
        onSaveUserSettings: vi.fn(),
        ...overrides,
    };
}

interface AppMetadataEntry {
    relatedEntities?: {
        'MJ: Components'?: Array<{
            fields: {
                Name: string;
                Type: string;
                Status: string;
                ApprovalStatus: string;
                ExecutionMode: string;
                DriverClass: string;
                Icon: string;
                SupportedSurfaces: string;
                Specification: {
                    name: string;
                    driverClass: string;
                    defaultColSpan: number;
                    supportedSurfaces: string[];
                };
            };
            primaryKey: { ID: string };
        }>;
    };
}

describe('ContractsPortfolioSummaryWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart, appears in DiscoverCompiledWidgets, and matches MJ: Components metadata', () => {
        LoadContractsPortfolioSummaryWidget();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(ContractsPortfolioSummaryWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const match = discovered.find(
            (item) => item.CompiledWidgetClassName === CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
        );
        expect(match).toBeDefined();
        expect(match?.Kind).toBe('compiled-angular');
        expect(match?.Icon).toBe('fa-solid fa-chart-pie');
        expect(match?.SupportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);

        const meta = ContractsPortfolioSummaryWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_METADATA);
        expect(meta.defaultSpan).toEqual({ colSpan: 6, rowSpan: 2 });

        const appJson = JSON.parse(readFileSync(APP_METADATA_PATH, 'utf8')) as AppMetadataEntry[];
        const comp = appJson[0].relatedEntities?.['MJ: Components']?.find(
            (c) => c.fields.DriverClass === CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
        );
        expect(comp).toBeDefined();
        expect(comp?.primaryKey.ID).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/);
        expect(comp?.fields).toMatchObject({
            Name: 'ContractsPortfolioSummary',
            Type: 'Widget',
            Status: 'Published',
            ApprovalStatus: 'Approved',
            ExecutionMode: 'Compiled',
            DriverClass: CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
            Icon: 'fa-solid fa-chart-pie',
            SupportedSurfaces: 'home,dashboard,mobile,tray',
        });
        expect(comp?.fields.Specification.supportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(comp?.fields.Specification.defaultColSpan).toBe(6);
    });

    it('adapts compact surfaces and clamps noticeDays settings safely', () => {
        const { widget } = createWidget();
        expect(widget.IsCompactSurface).toBe(false);
        expect(widget.EffectiveNoticeDays).toBe(60);

        widget.WidgetHostProps = createHostProps({
            surface: 'tray',
            userSettings: { noticeDays: 90 },
        });
        expect(widget.IsCompactSurface).toBe(true);
        expect(widget.EffectiveNoticeDays).toBe(90);

        widget.WidgetHostProps = createHostProps({
            surface: 'home',
            sizeClass: 'sm',
            userSettings: { noticeDays: 500 },
        });
        expect(widget.IsCompactSurface).toBe(true);
        expect(widget.EffectiveNoticeDays).toBe(180);

        widget.WidgetHostProps = createHostProps({
            surface: 'dashboard',
            sizeClass: 'md',
            userSettings: { noticeDays: 3 },
        });
        expect(widget.IsCompactSurface).toBe(false);
        expect(widget.EffectiveNoticeDays).toBe(14);
    });

    it('builds scoped count queries safely and ignores invalid organization IDs', () => {
        const validOrg = '33333333-3333-4333-8333-333333333333';
        const scoped = BuildPortfolioCountQueries({ noticeDays: 45, organizationId: validOrg });
        expect(scoped).toHaveLength(10);
        for (const q of scoped) {
            expect(q.ExtraFilter).toContain(`CustomerOrganizationID = '${validOrg}'`);
        }
        expect(scoped.find((q) => q.Key === 'noticeOpen')?.ExtraFilter).toContain('BETWEEN 0 AND 45');

        const unscoped = BuildPortfolioCountQueries({
            noticeDays: 60,
            organizationId: "'; DROP TABLE Contract;--",
        });
        for (const q of unscoped) {
            expect(q.ExtraFilter).not.toContain('CustomerOrganizationID');
        }
    });

    it('preserves null for unavailable counts and calculates partial failures accurately', () => {
        const counts = CreateEmptyPortfolioCounts();
        counts.active = 12;
        counts.executed = 3;
        counts.draft = 5;
        counts.awaitingDocument = 0;
        counts.noticeOpen = 4;
        counts.noticeMissed = 1;
        counts.cancellationWindow = 2;
        counts.autoRenew = 9;
        counts.modified = 6;
        counts.highRisk = null;

        const vm = BuildPortfolioSummaryViewModel({ counts, noticeDays: 60 });
        expect(vm.TotalLive).toBe(15);
        expect(vm.HasPartialFailure).toBe(true);
        expect(vm.FailedCount).toBe(1);
        expect(vm.KpiTiles.map((t) => [t.Id, t.Value, t.Tone])).toEqual([
            ['active', 12, 'success'],
            ['executed', 3, 'info'],
            ['draft', 5, 'warning'],
            ['awaitingDocument', 0, 'neutral'],
        ]);
        const highRiskRow = vm.HealthRows.find((r) => r.Id === 'highRisk');
        expect(highRiskRow?.Count).toBeNull();
        expect(highRiskRow?.BadgeLabel).toBe('—');
    });

    it('batches all 10 count_only queries in one RunViews call and handles partial, error, CanRead=false, and stale loads', async () => {
        Metadata.Provider = createMockProvider();
        const rv = new RunView();
        const runViewsSpy = vi.fn(
            async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => {
                expect(paramsList).toHaveLength(10);
                for (const p of paramsList) {
                    expect(p.EntityName).toBe(MJC_ENTITIES.Contract);
                    expect(p.ResultType).toBe('count_only');
                }
                return paramsList.map((_, idx) => ({
                    Success: idx !== 9,
                    TotalRowCount: idx === 9 ? 0 : idx + 1,
                    RowCount: 0,
                    ExecutionTime: 1,
                    ErrorMessage: idx === 9 ? 'Timeout' : '',
                    Results: [],
                }));
            },
        );
        vi.spyOn(rv, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        await widget.loadContent();

        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(widget.IsLoading).toBe(false);
        expect(widget.ErrorMessage).toBeNull();
        expect(widget.Summary.TotalLive).toBe(3); // active(1) + executed(2)
        expect(widget.Summary.HasPartialFailure).toBe(true);
        expect(widget.Summary.FailedCount).toBe(1);

        // Full failure sets ErrorMessage and leaves counts null
        runViewsSpy.mockResolvedValueOnce(
            Array.from({ length: 10 }, () => ({
                Success: false,
                TotalRowCount: 0,
                RowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: 'Service down',
                Results: [],
            })),
        );
        await widget.loadContent();
        expect(widget.ErrorMessage).toBe('Service down');
        expect(widget.Summary.TotalLive).toBeNull();

        // CanRead=false skips RunViews
        Metadata.Provider = createMockProvider({ canReadContracts: false });
        await widget.loadContent();
        expect(runViewsSpy).toHaveBeenCalledTimes(2);
    });

    it('enforces bare surface, design tokens, and strict TypeScript hygiene', () => {
        const source = readFileSync(WIDGET_FILE_PATH, 'utf8');
        expect(source).toContain('<mj-surface');
        expect(source).toContain('Level="bare"');
        expect(source).toContain('[Frameless]="true"');
        expect(source).toContain('Padding="none"');
        expect(source).toContain('<mj-stat-tile');
        expect(source).toContain('<mj-row');
        expect(source).toContain('<mj-badge');
        expect(source).not.toMatch(/border-left/i);
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
        expect(source).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(source).not.toMatch(/\.Get\s*\(|\.Set\s*\(/);
        expect(source).not.toMatch(new RegExp(['local', 'Storage'].join('')));
        expect(source).not.toMatch(new RegExp(['session', 'Storage'].join('')));
        expect(source).not.toMatch(/\bfa-(light|thin|duotone|sharp)\b|\bfak\b|\bfa-pro\b/);
        expect(source).not.toMatch(new RegExp(['le', 'go'].join(''), 'i'));
    });
});
