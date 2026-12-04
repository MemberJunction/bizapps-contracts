/**
 * @fileoverview Every recorded deviation, across all contracts.
 *
 * WHY THIS IS A PAGE AT ALL. A modification is normally read on its contract, in the editor panel. But
 * "which clauses do we keep negotiating away?" is a question about the PROVISION, not about any one
 * contract, and it is the question that tells the business its standard terms need changing. That
 * question has no home on a contract form.
 *
 * It is a rail item under Contracts rather than its own section because it is a way of READING
 * contracts, not a separate job.
 *
 * The grid selects the modification entity's base view, so `Contract`, `ContractTemplateProvision` and
 * their name columns render as names rather than UUIDs (D-23) — a grid of modification rows showing
 * three UUIDs would be unreadable, and this is the surface that proves the rule earns its keep.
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
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { MJC_ENTITIES } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';
import { MJCFkNavigateDirective } from '../directives/fk-navigate.directive';

/** One provision and how often it has been modified. */
interface ProvisionTally {
    ProvisionID: string;
    Label: string;
    Count: number;
}

@Component({
    selector: 'mjc-modifications-page',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    imports: [
        CommonModule,
        BaseFormsModule,
        MJCFkNavigateDirective,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJBadgeComponent,
    ],
    template: `
        <div class="mjc-page mjc-page--grid">
            <mj-surface class="mjc-grid-toolbar-surface" Level="base" Padding="sm" Radius="surface">
                <div mjSurfaceBody class="mjc-grid-toolbar-body">
                    <p class="mjc-page__intro">
                        Every deviation from standard terms that has been recorded, across all contracts. The
                        clauses at the top are the ones the business negotiates away most often — which is the
                        signal that a standard term needs revisiting rather than re-negotiating.
                    </p>
                </div>
            </mj-surface>

            @if (TopProvisions.length) {
                <mj-card Level="elevated" Elevation="sm" Padding="md" Gap="sm">
                    <div mjCardHeader class="mjc-card-header-bar">
                        <h3 class="mjc-card__title">Most-modified provisions</h3>
                        <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                            Top {{ TopProvisions.length }}
                        </mj-badge>
                    </div>
                    <div mjCardBody>
                        <div class="mjc-pills">
                            @for (t of TopProvisions; track t.ProvisionID) {
                                <button
                                    type="button"
                                    class="mjc-pill"
                                    [class.mjc-pill--active]="t.ProvisionID === ActiveProvisionID"
                                    [attr.aria-pressed]="t.ProvisionID === ActiveProvisionID"
                                    (click)="FilterByProvision(t.ProvisionID)">
                                    {{ t.Label }}
                                    <mj-badge
                                        [Tone]="t.ProvisionID === ActiveProvisionID ? 'info' : 'neutral'"
                                        Variant="subtle"
                                        Size="xs"
                                        [Pill]="true">
                                        {{ t.Count }}
                                    </mj-badge>
                                </button>
                            }
                        </div>
                    </div>
                </mj-card>
            }

            <mj-card class="mjc-grid-card" Level="elevated" Elevation="sm" Padding="none" Gap="none">
                <div mjCardBody class="mjc-card-body-fill">
                    <div class="mjc-grid-fill">
                        <mj-explorer-entity-data-grid mjcFkNavigate
                            [Params]="Params"
                            [ShowToolbar]="true"
                            [ToolbarConfig]="GridToolbar"
                            [NavigateOnDoubleClick]="true"
                            (Navigate)="OnNavigate($event)" />
                    </div>
                </div>
            </mj-card>
        </div>
    `,
})
export class MJCModificationsPageComponent implements OnInit {
    private readonly cdr = inject(ChangeDetectorRef);
    protected readonly navigation = inject(NavigationService);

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


    public Params: RunViewParams | null = null;
    public TopProvisions: ProvisionTally[] = [];
    public ActiveProvisionID: string | null = null;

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


    public ngOnInit(): void {
        this.rebuild();
        void this.loadTally();
    }

    /** Clicking the active provision clears the filter — the way back to everything. */
    public FilterByProvision(provisionID: string): void {
        this.ActiveProvisionID = this.ActiveProvisionID === provisionID ? null : provisionID;
        this.rebuild();
    }

    private rebuild(): void {
        this.Params = {
            EntityName: MJC_ENTITIES.ContractTemplateModification,
            ExtraFilter: this.ActiveProvisionID ? `ContractTemplateProvisionID = '${this.ActiveProvisionID}'` : '',
            OrderBy: '__mj_CreatedAt DESC',
        };
        this.cdr.detectChanges();
    }

    /**
     * Count modifications per provision, client-side.
     *
     * `RunView` has no GROUP BY, so this reads the rows and tallies them in memory. That is honest at
     * this scale — a modification is a rare, human-authored record, so the whole table is hundreds of
     * rows for years — and it avoids adding an entity or a stored procedure for a single panel. If it
     * ever grows past a few thousand, the right answer is an MJ Query with real SQL, not a bigger loop
     * here; that swap is why the tally is isolated in this method.
     *
     * Failure is swallowed to an empty list: the panel is an aid, and the grid below it is the page.
     */
    private async loadTally(): Promise<void> {
        try {
            const result = await ScopedRunView().RunView<{
                ContractTemplateProvisionID: string;
                ContractTemplateProvision: string | null;
            }>({
                EntityName: MJC_ENTITIES.ContractTemplateModification,
                // Narrow Fields skips ModificationText / Notes (nvarchar(max)) while keeping the
                // base view's joined provision name column (D-23).
                Fields: ['ContractTemplateProvisionID', 'ContractTemplateProvision'],
                ResultType: 'simple',
            });
            const rows = result?.Results ?? [];
            const counts = new Map<string, ProvisionTally>();
            for (const row of rows) {
                const id = String(row.ContractTemplateProvisionID ?? '');
                if (!id) continue;
                const existing = counts.get(id);
                if (existing) {
                    existing.Count += 1;
                    continue;
                }
                // The joined name column is the provision's name field; fall back cleanly so a
                // tally never shows a blank pill.
                const label = String(row.ContractTemplateProvision ?? 'provision');
                counts.set(id, { ProvisionID: id, Label: label, Count: 1 });
            }
            this.TopProvisions = [...counts.values()].sort((a, b) => b.Count - a.Count).slice(0, 8);
        } catch {
            this.TopProvisions = [];
        }
        this.cdr.detectChanges();
    }
}
