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
    BuildExpiringSoonFilter,
    BuildExpiringSoonItem,
    BuildExpiringSoonSummary,
    CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
    CONTRACTS_EXPIRING_SOON_WIDGET_METADATA,
    ContractsExpiringSoonWidgetComponent,
    EXPIRING_SOON_FIELDS,
    EXPIRING_SOON_ORDER,
    LoadContractsExpiringSoonWidget,
    LoadMjBizappsContractsClient,
    type ContractsWidgetHostProps,
} from '../../../public-api';

LoadMjBizappsContractsClient();

const WIDGET_FILE_PATH = fileURLToPath(
    new URL('../contracts-expiring-soon-widget.component.ts', import.meta.url),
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
        value: new UserInfo(undefined, { ID: 'user-expiring', Name: 'Jordan Brooks' }),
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
    widget: ContractsExpiringSoonWidgetComponent;
    nav: Partial<NavigationService>;
} {
    const cdr = new StubChangeDetectorRef();
    const nav: Partial<NavigationService> = { OpenEntityRecord: vi.fn() };
    const injector = Injector.create({
        providers: [
            { provide: ChangeDetectorRef, useValue: cdr },
            { provide: NavigationService, useValue: nav },
        ],
    });
    const widget = runInInjectionContext(
        injector,
        () => new ContractsExpiringSoonWidgetComponent(cdr),
    );
    return { widget, nav };
}

function createHostProps(
    overrides: Partial<ContractsWidgetHostProps> = {},
): ContractsWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'contracts-expiring-soon-1',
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

function makeRow(overrides: Partial<ContractWatchRow> & { ID: string }): ContractWatchRow {
    return {
        ContractNumber: 'CTR-2026-100',
        CustomerOrganization: 'Cascadia Health Society',
        Company: 'Northwind Operations',
        ContractType: 'Master Services Agreement',
        State: 'Active',
        EndDate: '2027-01-30',
        RenewalNoticeDeadline: '2026-12-30',
        DaysToEnd: 25,
        DaysUntilNoticeDeadline: 5,
        AutoRenew: false,
        HasModifications: false,
        IsAwaitingDocument: false,
        IsInCancellationWindow: false,
        AnnualIncreasePercent: 3,
        PredictedRenewalRiskBand: 'Low',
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
                    defaultColSpan: number;
                    supportedSurfaces: string[];
                };
            };
            primaryKey: { ID: string };
        }>;
    };
}

describe('ContractsExpiringSoonWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart, appears in DiscoverCompiledWidgets, and matches MJ: Components metadata', () => {
        LoadContractsExpiringSoonWidget();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(ContractsExpiringSoonWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const match = discovered.find(
            (item) => item.CompiledWidgetClassName === CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
        );
        expect(match).toBeDefined();
        expect(match?.Kind).toBe('compiled-angular');
        expect(match?.Icon).toBe('fa-solid fa-hourglass-half');
        expect(match?.SupportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'desktop-widget']);

        expect(ContractsExpiringSoonWidgetComponent.WidgetDiscoveryMetadata).toEqual(
            CONTRACTS_EXPIRING_SOON_WIDGET_METADATA,
        );

        const appJson = JSON.parse(readFileSync(APP_METADATA_PATH, 'utf8')) as AppMetadataEntry[];
        const comp = appJson[0].relatedEntities?.['MJ: Components']?.find(
            (c) => c.fields.DriverClass === CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
        );
        expect(comp).toBeDefined();
        expect(comp?.primaryKey.ID).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/);
        expect(comp?.fields).toMatchObject({
            Name: 'ContractsExpiringSoon',
            Type: 'Widget',
            Status: 'Published',
            ApprovalStatus: 'Approved',
            ExecutionMode: 'Compiled',
            DriverClass: CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
            Icon: 'fa-solid fa-hourglass-half',
            SupportedSurfaces: 'home,dashboard,mobile,desktop-widget',
        });
        expect(comp?.fields.Specification.supportedSurfaces).toEqual([
            'home',
            'dashboard',
            'mobile',
            'desktop-widget',
        ]);
        expect(comp?.fields.Specification.defaultColSpan).toBe(6);
    });

    it('classifies expiring rows, enforces window bounds, and filters by manual/auto/cancellation', () => {
        expect(BuildExpiringSoonItem(makeRow({ ID: 'draft', State: 'Draft', DaysToEnd: 5 }), 90)).toBeNull();
        expect(BuildExpiringSoonItem(makeRow({ ID: 'past', DaysToEnd: -1 }), 90)).toBeNull();
        expect(BuildExpiringSoonItem(makeRow({ ID: 'far', DaysToEnd: 91 }), 90)).toBeNull();
        expect(BuildExpiringSoonItem(makeRow({ ID: 'null-end', DaysToEnd: null }), 90)).toBeNull();

        const todayItem = BuildExpiringSoonItem(makeRow({ ID: 'today', DaysToEnd: 0 }), 90);
        expect(todayItem?.EndLabel).toBe('Ends today');
        expect(todayItem?.EndTone).toBe('error');

        const rows: ContractWatchRow[] = [
            makeRow({ ID: 'r1', ContractNumber: 'CTR-01', DaysToEnd: 10, AutoRenew: false, IsInCancellationWindow: true }),
            makeRow({ ID: 'r2', ContractNumber: 'CTR-02', DaysToEnd: 40, AutoRenew: true, PredictedRenewalRiskBand: 'High' }),
            makeRow({ ID: 'r3', ContractNumber: 'CTR-03', DaysToEnd: 75, AutoRenew: true, HasModifications: true }),
            makeRow({ ID: 'r4', ContractNumber: 'CTR-04', DaysToEnd: 120, AutoRenew: false }),
        ];

        const summary = BuildExpiringSoonSummary({ rows, windowDays: 90, maxItems: 6 });
        expect(summary.TotalCount).toBe(3);
        expect(summary.ManualCount).toBe(1);
        expect(summary.AutoRenewCount).toBe(2);
        expect(summary.CancellationCount).toBe(1);
        expect(summary.VisibleItems.map((i) => i.ID)).toEqual(['r1', 'r2', 'r3']);

        const manual = BuildExpiringSoonSummary({ rows, windowDays: 90, activeFilter: 'manual' });
        expect(manual.VisibleItems.map((i) => i.ID)).toEqual(['r1']);

        const cancel = BuildExpiringSoonSummary({ rows, windowDays: 90, activeFilter: 'cancellation' });
        expect(cancel.VisibleItems.map((i) => i.ID)).toEqual(['r1']);

        const auto = BuildExpiringSoonSummary({ rows, windowDays: 90, activeFilter: 'auto-renew' });
        expect(auto.VisibleItems.map((i) => i.ID)).toEqual(['r2', 'r3']);
    });

    it('batches simple list and count_only queries in one RunViews call and routes OnOpenContract', async () => {
        Metadata.Provider = createMockProvider();
        const orgId = '44444444-4444-4444-8444-444444444444';
        const rows = [
            makeRow({ ID: 'exp-1', DaysToEnd: 12, AutoRenew: false }),
            makeRow({ ID: 'exp-2', DaysToEnd: 55, AutoRenew: true }),
        ];

        const rv = new RunView();
        const runViewsSpy = vi.fn(
            async (paramsList: RunViewParams[]): Promise<RunViewResult<ContractWatchRow>[]> => {
                expect(paramsList).toHaveLength(2);
                expect(paramsList[0].EntityName).toBe(MJC_ENTITIES.Contract);
                expect(paramsList[0].ResultType).toBe('simple');
                expect(paramsList[0].Fields).toEqual([...EXPIRING_SOON_FIELDS]);
                expect(paramsList[0].OrderBy).toBe(EXPIRING_SOON_ORDER);
                expect(paramsList[0].ExtraFilter).toBe(
                    BuildExpiringSoonFilter({ windowDays: 90, organizationId: orgId }),
                );
                expect(paramsList[1].ResultType).toBe('count_only');
                return [
                    {
                        Success: true,
                        TotalRowCount: rows.length,
                        RowCount: rows.length,
                        ExecutionTime: 2,
                        ErrorMessage: '',
                        Results: rows,
                    },
                    {
                        Success: true,
                        TotalRowCount: 18,
                        RowCount: 0,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        Results: [],
                    },
                ];
            },
        );
        vi.spyOn(rv, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        widget.hostContext = { organizationId: orgId };
        await widget.loadContent();

        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(widget.Summary.TotalCount).toBe(18);
        expect(widget.Summary.VisibleItems).toHaveLength(2);

        widget.ToggleFilter('manual');
        expect(widget.ActiveFilter).toBe('manual');
        expect(widget.Summary.VisibleItems.map((i) => i.ID)).toEqual(['exp-1']);

        widget.ToggleFilter('manual');
        expect(widget.ActiveFilter).toBe('all');

        // Open record routing + fallback
        const onOpenRecord = vi.fn();
        widget.WidgetHostProps = createHostProps({ onOpenRecord });
        widget.OnOpenContract('exp-1');
        expect(onOpenRecord).toHaveBeenCalledWith({
            entityName: MJC_ENTITIES.Contract,
            primaryKey: [{ fieldName: 'ID', value: 'exp-1' }],
            openMode: 'default',
        });

        const { widget: standalone, nav } = createWidget();
        standalone.OnOpenContract('exp-2');
        expect(nav.OpenEntityRecord).toHaveBeenCalledTimes(1);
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
