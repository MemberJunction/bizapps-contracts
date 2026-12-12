import '@angular/compiler';
import { readFileSync } from 'node:fs';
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
    BuildOverduePendingSignaturesFilter,
    BuildPendingSignaturesFilter,
    BuildPendingSignaturesSummary,
    CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
    CONTRACTS_PENDING_SIGNATURES_WIDGET_METADATA,
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    ContractsPendingSignaturesWidgetComponent,
    ContractsRenewalPipelineWidgetComponent,
    LoadContractsPendingSignaturesWidget,
    LoadMjBizappsContractsClient,
    PENDING_SIGNATURES_FIELDS,
    PENDING_SIGNATURES_ORDER,
    ResolvePendingSignatureStatus,
    type ContractsWidgetHostProps,
    type PendingSignatureRow,
} from '../../../public-api';

// Ensure tree-shaking retention anchors execute in test runtime.
LoadMjBizappsContractsClient();

const WIDGET_FILE_PATH = fileURLToPath(
    new URL('../contracts-pending-signatures-widget.component.ts', import.meta.url),
);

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
        value: new UserInfo(undefined, { ID: 'user-contracts-signer', Name: 'Marcus Vance' }),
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
    widget: ContractsPendingSignaturesWidgetComponent;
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
        () => new ContractsPendingSignaturesWidgetComponent(cdr),
    );
    return { widget, cdr, nav };
}

function createHostProps(
    overrides: Partial<ContractsWidgetHostProps> = {},
): ContractsWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'contracts-pending-signatures-1',
        sizeClass: 'sm',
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

function makePendingRow(
    overrides: Partial<PendingSignatureRow> & { ID: string },
): PendingSignatureRow {
    return {
        ContractNumber: 'ICF-2026-101',
        CustomerOrganization: 'Alpine Dairy Guild',
        Company: 'More Cheese Federation',
        ContractType: 'Master Services Agreement',
        PrimaryContactPerson: 'Claire Dubois',
        PrimaryContactPersonID: 'person-claire-1',
        State: 'Draft',
        EffectiveDate: '2026-12-03',
        EndDate: '2027-12-02',
        ExecutedDate: null,
        SigningProviderURL: 'https://app.pandadoc.com/s/icf-2026-101',
        IsAwaitingDocument: true,
        __mj_CreatedAt: '2026-11-20T12:00:00Z',
        ...overrides,
    };
}

const REFERENCE_TODAY = new Date('2026-11-29T12:00:00Z');

describe('ContractsPendingSignaturesWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart and resolves both widgets via ClassFactory and DiscoverCompiledWidgets', () => {
        LoadContractsPendingSignaturesWidget();

        const pendingReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'ContractsPendingSignaturesWidget',
        );
        expect(pendingReg).toBeDefined();
        expect(pendingReg?.SubClass).toBe(ContractsPendingSignaturesWidgetComponent);

        const renewalReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
        );
        expect(renewalReg).toBeDefined();
        expect(renewalReg?.SubClass).toBe(ContractsRenewalPipelineWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const pendingMeta = discovered.find(
            (item) => item.CompiledWidgetClassName === CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
        );
        const renewalMeta = discovered.find(
            (item) => item.CompiledWidgetClassName === CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
        );
        expect(pendingMeta).toBeDefined();
        expect(renewalMeta).toBeDefined();
        expect(pendingMeta?.Kind).toBe('compiled-angular');
        expect(pendingMeta?.Icon).toBe('fa-solid fa-file-signature');
        expect(pendingMeta?.SupportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
    });

    it('exposes complete WidgetDiscoveryMetadata matching S2-AC-1', () => {
        const meta = ContractsPendingSignaturesWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(CONTRACTS_PENDING_SIGNATURES_WIDGET_METADATA);
        expect(meta.id).toBe('ContractsPendingSignaturesWidget');
        expect(meta.title).toBe('Pending Signatures');
        expect(meta.description).toBeTruthy();
        expect(meta.category).toBe('Contracts');
        expect(meta.icon).toBe('fa-solid fa-file-signature');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('ContractsPendingSignaturesWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(meta.defaultSpan).toEqual({ colSpan: 4, rowSpan: 2 });
        expect(meta.sourceApp).toBe('Contracts');
    });

    it('implements WidgetHostProps and adapts compact layout for mobile and tray surfaces', () => {
        const { widget } = createWidget();
        const asHostProps: ContractsWidgetHostProps = widget;
        expect(asHostProps.componentRole).toBe('widget');

        // Dashboard md -> full layout
        widget.WidgetHostProps = createHostProps({
            surface: 'dashboard',
            sizeClass: 'md',
            hostContext: { isCompact: false },
            userSettings: { maxItems: 8, overdueDays: 21 },
        });
        expect(widget.surface).toBe('dashboard');
        expect(widget.IsCompactSurface).toBe(false);
        expect(widget.EffectiveMaxItems).toBe(8);
        expect(widget.EffectiveOverdueDays).toBe(21);

        // Tray -> compact layout
        widget.WidgetHostProps = createHostProps({
            surface: 'tray',
            sizeClass: 'md',
        });
        expect(widget.surface).toBe('tray');
        expect(widget.IsCompactSurface).toBe(true);

        // Mobile surface passed at runtime -> compact layout
        widget.WidgetHostProps = createHostProps({
            surface: 'mobile' as ContractsWidgetHostProps['surface'],
            sizeClass: 'md',
        });
        expect(widget.IsCompactSurface).toBe(true);

        // Home sm -> compact layout
        widget.WidgetHostProps = createHostProps({
            surface: 'home',
            sizeClass: 'sm',
        });
        expect(widget.IsCompactSurface).toBe(true);

        // Clamps out-of-range settings safely
        widget.WidgetHostProps = createHostProps({
            userSettings: { maxItems: 999, overdueDays: 0 },
        });
        expect(widget.EffectiveMaxItems).toBe(20);
        expect(widget.EffectiveOverdueDays).toBe(1);
    });

    it('handles zero, one, and many pending signature contracts with urgency sorting and overdue filtering', () => {
        // Zero pending
        const emptySummary = BuildPendingSignaturesSummary({
            rows: [
                makePendingRow({
                    ID: 'signed-1',
                    State: 'Active',
                    ExecutedDate: '2026-11-01',
                }),
                makePendingRow({
                    ID: 'expired-1',
                    State: 'Expired',
                    ExecutedDate: null,
                }),
                makePendingRow({
                    ID: 'no-paper-1',
                    State: 'Active',
                    IsAwaitingDocument: false,
                    SigningProviderURL: null,
                }),
            ],
            referenceDate: REFERENCE_TODAY,
        });
        expect(emptySummary.TotalCount).toBe(0);
        expect(emptySummary.OverdueCount).toBe(0);
        expect(emptySummary.VisibleItems).toEqual([]);

        // One pending (with no PrimaryContactPerson -> falls back to CustomerOrganization)
        const singleRow = makePendingRow({
            ID: 'pending-single',
            ContractNumber: 'ICF-2026-200',
            PrimaryContactPerson: null,
            CustomerOrganization: 'Cascadia Health Society',
            EffectiveDate: '2026-12-02',
            SigningProviderURL: null,
            IsAwaitingDocument: true,
        });
        const oneSummary = BuildPendingSignaturesSummary({
            rows: [singleRow],
            referenceDate: REFERENCE_TODAY,
        });
        expect(oneSummary.TotalCount).toBe(1);
        expect(oneSummary.OverdueCount).toBe(0);
        expect(oneSummary.DueSoonCount).toBe(1);
        expect(oneSummary.VisibleItems[0]).toMatchObject({
            ID: 'pending-single',
            SignerName: 'Cascadia Health Society',
            StatusLabel: 'Due in 3d',
            SecondaryBadgeLabel: 'Needs Paper',
            IsOverdue: false,
        });

        // Many pending across overdue, due-soon, and awaiting buckets
        const manyRows: PendingSignatureRow[] = [
            makePendingRow({
                ID: 'p-awaiting',
                PrimaryContactPerson: 'Elena Rostova',
                EffectiveDate: '2026-12-15',
            }),
            makePendingRow({
                ID: 'p-overdue-5',
                PrimaryContactPerson: 'Marcus Vance',
                EffectiveDate: '2026-11-24',
                State: 'Active',
            }),
            makePendingRow({
                ID: 'p-due-today',
                PrimaryContactPerson: 'Sophia Chen',
                EffectiveDate: '2026-11-29',
            }),
            makePendingRow({
                ID: 'p-overdue-1',
                PrimaryContactPerson: 'Liam Patel',
                EffectiveDate: '2026-11-28',
            }),
        ];

        const manySummary = BuildPendingSignaturesSummary({
            rows: manyRows,
            maxItems: 3,
            referenceDate: REFERENCE_TODAY,
        });
        expect(manySummary.TotalCount).toBe(4);
        expect(manySummary.OverdueCount).toBe(2);
        expect(manySummary.DueSoonCount).toBe(1);
        expect(manySummary.VisibleItems.map((i) => i.ID)).toEqual([
            'p-overdue-5',
            'p-overdue-1',
            'p-due-today',
        ]);

        // Overdue-only filter view
        const overdueOnlySummary = BuildPendingSignaturesSummary({
            rows: manyRows,
            maxItems: 6,
            overdueOnly: true,
            referenceDate: REFERENCE_TODAY,
        });
        expect(overdueOnlySummary.TotalCount).toBe(4);
        expect(overdueOnlySummary.OverdueCount).toBe(2);
        expect(overdueOnlySummary.VisibleItems.map((i) => i.SignerName)).toEqual([
            'Marcus Vance',
            'Liam Patel',
        ]);
    });

    it('enforces exact overdue boundaries for EffectiveDate and __mj_CreatedAt thresholds', () => {
        // EffectiveDate boundary relative to 2026-11-29
        const yesterday = ResolvePendingSignatureStatus(
            makePendingRow({ ID: 'eff-neg1', EffectiveDate: '2026-11-28' }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(yesterday).toMatchObject({
            Urgency: 'overdue',
            IsOverdue: true,
            OverdueByDays: 1,
            StatusLabel: '1d overdue',
            StatusTone: 'error',
        });

        const today = ResolvePendingSignatureStatus(
            makePendingRow({ ID: 'eff-0', EffectiveDate: '2026-11-29' }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(today).toMatchObject({
            Urgency: 'due-soon',
            IsOverdue: false,
            OverdueByDays: 0,
            StatusLabel: 'Due today',
            StatusTone: 'warning',
        });

        const sevenDaysAhead = ResolvePendingSignatureStatus(
            makePendingRow({ ID: 'eff-7', EffectiveDate: '2026-12-06' }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(sevenDaysAhead).toMatchObject({
            Urgency: 'due-soon',
            IsOverdue: false,
            StatusLabel: 'Due in 7d',
            StatusTone: 'warning',
        });

        const eightDaysAhead = ResolvePendingSignatureStatus(
            makePendingRow({ ID: 'eff-8', EffectiveDate: '2026-12-07' }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(eightDaysAhead).toMatchObject({
            Urgency: 'awaiting',
            IsOverdue: false,
            StatusLabel: 'Awaiting',
            StatusTone: 'info',
        });

        // Null EffectiveDate -> __mj_CreatedAt age boundary at overdueDays = 14
        const age13Days = ResolvePendingSignatureStatus(
            makePendingRow({
                ID: 'age-13',
                EffectiveDate: null,
                __mj_CreatedAt: '2026-11-16T08:00:00Z',
            }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(age13Days).toMatchObject({
            Urgency: 'awaiting',
            IsOverdue: false,
            StatusLabel: 'Waiting 13d',
            StatusTone: 'warning',
        });

        const age14Days = ResolvePendingSignatureStatus(
            makePendingRow({
                ID: 'age-14',
                EffectiveDate: null,
                __mj_CreatedAt: '2026-11-15T08:00:00Z',
            }),
            { referenceDate: REFERENCE_TODAY, overdueDays: 14 },
        );
        expect(age14Days).toMatchObject({
            Urgency: 'overdue',
            IsOverdue: true,
            OverdueByDays: 1,
            StatusLabel: 'Overdue',
            StatusTone: 'error',
        });
    });

    it('batches simple list and count_only queries in a single RunViews call and applies organization scoping', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;
        const orgId = '22222222-2222-4222-8222-222222222222';

        const fixtureRows: PendingSignatureRow[] = [
            makePendingRow({
                ID: '11111111-1111-4111-8111-111111111201',
                PrimaryContactPerson: 'Claire Dubois',
                EffectiveDate: '2026-11-25',
                State: 'Active',
            }),
            makePendingRow({
                ID: '11111111-1111-4111-8111-111111111202',
                PrimaryContactPerson: 'Noah Lindqvist',
                EffectiveDate: '2026-12-10',
                State: 'Draft',
            }),
        ];

        const runViewsSpy = vi.fn(
            async (paramsList: RunViewParams[]): Promise<RunViewResult<PendingSignatureRow>[]> => {
                expect(paramsList).toHaveLength(3);

                const [rowsQuery, totalQuery, overdueQuery] = paramsList;
                expect(rowsQuery.EntityName).toBe(MJC_ENTITIES.Contract);
                expect(rowsQuery.ResultType).toBe('simple');
                expect(rowsQuery.Fields).toEqual([...PENDING_SIGNATURES_FIELDS]);
                expect(rowsQuery.OrderBy).toBe(PENDING_SIGNATURES_ORDER);
                expect(rowsQuery.ExtraFilter).toBe(
                    BuildPendingSignaturesFilter({ organizationId: orgId }),
                );

                expect(totalQuery.EntityName).toBe(MJC_ENTITIES.Contract);
                expect(totalQuery.ResultType).toBe('count_only');
                expect(totalQuery.ExtraFilter).toBe(
                    BuildPendingSignaturesFilter({ organizationId: orgId }),
                );

                expect(overdueQuery.EntityName).toBe(MJC_ENTITIES.Contract);
                expect(overdueQuery.ResultType).toBe('count_only');
                expect(overdueQuery.ExtraFilter).toBe(
                    BuildOverduePendingSignaturesFilter({
                        organizationId: orgId,
                        overdueDays: 14,
                    }),
                );

                return [
                    {
                        Success: true,
                        TotalRowCount: fixtureRows.length,
                        RowCount: fixtureRows.length,
                        ExecutionTime: 3,
                        ErrorMessage: '',
                        Results: fixtureRows,
                    },
                    {
                        Success: true,
                        TotalRowCount: 12,
                        RowCount: 0,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        Results: [],
                    },
                    {
                        Success: true,
                        TotalRowCount: 4,
                        RowCount: 0,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        Results: [],
                    },
                ];
            },
        );

        const rv = new RunView();
        vi.spyOn(rv, 'RunViews').mockImplementation(runViewsSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        widget.hostContext = { organizationId: orgId };
        await widget.loadContent();

        expect(runViewsSpy).toHaveBeenCalledTimes(1);
        expect(widget.IsLoading).toBe(false);
        expect(widget.ErrorMessage).toBeNull();
        expect(widget.Summary.TotalCount).toBe(12);
        expect(widget.Summary.OverdueCount).toBe(4);
        expect(widget.Summary.VisibleItems).toHaveLength(2);

        widget.ToggleOverdueOnly();
        expect(widget.OverdueOnly).toBe(true);
        widget.SetOverdueOnly(false);
        expect(widget.OverdueOnly).toBe(false);
    });

    it('handles error, CanRead=false, stale-request cancellation, and OnOpenContract routing', async () => {
        Metadata.Provider = createMockProvider();
        const rv = new RunView();
        const runViewsSpy = vi
            .spyOn(rv, 'RunViews')
            .mockResolvedValueOnce([
                {
                    Success: false,
                    TotalRowCount: 0,
                    RowCount: 0,
                    ExecutionTime: 1,
                    ErrorMessage: 'Permission denied',
                    Results: [],
                },
            ]);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rv);

        const { widget } = createWidget();
        await widget.loadContent();
        expect(widget.ErrorMessage).toBe('Permission denied');
        expect(widget.Summary.TotalCount).toBe(0);

        // Permission denied skips RunViews completely
        Metadata.Provider = createMockProvider({ canReadContracts: false });
        await widget.loadContent();
        expect(runViewsSpy).toHaveBeenCalledTimes(1);

        // Stale-request cancellation
        Metadata.Provider = createMockProvider({ canReadContracts: true });
        let resolveSlow!: (val: RunViewResult<PendingSignatureRow>[]) => void;
        const slowPromise = new Promise<RunViewResult<PendingSignatureRow>[]>((resolve) => {
            resolveSlow = resolve;
        });
        runViewsSpy
            .mockImplementationOnce(() => slowPromise)
            .mockResolvedValueOnce([
                {
                    Success: true,
                    TotalRowCount: 1,
                    RowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                    Results: [makePendingRow({ ID: 'newer-row' })],
                },
            ]);

        const slowCall = widget.loadContent();
        await widget.loadContent();
        expect(widget.Summary.TotalCount).toBe(1);
        expect(widget.Summary.VisibleItems[0].ID).toBe('newer-row');

        resolveSlow([
            {
                Success: true,
                TotalRowCount: 2,
                RowCount: 2,
                ExecutionTime: 4,
                ErrorMessage: '',
                Results: [
                    makePendingRow({ ID: 'stale-1' }),
                    makePendingRow({ ID: 'stale-2' }),
                ],
            },
        ]);
        await slowCall;
        expect(widget.Summary.TotalCount).toBe(1);
        expect(widget.Summary.VisibleItems[0].ID).toBe('newer-row');

        // Upward open-record routing + NavigationService fallback
        const onOpenRecord = vi.fn();
        widget.WidgetHostProps = createHostProps({ onOpenRecord });
        widget.OnOpenContract('contract-sig-1');
        expect(onOpenRecord).toHaveBeenCalledWith({
            entityName: MJC_ENTITIES.Contract,
            primaryKey: [{ fieldName: 'ID', value: 'contract-sig-1' }],
            openMode: 'default',
        });

        const { widget: standalone, nav } = createWidget();
        standalone.OnOpenContract('contract-sig-2');
        expect(nav.OpenEntityRecord).toHaveBeenCalledTimes(1);
    });

    it('enforces S2-AC-2 ui-primitives-core composition and template/code hygiene', () => {
        const source = readFileSync(WIDGET_FILE_PATH, 'utf8');

        // Bare, frameless, padding-none outer mj-surface + ui-primitives-core components only
        expect(source).toContain('<mj-surface');
        expect(source).toContain('Level="bare"');
        expect(source).toContain('[Frameless]="true"');
        expect(source).toContain('Padding="none"');
        expect(source).toContain('<mj-stat-tile');
        expect(source).toContain('<mj-row');
        expect(source).toContain('<mj-badge');
        expect(source).toContain('<mj-icon');
        expect(source).not.toMatch(/border-left/i);

        // Zero forbidden tokens, storage, any casts, FA Pro icons, or forbidden wording
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
        expect(source).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(source).not.toMatch(new RegExp(['local', 'Storage'].join('')));
        expect(source).not.toMatch(new RegExp(['session', 'Storage'].join('')));
        expect(source).not.toMatch(/\bfa-(light|thin|duotone|sharp)\b|\bfak\b|\bfa-pro\b/);
        expect(source).not.toMatch(new RegExp(['le', 'go'].join(''), 'i'));
    });
});
