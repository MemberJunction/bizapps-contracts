/**
 * Unit tests for `MJCContractTypeDefaultsPanel` (`contract-type.panels.ts`) covering
 * `@memberjunction/ui-primitives-core/angular` composition, ClassFactory registrations,
 * three-state `DefaultAutoRenew` behavior, field order, and static hygiene gates.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent, BaseFormPanel } from '@memberjunction/ng-base-forms';
import { ContractTypeEntity } from '@mj-biz-apps/contracts-entities';

vi.mock('@mj-biz-apps/common-ng', () => ({
    PartyFieldComponent: class PartyFieldComponent {},
    RelatedChipsComponent: class RelatedChipsComponent {},
}));

import {
    LoadMjBizappsContractsClient,
    MJCContractTypeDefaultsPanel,
    mjBizAppsContractsContractTypeFormComponent,
} from '../../public-api';

LoadMjBizappsContractsClient();

const CONTRACT_TYPE_PANELS_PATH = fileURLToPath(new URL('./contract-type.panels.ts', import.meta.url));

function makeContractTypeStub(overrides: Partial<ContractTypeEntity> = {}): ContractTypeEntity {
    const stub = Object.create(ContractTypeEntity.prototype) as ContractTypeEntity;
    const fields: Partial<ContractTypeEntity> = {
        ID: 'ct-msa',
        Name: 'Master Agreement',
        DefaultAutoRenew: true,
        DefaultRenewalNoticeDays: 60,
        DefaultCancellationWindowDays: 30,
        DefaultAnnualIncreasePercent: 3.5,
        ...overrides,
    };
    for (const [key, value] of Object.entries(fields)) {
        Object.defineProperty(stub, key, { value, writable: true, configurable: true });
    }
    return stub;
}

describe('MJCContractTypeDefaultsPanel', () => {
    it('retains BaseFormComponent and BaseFormPanel ClassFactory registrations for Contract Types', () => {
        const formReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseFormComponent,
            'MJ_BizApps_Contracts: Contract Types',
        );
        expect(formReg?.SubClass).toBe(mjBizAppsContractsContractTypeFormComponent);

        const reg = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseFormPanel).find(
            (r) => r.SubClass === MJCContractTypeDefaultsPanel,
        );
        expect(reg).toBeDefined();
        expect(reg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Contracts: Contract Types',
            slot: 'after-fields',
            sortKey: 80,
            contributionKey: 'defaultContractTerms',
            replacesSectionKey: 'defaultContractTerms',
        });
    });

    it('handles all three DefaultAutoRenew states (true, false, null) and tone mapping', () => {
        const panel = new MJCContractTypeDefaultsPanel();
        panel.Record = makeContractTypeStub({ DefaultAutoRenew: true });
        expect(panel.AutoRenewOption).toBe('yes');
        expect(panel.AutoRenewLabel).toContain('Yes');
        expect(panel.AutoRenewTone).toBe('success');

        panel.OnAutoRenewChange('no');
        expect(panel.Record.DefaultAutoRenew).toBe(false);
        expect(panel.AutoRenewOption).toBe('no');
        expect(panel.AutoRenewTone).toBe('neutral');

        panel.OnAutoRenewChange('none');
        expect(panel.Record.DefaultAutoRenew).toBeNull();
        expect(panel.AutoRenewOption).toBe('none');
        expect(panel.AutoRenewLabel).toContain('No default');
        expect(panel.AutoRenewTone).toBe('info');
    });

    it('composes bare/frameless/padding-none mj-surface with mj-row and mj-badge and FA6 Free Solid icon', () => {
        const src = readFileSync(CONTRACT_TYPE_PANELS_PATH, 'utf8');
        expect(src).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(src).toContain('<mj-surface Level="bare" [Frameless]="true" Padding="none">');
        expect(src).toContain('<mj-row');
        expect(src).toContain('<mj-badge');
        expect(src).toContain('Icon="fa-solid fa-sliders"');
        expect(src).not.toContain('Icon="fa ');

        const orderedFields = [
            'Default Auto Renew',
            'FieldName="DefaultRenewalNoticeDays"',
            'FieldName="DefaultCancellationWindowDays"',
            'FieldName="DefaultAnnualIncreasePercent"',
        ];
        let cursor = -1;
        for (const f of orderedFields) {
            const idx = src.indexOf(f);
            expect(idx, `Missing or out-of-order field ${f}`).toBeGreaterThan(cursor);
            cursor = idx;
        }
    });
});
