/**
 * Unit tests for `MJCContractOverviewPanel` (`contract-form.panels.ts`) covering
 * `@memberjunction/ui-primitives-core/angular` composition, ClassFactory registrations,
 * multi-status/zero/null edge cases, DOM label/field order preservation, and static hygiene gates.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, runInInjectionContext } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent, BaseFormPanel } from '@memberjunction/ng-base-forms';
import { ContractEntity, type ContractState } from '@mj-biz-apps/contracts-entities';

vi.mock('@mj-biz-apps/common-ng', () => ({
    PartyFieldComponent: class PartyFieldComponent {},
    RelatedChipsComponent: class RelatedChipsComponent {},
}));

import {
    LoadMjBizappsContractsClient,
    MJCContractOverviewPanel,
    mjBizAppsContractsContractFormComponent,
} from '../../public-api';

LoadMjBizappsContractsClient();

const CONTRACT_FORM_PANELS_PATH = fileURLToPath(new URL('./contract-form.panels.ts', import.meta.url));

function makeContractStub(overrides: Partial<ContractEntity> = {}): ContractEntity {
    const stub = Object.create(ContractEntity.prototype) as ContractEntity;
    const fields: Partial<ContractEntity> = {
        ID: '11111111-1111-4111-8111-111111111101',
        State: 'Active' as ContractState,
        ContractType: 'Master Agreement',
        CustomerOrganization: 'Cascadia Health Society',
        CustomerOrganizationID: 'org-cascadia',
        PrimaryContactPerson: 'Elena Vance',
        PrimaryContactPersonID: 'person-elena',
        Company: 'More Cheese Federation',
        ContractTemplate: 'ICF Master Exhibitor Agreement v2026.1',
        ExecutedDate: new Date('2026-01-10T00:00:00.000Z'),
        EffectiveDate: new Date('2026-01-15T00:00:00.000Z'),
        EndDate: new Date('2027-01-15T00:00:00.000Z'),
        TerminatedDate: null,
        DaysToEnd: 47,
        RenewalNoticeDeadline: new Date('2026-11-16T00:00:00.000Z'),
        DaysUntilNoticeDeadline: 14,
        RenewalNoticeDays: 60,
        CancellationWindowDays: 30,
        AnnualIncreasePercent: 5,
        AutoRenew: true,
        HasModifications: true,
        IsAwaitingDocument: true,
        IsInCancellationWindow: false,
        CreatingEntity: null,
        CreatingRecordID: null,
        IsSaved: true,
        ...overrides,
    };
    for (const [key, value] of Object.entries(fields)) {
        Object.defineProperty(stub, key, { value, writable: true, configurable: true });
    }
    return stub;
}

class StubChangeDetectorRef extends ChangeDetectorRef {
    public readonly markForCheck = vi.fn();
    public readonly detectChanges = vi.fn();
    public readonly detach = vi.fn();
    public readonly reattach = vi.fn();
    public readonly checkNoChanges = vi.fn();
}

function createOverviewPanel(record: ContractEntity): {
    panel: MJCContractOverviewPanel;
    navigateSpy: ReturnType<typeof vi.fn>;
} {
    const navigateSpy = vi.fn();
    const injector = Injector.create({
        providers: [{ provide: ChangeDetectorRef, useValue: new StubChangeDetectorRef() }],
    });
    const panel = runInInjectionContext(injector, () => new MJCContractOverviewPanel());
    panel.Record = record;
    const form = Object.create(BaseFormComponent.prototype) as BaseFormComponent;
    Object.defineProperty(form, 'OnFormNavigate', { value: navigateSpy, configurable: true });
    panel.FormComponent = form;
    return { panel, navigateSpy };
}

describe('MJCContractOverviewPanel', () => {
    it('retains BaseFormComponent and BaseFormPanel registrations in MJGlobal.Instance.ClassFactory', () => {
        const formReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseFormComponent,
            'MJ_BizApps_Contracts: Contracts',
        );
        expect(formReg?.SubClass).toBe(mjBizAppsContractsContractFormComponent);

        const reg = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseFormPanel).find(
            (r) => r.SubClass === MJCContractOverviewPanel,
        );
        expect(reg).toBeDefined();
        expect(reg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Contracts: Contracts',
            slot: 'after-fields',
            sortKey: 200,
            contributionKey: 'overview',
            inclusion: 'Primary',
        });
    });

    it('renders health warnings, KPI tones, and zero/null numeric edges accurately', () => {
        const { panel, navigateSpy } = createOverviewPanel(makeContractStub());
        expect(panel.State).toBe('Active');
        expect(panel.ToPrimitiveTone(panel.StateTone)).toBe('success');
        expect(panel.EndClock).toBe('47 days');
        expect(panel.ToPrimitiveTone(panel.EndTone)).toBe('warning');
        expect(panel.NoticeClock).toBe('14d');
        expect(panel.ToPrimitiveTone(panel.NoticeTone)).toBe('warning');
        expect(panel.Health).toEqual([
            'Executed agreement not uploaded and marked.',
            'Term ends in 47 days.',
            'Renewal notice due by Nov 16, 2026.',
            'Standard agreement was modified.',
        ]);
        expect(panel.Health).toHaveLength(4);
        expect(panel.NextMove).toBe(
            'Upload the signed agreement and mark it as the executed agreement in the Executed agreement section.',
        );

        const ev = Object.create(Event.prototype) as MouseEvent;
        Object.defineProperties(ev, {
            preventDefault: { value: vi.fn(), configurable: true },
            ctrlKey: { value: false, configurable: true },
            metaKey: { value: false, configurable: true },
        });
        panel.OpenContact(ev);
        expect(navigateSpy).toHaveBeenCalledWith(
            expect.objectContaining({ EntityName: 'MJ_BizApps_Common: People' }),
        );

        // Zero days and zero percent are valid negotiated figures, not missing values.
        const zeroPanel = createOverviewPanel(
            makeContractStub({
                State: 'Executed',
                DaysToEnd: 240,
                DaysUntilNoticeDeadline: 0,
                RenewalNoticeDays: 0,
                CancellationWindowDays: 0,
                AnnualIncreasePercent: 0,
                AutoRenew: false,
                HasModifications: false,
                IsAwaitingDocument: false,
                CreatingEntity: 'MJ_BizApps_Sales: Deals',
                CreatingRecordID: 'deal-1',
            }),
        ).panel;
        expect(zeroPanel.DaysLabel(0)).toBe('0 days');
        expect(zeroPanel.DaysLabel(null)).toBe('—');
        expect(zeroPanel.IncreaseLabel).toBe('0%');
        expect(zeroPanel.NoticeClock).toBe('Today');
        expect(zeroPanel.HasSource).toBe(true);
        expect(zeroPanel.CanOpenSource).toBe(true);

        // Null dates and null numeric fields
        const emptyPanel = createOverviewPanel(
            makeContractStub({
                State: 'Draft',
                ContractType: null,
                CustomerOrganization: null,
                CustomerOrganizationID: undefined,
                PrimaryContactPerson: null,
                PrimaryContactPersonID: null,
                Company: null,
                ContractTemplate: null,
                ExecutedDate: null,
                EffectiveDate: null,
                EndDate: null,
                DaysToEnd: null,
                RenewalNoticeDeadline: null,
                DaysUntilNoticeDeadline: null,
                RenewalNoticeDays: null,
                CancellationWindowDays: null,
                AnnualIncreasePercent: null,
                AutoRenew: false,
                HasModifications: false,
                IsAwaitingDocument: false,
                IsSaved: false,
            }),
        ).panel;
        expect(emptyPanel.EndClock).toBe('Undated');
        expect(emptyPanel.NoticeClock).toBe('None');
        expect(emptyPanel.IncreaseLabel).toBe('—');
        expect(emptyPanel.Health).toEqual([]);
        expect(emptyPanel.NextMove).toBeNull();
    });

    it('composes ui-primitives-core inside bare/frameless/padding-none mj-surface with preserved label order', () => {
        const src = readFileSync(CONTRACT_FORM_PANELS_PATH, 'utf8');
        const overviewBlock = src.slice(
            src.indexOf("selector: 'mjc-contract-overview-panel'"),
            src.indexOf('export class MJCContractOverviewPanel'),
        );

        expect(src).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(overviewBlock).toContain('<mj-surface class="mjc-ov" Level="bare" [Frameless]="true" Padding="none">');
        expect(overviewBlock).toContain('<mj-stat-tile');
        expect(overviewBlock).toContain('<mj-card');
        expect(overviewBlock).toContain('<mj-row');
        expect(overviewBlock).toContain('<mj-icon');

        // Exact KPI & fact label order preserved
        const orderedLabels = [
            'Label="State"',
            'Label="Term ends"',
            'Label="Notice"',
            'Label="Auto-renew"',
            'Parties',
            '>Customer<',
            '>Contact<',
            '>Company<',
            '>Agreement<',
            'Obligation',
            '>Executed<',
            '>Effective<',
            '>Notice we owe<',
            '>Cancel window<',
            '>Annual increase<',
            '>Created from<',
            'Next step',
        ];
        let cursor = -1;
        for (const token of orderedLabels) {
            const idx = overviewBlock.indexOf(token);
            expect(idx, `Missing or out-of-order token ${token}`).toBeGreaterThan(cursor);
            cursor = idx;
        }

        const cleaned = overviewBlock.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        expect(cleaned).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(cleaned).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(cleaned).not.toMatch(/border-left\s*:/);
        expect(cleaned).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
    });
});
