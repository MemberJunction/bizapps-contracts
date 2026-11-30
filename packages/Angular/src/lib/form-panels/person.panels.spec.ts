/**
 * Unit tests for `MJCPersonAgreementsPanel` (`person.panels.ts`) covering
 * `@memberjunction/ui-primitives-core/angular` composition, ClassFactory registrations,
 * saved/unsaved Person state handling, and static hygiene gates.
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

import { LoadMjBizappsContractsClient, MJCPersonAgreementsPanel } from '../../public-api';

LoadMjBizappsContractsClient();

const PERSON_PANELS_PATH = fileURLToPath(new URL('./person.panels.ts', import.meta.url));

function makePersonStub(id: string | null, isSaved: boolean): BaseEntity {
    const stub = Object.create(BaseEntity.prototype) as BaseEntity;
    Object.defineProperties(stub, {
        IsSaved: { value: isSaved, configurable: true },
        FirstPrimaryKey: { value: id ? { Name: 'ID', Value: id } : null, configurable: true },
        PrimaryKey: { value: id ? CompositeKey.FromID(id) : new CompositeKey(), configurable: true },
    });
    return stub;
}

describe('MJCPersonAgreementsPanel', () => {
    it('retains BaseFormPanel registration on MJ_BizApps_Common: People', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseFormPanel).find(
            (r) => r.SubClass === MJCPersonAgreementsPanel,
        );
        expect(reg).toBeDefined();
        expect(reg?.Metadata).toMatchObject({
            entity: 'MJ_BizApps_Common: People',
            slot: 'after-related',
            sortKey: 68,
            relatedEntity: 'MJ_BizApps_Contracts: Contracts',
            relatedJoinField: 'PrimaryContactPersonID',
            contributionKey: 'agreements',
            inclusion: 'Primary',
        });
    });

    it('builds PrimaryContactPersonID Params/NewValues for saved records and handles unsaved/zero rows cleanly', () => {
        const setCount = vi.fn();
        const panel = new MJCPersonAgreementsPanel();
        const form = Object.create(BaseFormComponent.prototype) as BaseFormComponent;
        Object.defineProperty(form, 'SetSectionRowCount', { value: setCount, configurable: true });
        panel.FormComponent = form;

        panel.Record = makePersonStub("person-'elena'", true);
        expect(panel.Params).toEqual({
            EntityName: 'MJ_BizApps_Contracts: Contracts',
            ExtraFilter: "PrimaryContactPersonID = 'person-''elena'''",
        });
        expect(panel.NewValues).toEqual({ PrimaryContactPersonID: "person-'elena'" });

        panel.OnDataLoad({ totalRowCount: 0 } as AfterDataLoadEventArgs);
        expect(setCount).toHaveBeenCalledWith('agreements', 0);

        panel.Record = makePersonStub(null, false);
        expect(panel.Params).toBeNull();
        expect(panel.NewValues).toEqual({});
    });

    it('composes bare/frameless/padding-none mj-surface with empty-state primitives and zero .Get()/.Set()', () => {
        const src = readFileSync(PERSON_PANELS_PATH, 'utf8');
        expect(src).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(src).toContain('<mj-surface class="mjc-related-surface" Level="bare" [Frameless]="true" Padding="none">');
        expect(src).toContain('<mj-card');
        expect(src).toContain('<mj-row');
        expect(src).toContain('<mj-icon');
        expect(src).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(src).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
    });
});
