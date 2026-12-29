/**
 * Unit tests for `MJCOrganizationAgreementsPanel` (`organization.panels.ts`) covering
 * `@memberjunction/ui-primitives-core/angular` composition, ClassFactory registrations,
 * saved/unsaved Organization state handling, and static hygiene gates.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { BaseEntity, CompositeKey } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent, BaseFormPanel } from '@memberjunction/ng-base-forms';
import type { AfterDataLoadEventArgs } from '@memberjunction/ng-entity-viewer';

vi.mock('@mj-biz-apps/common-ng', () => ({
    PartyFieldComponent: class PartyFieldComponent {},
    RelatedChipsComponent: class RelatedChipsComponent {},
}));

import { LoadMjBizappsContractsClient, MJCOrganizationAgreementsPanel } from '../../public-api';

LoadMjBizappsContractsClient();

const ORG_PANELS_PATH = fileURLToPath(new URL('./organization.panels.ts', import.meta.url));

function makeOrgStub(id: string | null, isSaved: boolean): BaseEntity {
    const stub = Object.create(BaseEntity.prototype) as BaseEntity;
    Object.defineProperties(stub, {
        IsSaved: { value: isSaved, configurable: true },
        FirstPrimaryKey: { value: id ? { Name: 'ID', Value: id } : null, configurable: true },
        PrimaryKey: { value: id ? CompositeKey.FromID(id) : new CompositeKey(), configurable: true },
    });
    return stub;
}

describe('MJCOrganizationAgreementsPanel', () => {
    it('retains BaseFormPanel registration on MJ_BizApps_Common: Organizations', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseFormPanel).find(
            (r) => r.SubClass === MJCOrganizationAgreementsPanel,
        );
        expect(reg).toBeDefined();
        expect(reg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Common: Organizations',
            slot: 'after-related',
            sortKey: 68,
            relatedEntity: 'MJ_BizApps_Contracts: Contracts',
            relatedJoinField: 'CustomerOrganizationID',
            contributionKey: 'agreements',
            inclusion: 'Primary',
        });
    });

    it('builds CustomerOrganizationID Params/NewValues for saved records and handles unsaved/zero rows cleanly', () => {
        const setCount = vi.fn();
        const panel = new MJCOrganizationAgreementsPanel();
        const form = Object.create(BaseFormComponent.prototype) as BaseFormComponent;
        Object.defineProperty(form, 'SetSectionRowCount', { value: setCount, configurable: true });
        panel.FormComponent = form;

        panel.Record = makeOrgStub("org-'cascadia'", true);
        expect(panel.Params).toEqual({
            EntityName: 'MJ_BizApps_Contracts: Contracts',
            ExtraFilter: "CustomerOrganizationID = 'org-''cascadia'''",
            OrderBy: "CASE WHEN State IN ('Active','Executed') THEN 0 ELSE 1 END, EffectiveDate DESC",
        });
        expect(panel.NewValues).toEqual({ CustomerOrganizationID: "org-'cascadia'" });

        panel.OnDataLoad({ totalRowCount: 0 } as AfterDataLoadEventArgs);
        expect(setCount).toHaveBeenCalledWith('agreements', 0);

        panel.Record = makeOrgStub(null, false);
        expect(panel.Params).toBeNull();
        expect(panel.NewValues).toEqual({});
    });

    it('composes bare/frameless/padding-none mj-surface with empty-state primitives and zero .Get()/.Set()', () => {
        const src = readFileSync(ORG_PANELS_PATH, 'utf8');
        expect(src).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(src).toContain('<mj-surface class="mjc-related-surface" Level="bare" [Frameless]="true" Padding="none">');
        expect(src).toContain('<mj-card');
        expect(src).toContain('<mj-row');
        expect(src).toContain('<mj-icon');
        expect(src).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(src).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
    });
});
