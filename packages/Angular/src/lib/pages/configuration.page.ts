/**
 * @fileoverview Configuration — the small vocabularies every contract inherits (item 6).
 *
 * MOSTLY FREE, AND THAT IS THE DESIGN. The generated entity forms already cover creating and editing a
 * contract type or a template type; what was missing was a place to FIND them. So these pages are
 * grids over the generated base views plus one sentence of context each — no custom form, no bespoke
 * editor. Item 6's "done" is "confirm each generated form opens clean", not "build CRUD".
 *
 * The sentences matter more than they look. `RequiresExecutedDocument` is the only rule column in the
 * whole app, and a business user retiring a type by flipping `Status` needs to know old contracts keep
 * resolving. Neither fact is visible from a grid of columns.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationService } from '@memberjunction/ng-shared';
import type { CompositeKey } from '@memberjunction/core';
import type { RunViewParams } from '@memberjunction/core';
import { BaseFormsModule } from '@memberjunction/ng-base-forms';
import {
    MJCardBodyDirective,
    MJCardComponent,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { MJC_ENTITIES } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';
import { MJCFkNavigateDirective } from '../directives/fk-navigate.directive';

const CONFIG_PAGE_IMPORTS = [
    CommonModule,
    BaseFormsModule,
    MJCFkNavigateDirective,
    MJSurfaceComponent,
    MJSurfaceBodyDirective,
    MJCardComponent,
    MJCardBodyDirective,
] as const;

/** Shared skeleton: one intro sentence, one stock grid. */
@Component({ template: '' })
abstract class MJCConfigPageBase implements OnInit {
    protected readonly cdr = inject(ChangeDetectorRef);
    protected readonly navigation = inject(NavigationService);
    public Params: RunViewParams | null = null;

    /**
     * Toolbar affordances that actually work, and one that does not.
     *
     * ⚠ `showFilterToggle` IS A NO-OP, and this comment used to claim the opposite. It is declared on
     * `GridToolbarConfig` (`grid-types.ts:249`) and documented in the entity-viewer README, and it is
     * **read nowhere in MJ** — no template branch renders a filter button. Three sibling hooks are dead
     * the same way: the `AllowColumnFilters` input stores `_allowColumnFilters` and nothing reads it,
     * `_filterState` is declared and never touched, and `defaultColDef.filter` is hardcoded `false`, so
     * AG Grid's per-column filters are off with no input to turn them on. It is left set to `true` here
     * because it costs nothing and is the flag to keep passing if MJ ever wires it up.
     *
     * So the ONLY filtering this page has beyond the pills is `showSearch` — which sets AG Grid's
     * `quickFilterText`, a client-side substring match over the rows already loaded. It is not
     * structured and not server-side. Filtering by date range / category / derived State needs a real
     * filter popover (see `design-docs/ui-design/mockups-v2/renewal-watchlist.html`), which is ours to
     * build; the pills stay regardless, because they encode the QUESTIONS people ask rather than
     * predicates a user would assemble by hand.
     */
    public readonly GridToolbar = {
        showSearch: true,
        showFilterToggle: true,
        showColumnChooser: true,
        showRefresh: true,
        showExport: true,
        showRowCount: true,
    };


    /**
     * Open the double-clicked record.
     *
     * THE GRID DOES NOT NAVIGATE ITSELF. `NavigateOnDoubleClick` only controls whether it EMITS
     * `Navigate`; acting on it is the HOST's job. Without this, a double-click merely selected the row
     * — measured in a real browser, where it looked exactly like the grid being broken. Explorer's own
     * host wires this for generated forms; a page hosting the grid inside a BaseResourceComponent must
     * do it itself.
     */
    public OnNavigate(event: {
        Kind?: string;
        EntityName?: string;
        PrimaryKey?: CompositeKey;
        DefaultValues?: Record<string, unknown>;
    }): void {
        if (!event?.EntityName) return;
        if (event.Kind === 'record' && event.PrimaryKey) {
            this.navigation.OpenEntityRecord(event.EntityName, event.PrimaryKey);
            return;
        }
        if (event.Kind === 'new-record') {
            // TWO kinds, and missing this one meant the toolbar's New button did NOTHING on every grid
            // page — found in the browser, after the double-click bug had already taught me the same
            // lesson about this component. Handling only 'record' silently dropped it.
            //
            // ⚠ `event.DefaultValues` is DISCARDED here, and it has nowhere to go: NavigationOptions
            // carries no default-values field, so `OpenNewEntityRecord` cannot pre-populate. Harmless on
            // these pages (nothing sets NewRecordValues), but it means the Organization agreements
            // panel's pre-linking to the customer will NOT survive a New click routed through here —
            // that panel needs its own affordance, or MJ needs the option. Written down rather than
            // discovered later as "New forgets the customer".
            this.navigation.OpenNewEntityRecord(event.EntityName);
        }
    }


    protected abstract get entityName(): string;
    protected get orderBy(): string {
        return 'Name ASC';
    }

    public ngOnInit(): void {
        this.Params = { EntityName: this.entityName, OrderBy: this.orderBy };
        this.cdr.detectChanges();
    }
}

const CONFIG_TEMPLATE = `
    <div class="mjc-page mjc-page--grid">
        <p class="mjc-page__intro"><ng-content /></p>
        <div class="mjc-grid-fill">
            <mj-explorer-entity-data-grid mjcFkNavigate [Params]="Params" [ShowToolbar]="true" [ToolbarConfig]="GridToolbar" [NavigateOnDoubleClick]="true"
                (Navigate)="OnNavigate($event)" />
        </div>
    </div>
`;

@Component({
    selector: 'mjc-contract-types-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [...CONFIG_PAGE_IMPORTS],
    template: `
        <div class="mjc-page mjc-page--grid">
            <mj-surface class="mjc-grid-toolbar-surface" Level="base" Padding="sm" Radius="surface">
                <div mjSurfaceBody class="mjc-grid-toolbar-body">
                    <p class="mjc-page__intro">
                        What kind of document a contract is. Two columns here carry rules, and the rest is
                        labelling. <strong>Requires Executed Document</strong> is what makes a contract appear on
                        the <em>Awaiting documents</em> worklist, so a Payment Link — where nobody signs anything
                        — never reports as missing paper. <strong>Parent status requirement</strong> decides
                        whether a contract of this type must name the agreement it changes
                        (<em>Required</em> — a Change Order amends something, so it has to say what), must not
                        (<em>Prohibited</em> — it stands on its own), or may do either when left blank. Both are
                        enforced when a contract is saved, and neither is decided from the type's NAME.
                    </p>
                    <p class="mjc-page__intro">
                        Retire a type by setting its <strong>Status</strong> to <em>Inactive</em> rather than
                        deleting it: it stops being offered for new contracts, and every contract already
                        referencing it keeps resolving.
                    </p>
                </div>
            </mj-surface>
            <mj-card class="mjc-grid-card" Level="elevated" Elevation="sm" Padding="none" Gap="none">
                <div mjCardBody class="mjc-card-body-fill">
                    <div class="mjc-grid-fill">
                        <mj-explorer-entity-data-grid mjcFkNavigate [Params]="Params" [ShowToolbar]="true" [ToolbarConfig]="GridToolbar" [NavigateOnDoubleClick]="true"
                        (Navigate)="OnNavigate($event)" />
                    </div>
                </div>
            </mj-card>
        </div>
    `,
})
export class MJCContractTypesPageComponent extends MJCConfigPageBase {
    protected get entityName(): string {
        return MJC_ENTITIES.ContractType;
    }
}

@Component({
    selector: 'mjc-template-types-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [...CONFIG_PAGE_IMPORTS],
    template: `
        <div class="mjc-page mjc-page--grid">
            <mj-surface class="mjc-grid-toolbar-surface" Level="base" Padding="sm" Radius="surface">
                <div mjSurfaceBody class="mjc-grid-toolbar-body">
                    <p class="mjc-page__intro">
                        What kind of standard-terms document a version belongs to. Two rows today, and only one
                        has a real template behind it: <strong>Master Agreement</strong> is the versioned,
                        numbered-provision document every Order Form incorporates.
                        <strong>Statement of Work</strong> exists so the type is available — the business has
                        standard SOW language but does not version it, so no template is registered against it.
                        That absence is a fact about the business, not a gap in the data.
                    </p>
                </div>
            </mj-surface>
            <mj-card class="mjc-grid-card" Level="elevated" Elevation="sm" Padding="none" Gap="none">
                <div mjCardBody class="mjc-card-body-fill">
                    <div class="mjc-grid-fill">
                        <mj-explorer-entity-data-grid mjcFkNavigate [Params]="Params" [ShowToolbar]="true" [ToolbarConfig]="GridToolbar" [NavigateOnDoubleClick]="true"
                        (Navigate)="OnNavigate($event)" />
                    </div>
                </div>
            </mj-card>
        </div>
    `,
})
export class MJCTemplateTypesPageComponent extends MJCConfigPageBase {
    protected get entityName(): string {
        return MJC_ENTITIES.ContractTemplateType;
    }
}

/*
 * THE NUMBERING PAGE IS GONE, and this note explains why rather than leaving a gap.
 *
 * It existed to display and edit the contract-number counter. R-7 replaced that counter table with a
 * SQL SEQUENCE, which removed the entity, the grid and the editable field — leaving a page whose only
 * content was an explanation that there was nothing to configure. A configuration section that
 * configures nothing is a nav item people click once.
 *
 * The facts it carried are not lost, they moved to where they are actually needed: the numbering
 * scheme and the "gaps are normal, do not try to close them" warning are on
 * `Contract.ContractNumber`'s own field description (V202608200200), so they surface as the field's
 * help text on the form where a contract number is actually looked at.
 */
