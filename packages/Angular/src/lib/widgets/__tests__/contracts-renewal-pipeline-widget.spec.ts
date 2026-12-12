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
import type { ContractWatchRow } from '../../data/dashboard-primitives';
import { MJC_ENTITIES } from '../../data/entity-names';
import {
    BuildRenewalPipelineFilter,
    BuildRenewalPipelineSummary,
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_METADATA,
    ContractsRenewalPipelineWidgetComponent,
    LoadContractsRenewalPipelineWidget,
    LoadMjBizappsContractsClient,
    RENEWAL_PIPELINE_FIELDS,
    ResolveRenewalPipelineStage,
    type ContractsWidgetHostProps,
} from '../../../public-api';

// Ensure tree-shaking retention anchors execute in test runtime.
LoadMjBizappsContractsClient();

const WIDGET_FILE_PATH = fileURLToPath(
    new URL('../contracts-renewal-pipeline-widget.component.ts', import.meta.url),
);
const REPO_ROOT = fileURLToPath(new URL('../../../../../../', import.meta.url));
const ROOT_PACKAGE_JSON_PATH = join(REPO_ROOT, 'package.json');
const ANGULAR_PACKAGE_JSON_PATH = join(REPO_ROOT, 'packages/Angular/package.json');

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
        value: new UserInfo(undefined, { ID: 'user-contracts-mgr', Name: 'Claire Dubois' }),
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

function createWidget(navMock?: Partial<NavigationService>): {
    widget: ContractsRenewalPipelineWidgetComponent;
    cdr: StubChangeDetectorRef;
    nav: Partial<NavigationService>;
} {
    const cdr = new StubChangeDetectorRef();
    const nav: Partial<NavigationService> = navMock ?? {
        OpenEntityRecord: vi.fn(),
    };
    const injector = Injector.create({
        providers: [
            { provide: ChangeDetectorRef, useValue: cdr },
            { provide: NavigationService, useValue: nav },
        ],
    });
    const widget = runInInjectionContext(
        injector,
        () => new ContractsRenewalPipelineWidgetComponent(cdr),
    );
    return { widget, cdr, nav };
}

function createHostProps(
    overrides: Partial<ContractsWidgetHostProps> = {},
): ContractsWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'contracts-renewal-pipeline-1',
        sizeClass: 'md',
        hostContext: {
            applicationName: 'Contracts',
            isCompact: false,
        },
        userSettings: {},
        onOpenRecord: vi.fn(),
        onInvokeAction: vi.fn().mockResolvedValue({ success: true }),
        onNotify: vi.fn(),
        onSaveUserSettings: vi.fn(),
        ...overrides,
    };
}

function makeContractRow(overrides: Partial<ContractWatchRow> & { ID: string }): ContractWatchRow {
    return {
        ContractNumber: 'ICF-2026-001',
        CustomerOrganization: 'Cascadia Health Society',
        Company: 'More Cheese Federation',
        ContractType: 'Master Services Agreement',
        State: 'Active',
        EndDate: '2027-02-01',
        RenewalNoticeDeadline: '2026-12-15',
        DaysToEnd: 64,
        DaysUntilNoticeDeadline: 16,
        AutoRenew: true,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 3,
        PredictedRenewalRiskBand: 'Low',
        ...overrides,
    };
}

const MULTI_STAGE_FIXTURES: readonly ContractWatchRow[] = [
    makeContractRow({
        ID: '11111111-1111-4111-8111-111111111101',
        ContractNumber: 'ICF-MSA-2026-001',
        CustomerOrganization: 'Alpine Dairy Guild',
        DaysUntilNoticeDeadline: -7,
        DaysToEnd: 35,
        IsAwaitingDocument: true,
        PredictedRenewalRiskBand: 'High',
    }),
    makeContractRow({
        ID: '11111111-1111-4111-8111-111111111102',
        ContractNumber: 'SAAS-2026-019',
        CustomerOrganization: 'Northwind Cloud Platform',
        DaysUntilNoticeDeadline: 12,
        DaysToEnd: 55,
        HasModifications: true,
        PredictedRenewalRiskBand: 'Medium',
    }),
    makeContractRow({
        ID: '11111111-1111-4111-8111-111111111103',
        ContractNumber: 'FIN-2026-044',
        CustomerOrganization: 'Meridian Credit Union',
        DaysUntilNoticeDeadline: 45,
        DaysToEnd: 75,
        IsInCancellationWindow: true,
    }),
    makeContractRow({
        ID: '11111111-1111-4111-8111-111111111104',
        ContractNumber: 'HLTH-2026-092',
        CustomerOrganization: 'Cascadia Health Society',
        State: 'Executed',
        DaysUntilNoticeDeadline: null,
        DaysToEnd: 105,
        AutoRenew: true,
    }),
];

describe('ContractsRenewalPipelineWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart and appears in DiscoverCompiledWidgets', () => {
        LoadContractsRenewalPipelineWidget();

        const registration = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'ContractsRenewalPipelineWidget',
        );
        expect(registration).toBeDefined();
        expect(registration?.SubClass).toBe(ContractsRenewalPipelineWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const match = discovered.find(
            (item) => item.CompiledWidgetClassName === CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
        );
        expect(match).toBeDefined();
        expect(match?.Kind).toBe('compiled-angular');
        expect(match?.Icon).toBe('fa-solid fa-file-contract');
        expect(match?.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
    });

    it('exposes complete WidgetDiscoveryMetadata matching S1-AC-1', () => {
        const meta = ContractsRenewalPipelineWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(CONTRACTS_RENEWAL_PIPELINE_WIDGET_METADATA);
        expect(meta.id).toBe('ContractsRenewalPipelineWidget');
        expect(meta.title).toBeTruthy();
        expect(meta.description).toBeTruthy();
        expect(meta.category).toBe('Contracts');
        expect(meta.icon).toBe('fa-solid fa-file-contract');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('ContractsRenewalPipelineWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.defaultSpan).toEqual({ colSpan: 6, rowSpan: 2 });
        expect(meta.sourceApp).toBe('Contracts');
    });

    it('implements WidgetHostProps and adapts compact surfaces across home, dashboard, and desktop-widget', () => {
        const { widget } = createWidget();
        const asHostProps: ContractsWidgetHostProps = widget;
        expect(asHostProps.componentRole).toBe('widget');
        expect(widget.IsCompactSurface).toBe(false);

        widget.WidgetHostProps = createHostProps({
            surface: 'desktop-widget',
            sizeClass: 'md',
            userSettings: { maxItems: 4, horizonDays: 90 },
        });
        expect(widget.surface).toBe('desktop-widget');
        expect(widget.IsCompactSurface).toBe(true);
        expect(widget.EffectiveMaxItems).toBe(4);
        expect(widget.EffectiveHorizonDays).toBe(90);

        widget.WidgetHostProps = createHostProps({
            surface: 'home',
            sizeClass: 'sm',
        });
        expect(widget.surface).toBe('home');
        expect(widget.IsCompactSurface).toBe(true);

        widget.WidgetHostProps = createHostProps({
            surface: 'dashboard',
            sizeClass: 'md',
            hostContext: { isCompact: false },
        });
        expect(widget.IsCompactSurface).toBe(false);
    });

    it('classifies renewal boundary stage counts accurately at -1, 0, 30, 31, 60, 61, 120, and 121 days', () => {
        const boundaryRows: ContractWatchRow[] = [
            makeContractRow({ ID: 'b-neg1', DaysUntilNoticeDeadline: -1, DaysToEnd: 25 }),
            makeContractRow({ ID: 'b-0', DaysUntilNoticeDeadline: 0, DaysToEnd: 90 }),
            makeContractRow({ ID: 'b-30', DaysUntilNoticeDeadline: 30, DaysToEnd: 90 }),
            makeContractRow({ ID: 'b-31', DaysUntilNoticeDeadline: 31, DaysToEnd: 90 }),
            makeContractRow({ ID: 'b-60', DaysUntilNoticeDeadline: 60, DaysToEnd: 90 }),
            makeContractRow({ ID: 'b-61', DaysUntilNoticeDeadline: 61, DaysToEnd: 90 }),
            makeContractRow({ ID: 'b-120', DaysUntilNoticeDeadline: 120, DaysToEnd: 150 }),
            makeContractRow({ ID: 'b-121', DaysUntilNoticeDeadline: 121, DaysToEnd: 150 }),
            makeContractRow({ ID: 'b-end-fallback', DaysUntilNoticeDeadline: null, DaysToEnd: 45 }),
            makeContractRow({ ID: 'b-expired-end', DaysUntilNoticeDeadline: null, DaysToEnd: -2 }),
            makeContractRow({ ID: 'b-draft', State: 'Draft', DaysUntilNoticeDeadline: 5, DaysToEnd: 20 }),
            makeContractRow({ ID: 'b-expired', State: 'Expired', DaysUntilNoticeDeadline: -5, DaysToEnd: -5 }),
        ];

        expect(ResolveRenewalPipelineStage(boundaryRows[0])?.StageId).toBe('notice-missed');
        expect(ResolveRenewalPipelineStage(boundaryRows[1])?.StageId).toBe('due-30');
        expect(ResolveRenewalPipelineStage(boundaryRows[2])?.StageId).toBe('due-30');
        expect(ResolveRenewalPipelineStage(boundaryRows[3])?.StageId).toBe('due-60');
        expect(ResolveRenewalPipelineStage(boundaryRows[4])?.StageId).toBe('due-60');
        expect(ResolveRenewalPipelineStage(boundaryRows[5])?.StageId).toBe('due-120');
        expect(ResolveRenewalPipelineStage(boundaryRows[6])?.StageId).toBe('due-120');
        expect(ResolveRenewalPipelineStage(boundaryRows[7])).toBeNull();
        expect(ResolveRenewalPipelineStage(boundaryRows[8])?.StageId).toBe('due-60');
        expect(ResolveRenewalPipelineStage(boundaryRows[9])).toBeNull();
        expect(ResolveRenewalPipelineStage(boundaryRows[10])).toBeNull();
        expect(ResolveRenewalPipelineStage(boundaryRows[11])).toBeNull();

        const summary = BuildRenewalPipelineSummary({
            rows: boundaryRows,
            horizonDays: 120,
            maxItems: 20,
        });
        expect(summary.TotalCount).toBe(8);
        expect(summary.Stages.map((s) => [s.Id, s.Count])).toEqual([
            ['notice-missed', 1],
            ['due-30', 2],
            ['due-60', 3],
            ['due-120', 2],
        ]);
        expect(summary.AllItems[0].Row.ID).toBe('b-neg1');

        // Increasing horizon to 180 includes the 121-day boundary row.
        const wider = BuildRenewalPipelineSummary({
            rows: boundaryRows,
            horizonDays: 180,
            maxItems: 20,
        });
        expect(wider.Stages.find((s) => s.Id === 'due-120')?.Count).toBe(3);
    });

    it('loads populated data in a single batched RunViews call with ResultType simple and filters stages interactively', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;

        const runViewsSpy = vi.fn(
            async (paramsList: RunViewParams[]): Promise<RunViewResult<ContractWatchRow>[]> => {
                expect(paramsList).toHaveLength(1);
                const query = paramsList[0];
                expect(query.EntityName).toBe(MJC_ENTITIES.Contract);
                expect(query.ResultType).toBe('simple');
                expect(query.Fields).toEqual([...RENEWAL_PIPELINE_FIELDS]);
                expect(query.ExtraFilter).toBe(
                    BuildRenewalPipelineFilter({
                        horizonDays: 120,
                        organizationId: '22222222-2222-4222-8222-222222222222',
                    }),
                );
                return [
                    {
                        Success: true,
                        TotalRowCount: MULTI_STAGE_FIXTURES.length,
                        RowCount: MULTI_STAGE_FIXTURES.length,
                        ExecutionTime: 4,
                        ErrorMessage: '',
                        Results: [...MULTI_STAGE_FIXTURES],
                    },
                ];
            },
        );

        const rv = new RunView();
        vi.spyOn(rv, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        widget.hostContext = {
            organizationId: '22222222-2222-4222-8222-222222222222',
        };

        await widget.loadContent();

        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(widget.IsLoading).toBe(false);
        expect(widget.ErrorMessage).toBeNull();
        expect(widget.Summary.TotalCount).toBe(4);
        expect(widget.Summary.Stages.map((s) => s.Count)).toEqual([1, 1, 1, 1]);
        expect(widget.Summary.VisibleItems).toHaveLength(4);

        // Toggle stage filter interactively, then toggle again to clear.
        widget.ToggleStage('due-30');
        expect(widget.ActiveStage).toBe('due-30');
        expect(widget.ActiveStageLabel).toBe('0–30 Days');
        expect(widget.Summary.VisibleItems.map((i) => i.Row.ID)).toEqual([
            '11111111-1111-4111-8111-111111111102',
        ]);

        widget.ToggleStage('due-30');
        expect(widget.ActiveStage).toBeNull();
        expect(widget.ActiveStageLabel).toBeNull();
        expect(widget.Summary.VisibleItems).toHaveLength(4);
    });

    it('handles loading, empty, error, stale-request cancellation, and CanRead=false states cleanly', async () => {
        Metadata.Provider = createMockProvider();

        // 1. Loading state while deferred RunViews promise is in flight
        let resolveFirst!: (val: RunViewResult<ContractWatchRow>[]) => void;
        const firstPromise = new Promise<RunViewResult<ContractWatchRow>[]>((resolve) => {
            resolveFirst = resolve;
        });

        const rv = new RunView();
        const runViewsSpy = vi
            .spyOn(rv, 'RunViews')
            .mockImplementationOnce(() => firstPromise)
            // 2. Empty state
            .mockResolvedValueOnce([
                {
                    Success: true,
                    TotalRowCount: 0,
                    RowCount: 0,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [],
                },
            ])
            // 3. Error state
            .mockResolvedValueOnce([
                {
                    Success: false,
                    TotalRowCount: 0,
                    RowCount: 0,
                    ExecutionTime: 1,
                    ErrorMessage: 'GraphQL timeout',
                    Results: [],
                },
            ]);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        const pendingLoad = widget.loadContent();
        expect(widget.IsLoading).toBe(true);
        expect(widget.Summary.TotalCount).toBe(0);

        resolveFirst([
            {
                Success: true,
                TotalRowCount: 1,
                RowCount: 1,
                ExecutionTime: 2,
                ErrorMessage: '',
                Results: [MULTI_STAGE_FIXTURES[0]],
            },
        ]);
        await pendingLoad;
        expect(widget.IsLoading).toBe(false);
        expect(widget.Summary.TotalCount).toBe(1);

        // Empty state
        await widget.loadContent();
        expect(widget.IsLoading).toBe(false);
        expect(widget.ErrorMessage).toBeNull();
        expect(widget.Summary.TotalCount).toBe(0);
        expect(widget.Summary.VisibleItems).toEqual([]);

        // Error state
        await widget.loadContent();
        expect(widget.IsLoading).toBe(false);
        expect(widget.ErrorMessage).toBe('GraphQL timeout');
        expect(widget.Summary.TotalCount).toBe(0);
        expect(widget.Summary.VisibleItems).toEqual([]);

        // Permission denied state skips RunViews completely
        Metadata.Provider = createMockProvider({ canReadContracts: false });
        await widget.loadContent();
        expect(runViewsSpy).toHaveBeenCalledTimes(3);
        expect(widget.Summary.TotalCount).toBe(0);

        // Stale-request sequence cancellation: slower earlier load must not overwrite newer load
        Metadata.Provider = createMockProvider({ canReadContracts: true });
        let resolveSlow!: (val: RunViewResult<ContractWatchRow>[]) => void;
        const slowPromise = new Promise<RunViewResult<ContractWatchRow>[]>((resolve) => {
            resolveSlow = resolve;
        });
        runViewsSpy
            .mockImplementationOnce(() => slowPromise)
            .mockResolvedValueOnce([
                {
                    Success: true,
                    TotalRowCount: 2,
                    RowCount: 2,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [MULTI_STAGE_FIXTURES[1], MULTI_STAGE_FIXTURES[2]],
                },
            ]);

        const slowCall = widget.loadContent();
        await widget.loadContent();
        expect(widget.Summary.TotalCount).toBe(2);

        resolveSlow([
            {
                Success: true,
                TotalRowCount: 1,
                RowCount: 1,
                ExecutionTime: 5,
                ErrorMessage: '',
                Results: [MULTI_STAGE_FIXTURES[0]],
            },
        ]);
        await slowCall;
        expect(widget.Summary.TotalCount).toBe(2);
    });

    it('routes OnOpenContract intents via WidgetHostProps.onOpenRecord and NavigationService fallback', () => {
        const { widget, nav } = createWidget();
        const onOpenRecord = vi.fn();
        widget.WidgetHostProps = createHostProps({ onOpenRecord });

        widget.OnOpenContract('contract-123');
        expect(onOpenRecord).toHaveBeenCalledWith({
            entityName: MJC_ENTITIES.Contract,
            primaryKey: [{ fieldName: 'ID', value: 'contract-123' }],
            openMode: 'default',
        });

        const { widget: standaloneWidget, nav: standaloneNav } = createWidget();
        standaloneWidget.OnOpenContract('contract-456');
        expect(standaloneNav.OpenEntityRecord).toHaveBeenCalledTimes(1);
    });

    it('enforces S1-AC-3 template & code hygiene and S1-AC-2 package dependency rules', () => {
        const source = readFileSync(WIDGET_FILE_PATH, 'utf8');

        // S1-AC-3: bare, frameless, padding-none outer mj-surface + ui-primitives-core components only
        expect(source).toContain('<mj-surface');
        expect(source).toContain('Level="bare"');
        expect(source).toContain('[Frameless]="true"');
        expect(source).toContain('Padding="none"');
        expect(source).toContain('<mj-stat-tile');
        expect(source).toContain('<mj-badge');
        expect(source).toContain('<mj-row');
        expect(source).not.toMatch(/border-left/i);

        // Zero forbidden tokens, storage, any casts, FA Pro icons, or forbidden wording
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
        expect(source).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(source).not.toMatch(new RegExp(['local', 'Storage'].join('')));
        expect(source).not.toMatch(new RegExp(['session', 'Storage'].join('')));
        expect(source).not.toMatch(/\bfa-(light|thin|duotone|sharp)\b|\bfak\b|\bfa-pro\b/);
        expect(source).not.toMatch(new RegExp(['le', 'go'].join(''), 'i'));

        // S1-AC-2: both @memberjunction deps declared at ^6.3.0-edge.1 and no exact 21.1.3 @angular/* devDependencies
        const rootPkg = JSON.parse(readFileSync(ROOT_PACKAGE_JSON_PATH, 'utf8')) as {
            devDependencies?: Record<string, string>;
        };
        const ngPkg = JSON.parse(readFileSync(ANGULAR_PACKAGE_JSON_PATH, 'utf8')) as {
            peerDependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
        };

        expect(ngPkg.peerDependencies?.['@memberjunction/ng-dashboard-viewer']).toMatch(/^>=6\.3\.0.*<6\.4\.0$/);
        expect(ngPkg.peerDependencies?.['@memberjunction/ui-primitives-core']).toMatch(/^>=6\.3\.0.*<6\.4\.0$/);

        for (const deps of [rootPkg.devDependencies ?? {}, ngPkg.devDependencies ?? {}]) {
            for (const [name, version] of Object.entries(deps)) {
                if (name.startsWith('@angular/')) {
                    expect(version, `${name} must not be pinned to exact 21.1.3`).not.toBe('21.1.3');
                }
            }
        }
    });
});
