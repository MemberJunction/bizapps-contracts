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
    BuildRecentModificationsSummary,
    BuildRecentModificationsWindowFilter,
    CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
    CONTRACTS_RECENT_MODIFICATIONS_WIDGET_METADATA,
    ContractsRecentModificationsWidgetComponent,
    LoadContractsRecentModificationsWidget,
    LoadMjBizappsContractsClient,
    RECENT_MODIFICATIONS_FIELDS,
    RECENT_MODIFICATIONS_ORDER,
    type ContractsWidgetHostProps,
    type RecentModificationRow,
} from '../../../public-api';

LoadMjBizappsContractsClient();

const WIDGET_FILE_PATH = fileURLToPath(
    new URL('../contracts-recent-modifications-widget.component.ts', import.meta.url),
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

function createMockProvider(options?: { canRead?: boolean }): IMetadataProvider {
    const canRead = options?.canRead ?? true;
    const base = Metadata.Provider;
    const modEntity = new EntityInfo({
        ID: 'E-MODS',
        Name: MJC_ENTITIES.ContractTemplateModification,
        SchemaName: '__mj_BizAppsContracts',
        BaseTable: 'ContractTemplateModification',
        BaseView: 'vwContractTemplateModifications',
    });
    Object.defineProperty(modEntity, 'GetUserPermisions', {
        value: () => ({ CanRead: canRead, CanCreate: false, CanUpdate: false, CanDelete: false }),
        configurable: true,
    });

    const provider = Object.create(base ?? Object.prototype) as IMetadataProvider;
    Object.defineProperty(provider, 'CurrentUser', {
        value: new UserInfo(undefined, { ID: 'user-legal', Name: 'Taylor Kim' }),
        configurable: true,
    });
    Object.defineProperty(provider, 'Entities', {
        value: [modEntity],
        configurable: true,
    });
    Object.defineProperty(provider, 'EntityByName', {
        value: (name: string) =>
            name === MJC_ENTITIES.ContractTemplateModification ? modEntity : undefined,
        configurable: true,
    });
    return provider;
}

function createWidget(): {
    widget: ContractsRecentModificationsWidgetComponent;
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
        () => new ContractsRecentModificationsWidgetComponent(cdr),
    );
    return { widget, nav };
}

function createHostProps(
    overrides: Partial<ContractsWidgetHostProps> = {},
): ContractsWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'contracts-recent-modifications-1',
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

function makeModRow(
    overrides: Partial<RecentModificationRow> & { ID: string },
): RecentModificationRow {
    return {
        ContractID: 'contract-1',
        Contract: 'CTR-2026-001',
        ContractTemplateProvisionID: 'prov-liability',
        ContractTemplateProvision: 'Limitation of Liability',
        __mj_CreatedAt: '2026-12-15T12:00:00Z',
        __mj_UpdatedAt: '2026-12-15T12:00:00Z',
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

describe('ContractsRecentModificationsWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart, appears in DiscoverCompiledWidgets, and matches MJ: Components metadata', () => {
        LoadContractsRecentModificationsWidget();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(ContractsRecentModificationsWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const match = discovered.find(
            (item) =>
                item.CompiledWidgetClassName === CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
        );
        expect(match).toBeDefined();
        expect(match?.Kind).toBe('compiled-angular');
        expect(match?.Icon).toBe('fa-solid fa-pen-to-square');
        expect(match?.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);

        expect(ContractsRecentModificationsWidgetComponent.WidgetDiscoveryMetadata).toEqual(
            CONTRACTS_RECENT_MODIFICATIONS_WIDGET_METADATA,
        );

        const appJson = JSON.parse(readFileSync(APP_METADATA_PATH, 'utf8')) as AppMetadataEntry[];
        const comp = appJson[0].relatedEntities?.['MJ: Components']?.find(
            (c) => c.fields.DriverClass === CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
        );
        expect(comp).toBeDefined();
        expect(comp?.primaryKey.ID).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/);
        expect(comp?.fields).toMatchObject({
            Name: 'ContractsRecentModifications',
            Type: 'Widget',
            Status: 'Published',
            ApprovalStatus: 'Approved',
            ExecutionMode: 'Compiled',
            DriverClass: CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
            Icon: 'fa-solid fa-pen-to-square',
            SupportedSurfaces: 'home,dashboard,desktop-widget',
        });
        expect(comp?.fields.Specification.supportedSurfaces).toEqual([
            'home',
            'dashboard',
            'desktop-widget',
        ]);
        expect(comp?.fields.Specification.defaultColSpan).toBe(6);
    });

    it('tallies top provisions, formats age labels, and filters by provision ID', () => {
        const refDate = new Date('2026-12-18T12:00:00Z');
        const rows: RecentModificationRow[] = [
            makeModRow({
                ID: 'm1',
                ContractTemplateProvisionID: 'p-indem',
                ContractTemplateProvision: 'Indemnification',
                __mj_CreatedAt: '2026-12-18T09:00:00Z',
            }),
            makeModRow({
                ID: 'm2',
                ContractTemplateProvisionID: 'p-indem',
                ContractTemplateProvision: 'Indemnification',
                __mj_CreatedAt: '2026-12-17T09:00:00Z',
            }),
            makeModRow({
                ID: 'm3',
                ContractTemplateProvisionID: 'p-pay',
                ContractTemplateProvision: 'Payment Terms',
                __mj_CreatedAt: '2026-11-01T09:00:00Z',
            }),
        ];

        const summary = BuildRecentModificationsSummary({
            rows,
            recentDays: 30,
            maxItems: 6,
            referenceDate: refDate,
        });
        expect(summary.TotalCount).toBe(3);
        expect(summary.RecentCount).toBe(2);
        expect(summary.TopProvisions.map((p) => [p.ProvisionID, p.Count])).toEqual([
            ['p-indem', 2],
            ['p-pay', 1],
        ]);
        expect(summary.VisibleItems.map((i) => i.AgeLabel)).toEqual(['Today', '1d ago', '47d ago']);

        const filtered = BuildRecentModificationsSummary({
            rows,
            activeProvisionId: 'p-pay',
            referenceDate: refDate,
        });
        expect(filtered.VisibleItems.map((i) => i.ID)).toEqual(['m3']);
    });

    it('batches narrow simple list and count_only queries in one RunViews call and skips ModificationText/Notes', async () => {
        expect(RECENT_MODIFICATIONS_FIELDS).not.toContain('ModificationText');
        expect(RECENT_MODIFICATIONS_FIELDS).not.toContain('Notes');

        Metadata.Provider = createMockProvider();
        const rows = [
            makeModRow({ ID: 'mod-1', ContractTemplateProvisionID: 'p1', ContractTemplateProvision: 'Liability' }),
            makeModRow({ ID: 'mod-2', ContractTemplateProvisionID: 'p2', ContractTemplateProvision: 'Termination' }),
        ];

        const rv = new RunView();
        const runViewsSpy = vi.fn(
            async (paramsList: RunViewParams[]): Promise<RunViewResult<RecentModificationRow>[]> => {
                expect(paramsList).toHaveLength(3);
                expect(paramsList[0].EntityName).toBe(MJC_ENTITIES.ContractTemplateModification);
                expect(paramsList[0].ResultType).toBe('simple');
                expect(paramsList[0].Fields).toEqual([...RECENT_MODIFICATIONS_FIELDS]);
                expect(paramsList[0].OrderBy).toBe(RECENT_MODIFICATIONS_ORDER);
                expect(paramsList[1].ResultType).toBe('count_only');
                expect(paramsList[2].ResultType).toBe('count_only');
                expect(paramsList[2].ExtraFilter).toBe(
                    BuildRecentModificationsWindowFilter({ recentDays: 30 }),
                );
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
                        TotalRowCount: 42,
                        RowCount: 0,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        Results: [],
                    },
                    {
                        Success: true,
                        TotalRowCount: 7,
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
        await widget.loadContent();

        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(widget.Summary.TotalCount).toBe(42);
        expect(widget.Summary.RecentCount).toBe(7);
        expect(widget.Summary.VisibleItems).toHaveLength(2);

        widget.ToggleProvision('p1');
        expect(widget.ActiveProvisionID).toBe('p1');
        expect(widget.Summary.VisibleItems.map((i) => i.ID)).toEqual(['mod-1']);

        widget.ClearProvisionFilter();
        expect(widget.ActiveProvisionID).toBeNull();

        // CanRead=false skips RunViews
        Metadata.Provider = createMockProvider({ canRead: false });
        await widget.loadContent();
        expect(runViewsSpy).toHaveBeenCalledTimes(1);

        // Open record routing + fallback
        const onOpenRecord = vi.fn();
        widget.WidgetHostProps = createHostProps({ onOpenRecord });
        widget.OnOpenModification('mod-1');
        expect(onOpenRecord).toHaveBeenCalledWith({
            entityName: MJC_ENTITIES.ContractTemplateModification,
            primaryKey: [{ fieldName: 'ID', value: 'mod-1' }],
            openMode: 'default',
        });

        const { widget: standalone, nav } = createWidget();
        standalone.OnOpenModification('mod-2');
        expect(nav.OpenEntityRecord).toHaveBeenCalledTimes(1);
    });

    it('enforces bare surface, design tokens, and strict TypeScript hygiene', () => {
        const source = readFileSync(WIDGET_FILE_PATH, 'utf8');
        expect(source).toContain('<mj-surface');
        expect(source).toContain('Level="bare"');
        expect(source).toContain('[Frameless]="true"');
        expect(source).toContain('Padding="none"');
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
