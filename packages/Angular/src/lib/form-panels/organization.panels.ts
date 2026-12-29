/**
 * @fileoverview Agreements on Common's Organization form.
 *
 * Orders' pattern: `BaseFormPanel` on `MJ_BizApps_Common: Organizations`, `relatedEntity` so a baked
 * grid does not also mount, `mj-collapsible-panel` + `mj-explorer-entity-data-grid`, navigate via
 * the HOST form. Common is not modified. Contracts owns the FK (`CustomerOrganizationID`).
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { Component, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RegisterClassEx } from '@memberjunction/global';
import { BaseFormPanel, BaseFormsModule } from '@memberjunction/ng-base-forms';
import type { AfterDataLoadEventArgs } from '@memberjunction/ng-entity-viewer';
import type { BaseEntity, RunViewParams } from '@memberjunction/core';
import {
    MJCardComponent,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { MJC_ENTITIES, MJC_FOREIGN_ENTITIES } from '../data/entity-names';
import { MJCFkNavigateDirective } from '../directives/fk-navigate.directive';

const SECTION_KEY = 'agreements';

function readPrimaryKeyId(record: BaseEntity | null | undefined): string | null {
    if (!record) return null;
    const val = record.FirstPrimaryKey?.Value ?? record.PrimaryKey?.KeyValuePairs?.[0]?.Value;
    return val != null && String(val).trim().length > 0 ? String(val) : null;
}

@RegisterClassEx(BaseFormPanel, {
    key: 'form-panel:Organizations:related:Contracts',
    priority: 10,
    metadata: {
        entity: MJC_FOREIGN_ENTITIES.Organization,
        slot: 'after-related',
        sortKey: 68,
        relatedEntity: MJC_ENTITIES.Contract,
        relatedJoinField: 'CustomerOrganizationID',
        contributionKey: SECTION_KEY,
        inclusion: 'Primary',
    },
})
@Component({
    selector: 'mjc-organization-agreements-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    imports: [
        CommonModule,
        BaseFormsModule,
        MJCFkNavigateDirective,
        MJSurfaceComponent,
        MJCardComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJIconComponent,
    ],
    styles: [`
        mjc-organization-agreements-panel .mjc-related-surface {
            flex: 1 1 auto;
            min-height: 0;
            height: 100%;
        }
        mjc-organization-agreements-panel .mjc-related-surface > mj-explorer-entity-data-grid {
            flex: 1 1 auto;
            min-height: 0;
            height: 100%;
        }
        .mjc-related-empty-text {
            font-size: var(--mj-text-sm);
            color: var(--mj-text-muted);
        }
    `],
    template: `
        <mj-collapsible-panel
            SectionKey="agreements"
            SectionName="Agreements"
            Icon="fa-solid fa-file-contract"
            Variant="related-entity"
            [Form]="FormComponent"
            [FormContext]="FormContext"
            [DefaultExpanded]="false">
            <mj-surface class="mjc-related-surface" Level="bare" [Frameless]="true" Padding="none">
                @if (Record.IsSaved) {
                    <!-- mjcFkNavigate: the grid wrapper drops ForeignKeyClick (plans/WORKAROUNDS.md W-1, #136). -->
                    <mj-explorer-entity-data-grid mjcFkNavigate
                        [Params]="Params"
                        [NewRecordValues]="NewValues"
                        [AllowLoad]="FormComponent.IsSectionExpanded(SectionKey)"
                        [ShowToolbar]="true"
                        (Navigate)="FormComponent.OnFormNavigate($event)"
                        (FkNavigate)="FormComponent.OnFormNavigate($event)"
                        (AfterDataLoad)="OnDataLoad($event)">
                    </mj-explorer-entity-data-grid>
                } @else {
                    <mj-card Level="sunken" Elevation="none" Padding="sm" Gap="none">
                        <mj-row Density="xs">
                            <mj-icon mjRowLeading Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            <span mjRowContent class="mjc-related-empty-text">Save this organization to view linked agreements.</span>
                        </mj-row>
                    </mj-card>
                }
            </mj-surface>
        </mj-collapsible-panel>
    `,
})
export class MJCOrganizationAgreementsPanel extends BaseFormPanel<BaseEntity> {
    public readonly ContractEntity = MJC_ENTITIES.Contract;
    public readonly SectionKey = SECTION_KEY;
    public get Params(): RunViewParams | null {
        const id = readPrimaryKeyId(this.Record);
        if (!id) return null;
        return {
            EntityName: MJC_ENTITIES.Contract,
            ExtraFilter: `CustomerOrganizationID = '${id.replace(/'/g, "''")}'`,
            OrderBy: `CASE WHEN State IN ('Active','Executed') THEN 0 ELSE 1 END, EffectiveDate DESC`,
        };
    }
    public get NewValues(): Record<string, string> {
        const id = readPrimaryKeyId(this.Record);
        return id ? { CustomerOrganizationID: id } : {};
    }
    public OnDataLoad(event: AfterDataLoadEventArgs): void {
        this.FormComponent.SetSectionRowCount(SECTION_KEY, event.totalRowCount);
    }
}
