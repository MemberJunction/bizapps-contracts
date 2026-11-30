/**
 * Unit tests for `MJCContractHeroPanel` and `MJCContractLineagePanel` (`contract.panels.ts`)
 * covering `@memberjunction/ui-primitives-core/angular` composition, ClassFactory registrations,
 * multi-status/null/zero edge cases, label/field order preservation, and static hygiene gates.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, runInInjectionContext } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Metadata, RunView, type IMetadataProvider, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { UserInfoEngine } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent, BaseFormPanel } from '@memberjunction/ng-base-forms';
import { ContractEntity, type ContractState } from '@mj-biz-apps/contracts-entities';

vi.mock('@mj-biz-apps/common-ng', () => ({
    PartyFieldComponent: class PartyFieldComponent {},
    RelatedChipsComponent: class RelatedChipsComponent {},
}));

import {
    LoadMjBizappsContractsClient,
    MJCContractHeroPanel,
    MJCContractLineagePanel,
    mjBizAppsContractsContractFormComponent,
} from '../../public-api';

LoadMjBizappsContractsClient();

const CONTRACT_PANELS_PATH = fileURLToPath(new URL('./contract.panels.ts', import.meta.url));

class StubChangeDetectorRef extends ChangeDetectorRef {
    public readonly markForCheck = vi.fn();
    public readonly detectChanges = vi.fn();
    public readonly detach = vi.fn();
    public readonly reattach = vi.fn();
    public readonly checkNoChanges = vi.fn();
}

function makeContractStub(overrides: Partial<ContractEntity> = {}): ContractEntity {
    const stub = Object.create(ContractEntity.prototype) as ContractEntity;
    const fields: Partial<ContractEntity> = {
        ID: '11111111-1111-4111-8111-111111111101',
        ContractNumber: 'ICF-MSA-2026-001',
        Description: 'International Cheese Federation Annual Exhibitor Master Agreement',
        State: 'Active' as ContractState,
        ContractType: 'Master Agreement',
        CustomerOrganization: 'Cascadia Health Society',
        CustomerOrganizationID: 'org-cascadia',
        Company: 'More Cheese Federation',
        PrimaryContactPerson: 'Elena Vance',
        PrimaryContactPersonID: 'person-elena',
        ContractTemplate: 'ICF Master Exhibitor Agreement v2026.1',
        ExecutedDate: new Date('2026-01-10T00:00:00.000Z'),
        EffectiveDate: new Date('2026-01-15T00:00:00.000Z'),
        EndDate: new Date('2027-01-15T00:00:00.000Z'),
        DaysToEnd: 47,
        HasModifications: true,
        IsAwaitingDocument: true,
        CreatingEntityID: null,
        CreatingRecordID: null,
        ParentContract: null,
        ParentContractID: null,
        IsSaved: true,
        ...overrides,
    };
    for (const [key, value] of Object.entries(fields)) {
        Object.defineProperty(stub, key, { value, writable: true, configurable: true });
    }
    return stub;
}

function makeFormStub(provider?: IMetadataProvider): {
    form: BaseFormComponent;
    navigateSpy: ReturnType<typeof vi.fn>;
} {
    const navigateSpy = vi.fn();
    const form = Object.create(BaseFormComponent.prototype) as BaseFormComponent;
    Object.defineProperties(form, {
        ProviderToUse: { value: provider ?? Metadata.Provider, configurable: true },
        EditMode: { value: false, configurable: true },
        OnFormNavigate: { value: navigateSpy, configurable: true },
    });
    return { form, navigateSpy };
}

function createHeroPanel(record: ContractEntity, provider?: IMetadataProvider): {
    panel: MJCContractHeroPanel;
    navigateSpy: ReturnType<typeof vi.fn>;
} {
    const { form, navigateSpy } = makeFormStub(provider);
    const panel = new MJCContractHeroPanel();
    panel.Record = record;
    panel.FormComponent = form;
    return { panel, navigateSpy };
}

function createLineagePanel(record: ContractEntity, provider?: IMetadataProvider): {
    panel: MJCContractLineagePanel;
    cdrStub: StubChangeDetectorRef;
    navigateSpy: ReturnType<typeof vi.fn>;
} {
    const cdrStub = new StubChangeDetectorRef();
    const { form, navigateSpy } = makeFormStub(provider);
    const injector = Injector.create({
        providers: [{ provide: ChangeDetectorRef, useValue: cdrStub }],
    });
    const panel = runInInjectionContext(injector, () => new MJCContractLineagePanel());
    panel.Record = record;
    panel.FormComponent = form;
    return { panel, cdrStub, navigateSpy };
}

describe('MJCContractHeroPanel & MJCContractLineagePanel', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('retains BaseFormComponent and BaseFormPanel ClassFactory registrations with exact slot and sortKey metadata', () => {
        const formReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseFormComponent,
            'MJ_BizApps_Contracts: Contracts',
        );
        expect(formReg).toBeDefined();
        expect(formReg?.SubClass).toBe(mjBizAppsContractsContractFormComponent);

        const panels = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseFormPanel);
        const heroReg = panels.find((r) => r.SubClass === MJCContractHeroPanel);
        const lineageReg = panels.find((r) => r.SubClass === MJCContractLineagePanel);

        expect(heroReg).toBeDefined();
        expect(heroReg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Contracts: Contracts',
            slot: 'before-fields',
            sortKey: 100,
            contributionKey: 'header',
        });

        expect(lineageReg).toBeDefined();
        expect(lineageReg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Contracts: Contracts',
            slot: 'after-related',
            sortKey: 65,
            contributionKey: 'lineage',
            relatedEntity: 'MJ_BizApps_Contracts: Contracts',
            relatedJoinField: 'ParentContractID',
        });
    });

    it('maps multi-status Contract records to semantic badge tones, countdown text, and navigation events', () => {
        const active = makeContractStub();
        const { panel: activeHero, navigateSpy } = createHeroPanel(active);

        expect(activeHero.Title).toBe('International Cheese Federation Annual Exhibitor Master Agreement');
        expect(activeHero.State).toBe('Active');
        expect(activeHero.StateBadgeTone).toBe('success');
        expect(activeHero.StatusTone).toBe('success');
        expect(activeHero.EndsInText).toBe('in 47 days');
        expect(activeHero.IsAwaitingDocument).toBe(true);

        const mouseEvent = Object.create(Event.prototype) as MouseEvent;
        Object.defineProperties(mouseEvent, {
            preventDefault: { value: vi.fn(), configurable: true },
            ctrlKey: { value: false, configurable: true },
            metaKey: { value: true, configurable: true },
        });
        activeHero.OpenCustomer(mouseEvent);
        expect(navigateSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                Kind: 'record',
                EntityName: 'MJ_BizApps_Common: Organizations',
                OpenInNewTab: true,
            }),
        );

        const executed = createHeroPanel(makeContractStub({ State: 'Executed', DaysToEnd: 0 })).panel;
        expect(executed.StateBadgeTone).toBe('info');
        expect(executed.EndsInText).toBe('ends today');

        const terminated = createHeroPanel(makeContractStub({ State: 'Terminated', DaysToEnd: -12 })).panel;
        expect(terminated.StateBadgeTone).toBe('error');
        expect(terminated.StatusTone).toBe('warning');
        expect(terminated.EndsInText).toBe('ended 12 days ago');

        const draft = createHeroPanel(
            makeContractStub({
                ContractNumber: null,
                Description: '   ',
                State: 'Draft',
                ContractType: null,
                ExecutedDate: null,
                EffectiveDate: null,
                EndDate: null,
                DaysToEnd: null,
                HasModifications: false,
                IsAwaitingDocument: false,
            }),
        ).panel;
        expect(draft.Title).toBe('New contract');
        expect(draft.StateBadgeTone).toBe('neutral');
        expect(draft.EndsInText).toBe('');
        expect(draft.DateText(null)).toBe('—');
    });

    it('persists hero collapse state via UserInfoEngine.Instance', () => {
        const engine = UserInfoEngine.Instance;
        vi.spyOn(engine, 'GetSetting').mockReturnValue('true');
        const setSettingDebounced = vi.spyOn(engine, 'SetSettingDebounced').mockImplementation(() => {});

        const { panel } = createHeroPanel(makeContractStub());
        panel.ngOnInit();
        expect(panel.Collapsed).toBe(true);

        panel.ToggleCollapsed();
        expect(panel.Collapsed).toBe(false);
        expect(setSettingDebounced).toHaveBeenCalledWith('mj.identityHeader.collapsed.contract', 'false');
    });

    it('loads MJCContractLineagePanel child count with ResultType count_only and handles zero/empty states', async () => {
        const rvInstance = new RunView();
        const runViewSpy = vi.fn(async (params: RunViewParams): Promise<RunViewResult> => {
            expect(params.ResultType).toBe('count_only');
            return { Success: true, TotalRowCount: 0, RowCount: 0, ExecutionTime: 1, ErrorMessage: '', Results: [] };
        });
        vi.spyOn(rvInstance, 'RunView').mockImplementation(runViewSpy);
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue(rvInstance);

        const { panel, cdrStub } = createLineagePanel(makeContractStub({ ParentContract: 'ICF-MSA-2025-000' }));
        expect(panel.ParentName).toBe('ICF-MSA-2025-000');
        expect(panel.Count).toBeUndefined();

        await vi.waitFor(() => expect(cdrStub.detectChanges).toHaveBeenCalled());
        expect(panel.ChildCount).toBe(0);
        expect(panel.HasChildren).toBe(false);
        expect(panel.Count).toBeUndefined();
    });

    it('composes ui-primitives-core inside bare/frameless/padding-none mj-surface with preserved label order and clean static hygiene', () => {
        const src = readFileSync(CONTRACT_PANELS_PATH, 'utf8');
        const heroTemplate = src.slice(
            src.indexOf("selector: 'mjc-contract-hero-panel'"),
            src.indexOf('export class MJCContractHeroPanel'),
        );
        const lineageTemplate = src.slice(
            src.indexOf("selector: 'mjc-contract-lineage-panel'"),
            src.indexOf('export class MJCContractLineagePanel'),
        );

        expect(src).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(heroTemplate).toContain('<mj-surface class="mjc-hero-surface" Level="bare" [Frameless]="true" Padding="none">');
        expect(heroTemplate).toContain('<mj-card class="mjc-hero"');
        expect(heroTemplate).toContain('<mj-badge');
        expect(heroTemplate).toContain('<mj-metric');
        expect(heroTemplate).toContain('<mj-row');
        expect(heroTemplate).toContain('<mj-icon');

        // Exact hero stat label order preserved (Company precedes Customer for hero-parties-and-copy baseline)
        const labels = ['Company', 'Customer', 'Contact', 'Executed', 'Effective', 'Term ends', 'Agreement'];
        let prevIdx = -1;
        for (const label of labels) {
            const metricIdx = heroTemplate.indexOf(`Label="${label}"`);
            const statLabelIdx = heroTemplate.indexOf(`class="mjc-hero__stat-label">${label}<`);
            const candidates = [metricIdx, statLabelIdx].filter((i) => i !== -1);
            const idx = candidates.length > 0 ? Math.min(...candidates) : -1;
            expect(idx, `Missing hero stat label "${label}"`).toBeGreaterThan(prevIdx);
            prevIdx = idx;
        }

        expect(lineageTemplate).toContain('<mj-surface class="mjc-lineage-surface"');
        expect(lineageTemplate).toContain('Level="bare" [Frameless]="true" Padding="none"');
        expect(lineageTemplate).toContain('<mj-card');
        expect(lineageTemplate).toContain('<mj-row');
        expect(lineageTemplate).toContain('<mj-icon');

        // Static hygiene gates on contract.panels.ts
        const cleaned = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        expect(cleaned).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(cleaned).not.toMatch(/as\s+unknown\s+as\s+Record</);
        expect(cleaned).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(cleaned).not.toMatch(new RegExp('local' + 'Storage|session' + 'Storage'));
        expect(cleaned).not.toMatch(/border-left\s*:/);
        expect(cleaned).not.toMatch(/Icon="fa\s/);
    });
});
