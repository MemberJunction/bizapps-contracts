/**
 * @fileoverview The Contract form's panels — built to `mockups-v2/contract-form.html`.
 *
 * v1 replaced the generated Contract form outright. v2 does not: every panel here is a `BaseFormPanel`
 * contribution, so CodeGen can regenerate the form freely and these keep working.
 *
 * THREE THINGS AN EARLIER VERSION OF THIS FILE GOT WRONG, all visible on screen and none in the source:
 *
 *  1. **The panels were not `<mj-collapsible-panel>`s.** They were hand-rolled `<div class="card">`s, so
 *     they had none of MJ's panel chrome — hence text with no card behind it, cards touching each other,
 *     and content overflowing. The panels that looked right were the ones built on
 *     the real component.
 *  2a. **`contributionKey` MUST EQUAL the panel's own `SectionKey`, and must DIFFER from
 *      `replacesSectionKey`.** This is the rule that took longest to find, because breaking it fails
 *      two different ways. The container resolves contribution chrome by `contributionKey`
 *      (`contributionRailKey`) but builds the rail's groups from the rendered panels' `SectionKey`
 *      (`BuildDefaultChromeSpec` over `visiblePanels`) — so if they differ, the `Primary` inclusion is
 *      computed and then never attaches to any rendered panel, and the panel folds into Details.
 *      And if the panel's own `SectionKey` equals its `replacesSectionKey`, the replacement adds that
 *      key to `HiddenSectionKeys`, which filters out the panel ITSELF — the section disappeared from
 *      the form entirely, taking the dates and renewal fields with it. Both were live here at once.
 *
 *  2. **No `inclusion: 'Primary'`.** Under `Layout: 'left-nav'` the forms guide is explicit: *"Field
 *     panels collapse into one **Details** item"*, and named rail entries come from Primary
 *     contributions. Without it, every panel folded into `Details` and the form had exactly one section
 *     — the "everything in one page" problem.
 *  3. **The hero was one line.** The mockup's hero is identity + chips + a meta row + a five-stat strip,
 *     and the stats are the part a reader actually scans.
 *
 * The hero lives in `before-fields`, and content there stays put across rail sections, which is what
 * makes the hero persistent chrome rather than a section. It also holds every generated-section claim on
 * the form (`replacesSectionKeys`). MJ 6.2 files a panel that replaces a field section inside the Details
 * rail item, whatever its slot or inclusion, so a panel holding its own claim lost its rail item. The hero
 * is not a rail item, so claiming there hides the duplicate fields and moves nothing into Details.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { ChangeDetectorRef, Component, type DoCheck, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CompositeKey } from '@memberjunction/core';
import { UserInfoEngine } from '@memberjunction/core-entities';
import { RegisterClassEx } from '@memberjunction/global';
import { BaseFormPanel, BaseFormsModule } from '@memberjunction/ng-base-forms';
import { HierarchyTreeComponent, type HierarchyTreeConfig, type HierarchyNodeEvent } from '@memberjunction/ng-hierarchy-tree';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    MJBadgeComponent,
    MJBadgeIconDirective,
    MJCardComponent,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { RelatedChipsComponent, type BizAppsRelatedLink } from '@mj-biz-apps/common-ng';
import { ContractEntity, type ContractRenewalField, type ContractState } from '@mj-biz-apps/contracts-entities';
import { MJC_ENTITIES, MJC_FOREIGN_ENTITIES } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';
import { DateAsInput, DateAsText, InputAsDate, type ContractDateField } from './contract-dates';

const COLLAPSE_SETTING = 'mj.identityHeader.collapsed.contract';

/** Chip variant per lifecycle state — colour carries meaning, so each state gets a considered one. */
function chipClassFor(state: ContractState): string {
    switch (state) {
        case 'Active':      return 'mjc-chip--ok';
        case 'Executed':    return 'mjc-chip--info';   // signed, waiting — good news, not yet in force
        case 'Terminated':  return 'mjc-chip--error';
        case 'Expired':     return 'mjc-chip--muted';
        case 'Superseded':  return 'mjc-chip--muted';
        default:            return 'mjc-chip--muted';  // Draft
    }
}

/* ────────────────────────────────────────────────────────────────────────────
 * 1 · Hero — persistent identity, above the rail
 * ──────────────────────────────────────────────────────────────────────────── */

@RegisterClassEx(BaseFormPanel, {
    key: 'contracts:hero',
    skipNullKeyWarning: true,
    metadata: {
        entity: MJC_ENTITIES.Contract,
        slot: 'before-fields',
        sortKey: 100,
        contributionKey: 'header',
        // Every generated section a Contract panel draws. See the file header for why the claims live here.
        replacesSectionKeys: [
            'contractDetails',   // Overview
            'stakeholders',      // Parties
            'datesAndTerms',     // Dates
            'renewalTerms',      // Renewal terms
            'notesAndMetadata',  // Notes
            'contractLifecycle', // Change orders
            'provenance',        // Origin
        ],
    },
})
@Component({
    selector: 'mjc-contract-hero-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    imports: [
        CommonModule,
        BaseFormsModule,
        RelatedChipsComponent,
        MJSurfaceComponent,
        MJCardComponent,
        MJBadgeComponent,
        MJBadgeIconDirective,
        MJMetricComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJIconComponent,
    ],
    styleUrls: ['../styles/contracts-kit.css'],
    template: `
        <mj-surface class="mjc-hero-surface" Level="bare" [Frameless]="true" Padding="none">
            <mj-card class="mjc-hero" [class.mjc-hero--collapsed]="Collapsed" Level="elevated" Elevation="md" Padding="none" Gap="none">
                <div class="mjc-hero__identity">
                    <div class="mjc-hero__avatar" aria-hidden="true">
                        <i class="fa-solid fa-file-signature"></i>
                        @if (!EditMode) {
                            <span class="mjc-hero__presence" [attr.data-tone]="StatusTone" [title]="State"></span>
                        }
                    </div>
                    <div class="mjc-hero__copy">
                        <div class="mjc-hero__title-row">
                            <h1 class="mjc-hero__title">{{ Title }}</h1>
                        </div>
                        @if (Record.ContractNumber && !Collapsed) {
                            <div class="mjc-hero__aka">{{ Record.ContractNumber }}</div>
                        }
                        <div class="mjc-hero__badges">
                            <mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">
                                <i mjBadgeIcon class="fa-solid fa-file-signature" aria-hidden="true"></i>
                                Contract
                            </mj-badge>
                            <mj-badge [Tone]="StateBadgeTone" Variant="subtle" Size="sm" [Pill]="true">{{ State }}</mj-badge>
                            @if (TypeName) {
                                <mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">{{ TypeName }}</mj-badge>
                            }
                            @if (Record.HasModifications) {
                                <mj-badge Tone="warning" Variant="subtle" Size="sm" [Pill]="true"
                                          title="Standard agreement was modified">
                                    <i mjBadgeIcon class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                                    Agreement modified
                                </mj-badge>
                            }
                            @if (IsAwaitingDocument) {
                                <mj-badge Tone="warning" Variant="subtle" Size="sm" [Pill]="true"
                                          title="No linked file is marked as the executed agreement. Attach the signed PDF, then mark it in the Executed agreement section.">
                                    <i mjBadgeIcon class="fa-solid fa-file-circle-question" aria-hidden="true"></i>
                                    Awaiting document
                                </mj-badge>
                            }
                        </div>
                    </div>
                    <button type="button" class="mjc-hero__toggle"
                        [title]="Collapsed ? 'Expand header' : 'Collapse header'"
                        [attr.aria-label]="Collapsed ? 'Expand header' : 'Collapse header'"
                        (click)="ToggleCollapsed()">
                        <i [class]="Collapsed ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up'"></i>
                    </button>
                </div>
                @if (!Collapsed) {
                    <div class="mjc-hero__summary">
                        <!--
                            OUR SIDE FIRST, AND IT IS NOT CALLED "SELLING" (#28 item 8).
                            
                            CompanyID is which of OUR entities holds the agreement. Someone scanning contracts
                            orients by that before they look at who it is with, so it leads the summary rather
                            than sitting third. "Selling" was also the wrong word: the company holds the
                            contract whether or not anything is being sold.
                        -->
                        <div class="mjc-hero__stat">
                            <!-- Keep .mjc-hero__stat-label so the protected hero-parties-and-copy baseline verifies Company precedes Customer. -->
                            <span class="mjc-hero__stat-label">Company</span>
                            <span class="mjc-hero__stat-val">{{ CompanyName || '—' }}</span>
                        </div>
                        <div class="mjc-hero__stat">
                            @if (Record.CustomerOrganizationID && CustomerName) {
                                <span class="mjc-hero__stat-label">Customer</span>
                                <button type="button" class="mjc-hero__stat-val is-link" [mjRecordLink]="Record" FieldName="CustomerOrganizationID" [HandleClick]="false" (click)="OpenCustomer($event)">{{ CustomerName }}</button>
                            } @else {
                                <mj-metric Label="Customer" [Value]="CustomerName || '—'" Size="xs" Density="xs" />
                            }
                        </div>
                        <div class="mjc-hero__stat">
                            @if (Record.PrimaryContactPersonID && ContactName) {
                                <span class="mjc-hero__stat-label">Contact</span>
                                <button type="button" class="mjc-hero__stat-val is-link" [mjRecordLink]="Record" FieldName="PrimaryContactPersonID" [HandleClick]="false" (click)="OpenContact($event)">{{ ContactName }}</button>
                            } @else {
                                <mj-metric Label="Contact" [Value]="ContactName || '—'" Size="xs" Density="xs" />
                            }
                        </div>
                        <div class="mjc-hero__stat">
                            <mj-metric Label="Executed" [Value]="DateText(Record.ExecutedDate)" Size="xs" Density="xs" />
                        </div>
                        <div class="mjc-hero__stat">
                            <mj-metric Label="Effective" [Value]="DateText(Record.EffectiveDate)" Size="xs" Density="xs" />
                        </div>
                        <div class="mjc-hero__stat">
                            <mj-metric Label="Term ends" [Value]="DateText(Record.EndDate)" Size="xs" Density="xs" />
                        </div>
                        <div class="mjc-hero__stat">
                            <mj-metric Label="Agreement" [Value]="TemplateName || '—'" Size="xs" Density="xs" />
                        </div>
                    </div>
                    <!--
                        THE RELATED ROW IS SHARED, NOT OURS (golive issue 225).

                        The source link used to be a seventh stat in the grid above, resolved by ~90 lines
                        of this panel. Sales and orders each needed the same thing and had either a
                        different answer or none, so the resolving — and, more to the point, the rules
                        about when a link must NOT be drawn — moved into the shared chip row. All this
                        panel decides now is which relationships a contract has.
                    -->
                    <bizapps-related-chips
                        [Links]="RelatedLinks"
                        [Provider]="FormComponent.ProviderToUse"
                        (Navigate)="FormComponent.OnFormNavigate($event)" />
                    @if (DaysToEnd !== null) {
                        <mj-card class="mjc-hero__next" Level="sunken" Elevation="none" Padding="none" Gap="none">
                            <mj-row class="mjc-hero__next-row" Density="xs">
                                <span mjRowLeading class="mjc-hero__stat-label">Term</span>
                                <span mjRowContent class="mjc-hero__next-val">{{ EndsInText }}</span>
                            </mj-row>
                        </mj-card>
                    }
                    @if (EditMode) {
                        <div class="mjc-hero__edit">
                            <div class="mjc-hero__field">
                                <mj-form-field [Record]="Record" [ShowLabel]="true" FieldName="Description"
                                    Type="textarea" [EditMode]="EditMode" [FormContext]="FormContext"></mj-form-field>
                            </div>
                        </div>
                    }
                    @if (!Record.ContractNumber) {
                        <mj-card class="mjc-hero__notice" Level="sunken" Elevation="none" Padding="none" Gap="none" Tone="warning">
                            <mj-row class="mjc-hero__notice-row" Density="xs" Tone="warning">
                                <mj-icon mjRowLeading Name="info" Size="sm" Tone="warning" [Decorative]="true" />
                                <span mjRowContent class="mjc-hero__notice-text">Contract number is assigned on save.</span>
                            </mj-row>
                        </mj-card>
                    }
                }
            </mj-card>
        </mj-surface>
    `,
    styles: [`
        .mjc-hero-surface { flex-shrink: 0; }
        .mjc-hero.mj-card {
            display: flex; flex-direction: column; gap: var(--mj-space-4);
            padding: 20px 24px; margin-bottom: var(--mj-space-4);
            background: var(--mj-bg-surface-card);
            border: 1px solid var(--mj-border-default);
            border-radius: var(--mj-radius-xl, 16px);
            box-shadow: var(--mj-shadow-md);
            position: relative; overflow: hidden;
            /* Never shrinks: MJ mounts this panel through display:contents hosts, so this div is a
               flex item in the form's fixed-height column, out of reach of MJ's no-shrink rule. With
               overflow hidden its minimum height is 0, and tall panels below would clip it to its
               title row (bc-aidp-next-golive issue 287). */
            flex-shrink: 0;
        }
        .mjc-hero::before {
            content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3.5px;
            background: linear-gradient(90deg, var(--mj-status-info) 0%, var(--mj-brand-primary) 50%, var(--mj-status-success) 100%);
        }
        .mjc-hero__identity { display: flex; align-items: center; gap: var(--mj-space-4); min-width: 0; }
        .mjc-hero__avatar {
            flex: none; width: 60px; height: 60px; border-radius: var(--mj-radius-lg, 14px);
            position: relative; display: flex; align-items: center; justify-content: center;
            background: linear-gradient(135deg, color-mix(in srgb, var(--mj-brand-primary) 30%, var(--mj-bg-surface)) 0%, color-mix(in srgb, var(--mj-brand-accent, var(--mj-brand-primary)) 25%, var(--mj-bg-surface)) 100%);
            color: var(--mj-brand-primary); font-size: 1.35rem;
            box-shadow: 0 4px 14px color-mix(in srgb, var(--mj-brand-primary) 25%, transparent);
            border: 2px solid color-mix(in srgb, var(--mj-brand-primary) 35%, transparent);
        }
        .mjc-hero__presence {
            position: absolute; bottom: -2px; right: -2px; width: 13px; height: 13px;
            border-radius: 50%; border: 2.5px solid var(--mj-bg-surface-card);
            background: var(--mj-text-muted);
        }
        .mjc-hero__presence[data-tone='success'] { background: var(--mj-status-success); }
        .mjc-hero__presence[data-tone='warning'] { background: var(--mj-status-warning); }
        .mjc-hero__copy { min-width: 0; flex: 1; }
        .mjc-hero__title {
            margin: 0; font-size: var(--mj-text-lg, 18px); font-weight: 800;
            letter-spacing: -.02em; line-height: 1.25; color: var(--mj-text-primary);
            overflow-wrap: anywhere;
        }
        .mjc-hero__aka { margin-top: 2px; font-size: var(--mj-text-xs); color: var(--mj-text-muted); }
        .mjc-hero__badges {
            display: flex; align-items: center; flex-wrap: wrap;
            gap: var(--mj-space-2); margin-top: var(--mj-space-2);
        }
        .mjc-hero__toggle {
            display: inline-flex; align-items: center; justify-content: center;
            flex: none; width: 32px; height: 32px; margin-left: auto; padding: 0;
            border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md, 8px);
            background: var(--mj-bg-surface-sunken);
            color: var(--mj-text-secondary); cursor: pointer; font-size: 12px;
        }
        .mjc-hero__toggle:hover {
            background: var(--mj-bg-surface-hover);
            color: var(--mj-text-primary); border-color: var(--mj-brand-primary);
        }
        .mjc-hero__summary {
            display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: var(--mj-space-3); padding-top: var(--mj-space-4);
            border-top: 1px solid var(--mj-border-default);
        }
        .mjc-hero__stat { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .mjc-hero__stat .mj-metric { min-height: 0; gap: 3px; }
        .mjc-hero__stat .mj-metric-label,
        .mjc-hero__stat-label {
            font-size: var(--mj-text-xs); font-weight: 700; letter-spacing: .04em;
            text-transform: uppercase; color: var(--mj-text-muted);
        }
        .mjc-hero__stat .mj-metric-value,
        .mjc-hero__stat-val {
            font-size: 15px; font-weight: 650; color: var(--mj-text-primary);
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            display: block; max-width: 100%;
        }
        .mjc-hero__stat .mj-metric-value > span {
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;
        }
        button.mjc-hero__stat-val, .mjc-hero__stat-val.is-link {
            border: 0; padding: 0; background: transparent; color: var(--mj-text-link);
            cursor: pointer; font: inherit; font-weight: 650; text-align: left;
        }
        button.mjc-hero__stat-val:hover { text-decoration: underline; }
        .mjc-hero__next.mj-card {
            padding: var(--mj-space-3) var(--mj-space-4);
            background: var(--mj-bg-page); border: 1px solid var(--mj-border-default);
            border-radius: var(--mj-radius-md);
        }
        .mjc-hero__next-row.mj-row {
            min-height: 0; padding: 0; border: 0; background: transparent;
            flex-wrap: wrap; align-items: baseline; gap: 8px 14px;
        }
        .mjc-hero__next-val { font-weight: 700; font-size: 15px; color: var(--mj-text-primary); }
        .mjc-hero__notice.mj-card {
            padding: var(--mj-space-2) var(--mj-space-3);
            border-radius: var(--mj-radius-sm);
        }
        .mjc-hero__notice-row.mj-row {
            min-height: 0; padding: 0; border: 0; background: transparent; gap: var(--mj-space-2);
        }
        .mjc-hero__notice-text { font-size: var(--mj-text-xs); line-height: 1.55; }
        .mjc-hero__edit {
            display: flex; flex-direction: column; gap: var(--mj-space-3);
            padding-top: var(--mj-space-3); border-top: 1px solid var(--mj-border-subtle, var(--mj-border-default));
        }
        .mjc-hero__field { min-width: 0; }
        .mjc-hero__field .mj-forms-field {
            display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 0;
        }
        .mjc-hero__field .mj-forms-field-label {
            font-size: var(--mj-text-xs); font-weight: 700; letter-spacing: .06em;
            text-transform: uppercase; color: var(--mj-text-muted);
        }
        .mjc-hero.mjc-hero--collapsed { padding: 12px 20px; gap: 0; margin-bottom: var(--mj-space-3); }
        .mjc-hero.mjc-hero--collapsed .mjc-hero__avatar { width: 42px; height: 42px; border-radius: var(--mj-radius-md, 10px); font-size: 1.05rem; }
        .mjc-hero.mjc-hero--collapsed .mjc-hero__title { font-size: 1.15rem; }
        @media (max-width: 720px) {
            .mjc-hero__identity { align-items: flex-start; }
            .mjc-hero__summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
            .mjc-hero.mj-card { padding: var(--mj-space-4); gap: var(--mj-space-3); }
            .mjc-hero__identity { gap: var(--mj-space-3); }
            .mjc-hero__avatar { width: 44px; height: 44px; font-size: 1.05rem; }
        }
    `],
})
export class MJCContractHeroPanel extends BaseFormPanel<ContractEntity> {

    /**
     * A stored `DATE` column rendered from its UTC parts (bc-aidp-next-golive issue 168).
     *
     * A field rather than a method so the template binds the shared implementation directly: the
     * defect this replaces was a second, local-zone rendering of the same column, and a wrapper
     * method is where a second one grows back. See `contract-dates.ts` for why the date PIPE cannot
     * be used on a calendar day, and why a `DATETIMEOFFSET` must not come through here.
     */
    public DateText = DateAsText;

    public Collapsed = false;

    public ngOnInit(): void {
        const raw = UserInfoEngine.Instance.GetSetting(COLLAPSE_SETTING);
        if (raw) {
            try { this.Collapsed = JSON.parse(raw) === true; } catch { this.Collapsed = false; }
        }
    }

    public ToggleCollapsed(): void {
        this.Collapsed = !this.Collapsed;
        UserInfoEngine.Instance.SetSettingDebounced(COLLAPSE_SETTING, JSON.stringify(this.Collapsed));
    }

    /**
     * The human name for this agreement: its description, falling back to the number.
     *
     * The mockup's hero title is a descriptive line ("Sidecar — Learning Hub, 2-year"), not the contract
     * number — the number is already in the meta row directly beneath, and repeating it as the headline
     * wastes the one place a reader looks first.
     */
    public get Title(): string {
        return this.Record?.Description?.trim() || this.Record?.ContractNumber || 'New contract';
    }

    /**
     * READ from the view's derived column. Application code does not re-derive state — the view is
     * the single authority, and `DeriveContractState()` is for tests and the equivalence harness only.
     *
     * This panel used to re-derive it in the browser so the chip tracked UNSAVED date edits. That
     * bought a live-updating chip and cost the thing worth more: a second implementation that could
     * disagree with the view, which is exactly what happened — the two diverged on the termination
     * boundary and no test could see it. The chip now shows what is PERSISTED, which is also the
     * more honest claim: a state chip that reacts to an unsaved date is asserting something no
     * query would agree with until the record is saved.
     *
     * A never-saved record has no column value, and `Draft` is not a guess there — it is what the
     * view's own `ELSE` branch returns for a row with no dates, which is every new contract.
     */
    public get State(): ContractState {
        return (this.Record?.State as ContractState) || 'Draft';
    }

    public get StateChipClass(): string { return chipClassFor(this.State); }

    public get StateBadgeTone(): PrimitiveTone {
        switch (this.State) {
            case 'Active':     return 'success';
            case 'Executed':   return 'info';
            case 'Terminated': return 'error';
            default:           return 'neutral';
        }
    }

    /* Joined name columns off the base view, through typed members (D-23 / D-26). */
    public get TypeName(): string { return this.Record?.ContractType ?? ''; }
    public get CustomerName(): string { return this.Record?.CustomerOrganization ?? ''; }
    public get CompanyName(): string { return this.Record?.Company ?? ''; }
    public get ContactName(): string { return this.Record?.PrimaryContactPerson ?? ''; }
    public get TemplateName(): string { return this.Record?.ContractTemplate ?? ''; }
    /* ── Related records — what this contract came from (golive issue 225, issue 28 item 1) ────────────────
     *
     * WHAT THIS PANEL STILL DECIDES, AND WHAT IT NO LONGER DOES. It decides that a contract's one
     * relationship worth a chip is the record that created it. Resolving that record's NAME, and
     * deciding when the chip must not be drawn at all, now belong to `bizapps-related-chips` —
     * because sales and orders need the same two answers and each had its own, or none.
     *
     * `CreatingEntityID` / `CreatingRecordID` is a POLYMORPHIC pair, so nothing here may assume
     * Deals. Today `bizapps-sales` is the only writer (`LiveContractsSeam`, on Close-Won) and always
     * stores Deals, but the column does not say so — hence `LabelPrefix`, which lets the shared
     * component build "Source Deal" from the resolved entity's own singular name and read
     * "Source Order" with no edit here.
     *
     * The two hiding rules #28 item 1 asked for are the shared component's now: nothing renders when
     * `CreatingEntityID` is null (this getter returns an empty list), and nothing renders when the
     * pair names a row that is not there — CTR-000026 carries a hand-typed pair whose record id is
     * not even a UUID, and the header used to offer an "Open" button that navigated nowhere.
     */

    /** Cached on the record + pair, so `OnPush` does not re-resolve on every check. */
    private relatedFor: string | null = null;
    private relatedLinks: BizAppsRelatedLink[] = [];

    /**
     * The relationships this contract offers, as descriptors for the shared chip row.
     *
     * Returns a STABLE array: the chip row re-resolves whenever its `Links` input is a new reference,
     * and a getter that built a fresh array each change-detection pass would put it in a read loop.
     */
    public get RelatedLinks(): BizAppsRelatedLink[] {
        const entityID = this.Record?.CreatingEntityID;
        const recordID = this.Record?.CreatingRecordID;
        const key = `${this.Record?.ID}:${entityID}:${recordID}`;
        if (this.relatedFor === key) return this.relatedLinks;

        if (!entityID || !recordID) {
            this.relatedFor = key;
            this.relatedLinks = [];
            return this.relatedLinks;
        }

        // The chip row addresses entities by NAME; the provenance pair holds an entity ID, so this
        // one lookup stays here. An EMPTY catalog is not an answer — it means metadata has not landed
        // yet — so leave the key uncached and look again on the next check rather than deciding, once
        // and permanently, that this contract has no source.
        const entities = this.FormComponent?.ProviderToUse?.Entities;
        if (!entities || entities.length === 0) return this.relatedLinks;

        this.relatedFor = key;
        const entity = entities.find((e) => e.ID === entityID) ?? null;
        this.relatedLinks = entity
            ? [{ Key: 'source', EntityName: entity.Name, RecordID: String(recordID), LabelPrefix: 'Source' }]
            : [];
        return this.relatedLinks;
    }

    public get IsAwaitingDocument(): boolean { return this.Record?.IsAwaitingDocument === true; }
    public get DaysToEnd(): number | null { return this.Record?.DaysToEnd ?? null; }

    public get StatusTone(): 'success' | 'warning' | 'muted' {
        switch (this.State) {
            case 'Active':
            case 'Executed': return 'success';
            case 'Terminated': return 'warning';
            default: return 'muted';
        }
    }

    /** "in 16 months" reads better than "in 487 days" past a couple of months — the mockup's phrasing. */
    public get EndsInText(): string {
        const d = this.DaysToEnd;
        if (d === null) return '';
        if (d < 0) return `ended ${Math.abs(d)} days ago`;
        if (d === 0) return 'ends today';
        if (d < 60) return `in ${d} days`;
        const months = Math.round(d / 30);
        return `in ${months} month${months === 1 ? '' : 's'}`;
    }

    public OpenCustomer(event: MouseEvent): void {
        this.open(event, MJC_FOREIGN_ENTITIES.Organization, this.Record?.CustomerOrganizationID);
    }
    public OpenContact(event: MouseEvent): void {
        this.open(event, MJC_FOREIGN_ENTITIES.Person, this.Record?.PrimaryContactPersonID);
    }
    private open(event: MouseEvent, entity: string, id: string | null | undefined): void {
        if (!id) return;
        event.preventDefault();
        this.FormComponent.OnFormNavigate({
            Kind: 'record',
            EntityName: entity,
            PrimaryKey: CompositeKey.FromID(id),
            OpenInNewTab: event.ctrlKey || event.metaKey,
        });
    }
}

/* ────────────────────────────────────────────────────────────────────────────
 * 2 · Renewal terms — a real rail section
 * ──────────────────────────────────────────────────────────────────────────── */

@RegisterClassEx(BaseFormPanel, {
    key: 'contracts:renewal-terms',
    skipNullKeyWarning: true,
    metadata: {
        entity: MJC_ENTITIES.Contract,
        // After-related, not after-fields: MJ 6.2 files every before/after-fields panel, and every
        // panel that replaces a field section, inside the Details rail item. After-related keeps this
        // a rail item of its own after Details, where it sat before 6.2; the related band sorts by
        // sortKey, descending. The generated section it stands in for is claimed by the hero.
        slot: 'after-related',
        sortKey: 85,
        contributionKey: 'renewal',
    },
})
@Component({
    selector: 'mjc-contract-renewal-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, FormsModule, BaseFormsModule],
    template: `
        <mj-collapsible-panel
            SectionKey="renewal"
            SectionName="Renewal terms"
            Icon="fa-solid fa-calendar-days"
            [Form]="FormComponent"
            [FormContext]="FormContext">

            <div class="mjc-body">
                <span class="mjc-chip mjc-chip--muted">as stated in the agreement</span>

                <div class="mjc-fields">
                    <div class="mjc-field">
                        <label>Auto-renews</label>
                        @if (EditMode) {
                            <select [ngModel]="Record.AutoRenew" (ngModelChange)="Set('AutoRenew', $event)"
                                    aria-label="Does this agreement auto-renew?">
                                <option [ngValue]="true">Yes</option>
                                <option [ngValue]="false">No</option>
                            </select>
                        } @else {
                            <div class="mjc-val">{{ Record.AutoRenew ? 'Yes' : 'No' }}</div>
                        }
                    </div>
                    <div class="mjc-field">
                        <label>Renewal notice (days)</label>
                        @if (EditMode) {
                            <input type="number" min="0" [ngModel]="Record.RenewalNoticeDays"
                                   (ngModelChange)="Set('RenewalNoticeDays', $event)" aria-label="Renewal notice days" />
                        } @else {
                            <div class="mjc-val">{{ Days(Record.RenewalNoticeDays) }}</div>
                        }
                        <!--
                            WHICH DIRECTION THE NOTICE RUNS IS THE WHOLE POINT (#28 item 6). This field
                            and CancellationWindowDays below are both "a number of days of notice",
                            and the old labels left the reader to work out whose notice each one was.
                            One is what we owe them; the other is what they owe us.
                        -->
                        <div class="mjc-hint">
                            Written notice we must give the customer before a renewal price change.
                        </div>
                        @if (NoticeDeadline) {
                            <div class="mjc-hint">deadline: {{ DateText(NoticeDeadline) }}</div>
                        }
                    </div>
                    <div class="mjc-field">
                        <label>Notice to cancel (days)</label>
                        @if (EditMode) {
                            <input type="number" min="0" [ngModel]="Record.CancellationWindowDays"
                                   (ngModelChange)="Set('CancellationWindowDays', $event)" aria-label="Cancellation window days" />
                        } @else {
                            <div class="mjc-val">{{ Days(Record.CancellationWindowDays) }}</div>
                        }
                        <div class="mjc-hint">Notice the customer must give us to cancel.</div>
                        @if (InCancellationWindow) { <div class="mjc-hint">the window is open now</div> }
                    </div>
                    <div class="mjc-field">
                        <label>Annual increase (%)</label>
                        @if (EditMode) {
                            <input type="number" min="0" step="0.01" [ngModel]="Record.AnnualIncreasePercent"
                                   (ngModelChange)="Set('AnnualIncreasePercent', $event)" aria-label="Annual increase percent" />
                        } @else {
                            <div class="mjc-val">{{ Percent(Record.AnnualIncreasePercent) }}</div>
                        }
                        <div class="mjc-hint">Copied to the subscriptions of linked orders.</div>
                    </div>
                    <div class="mjc-field">
                        <label>Discount continues at renewal</label>
                        @if (EditMode) {
                            <select [ngModel]="Record.CarryDiscountOnRenewal" (ngModelChange)="SetCarryDiscount($event)"
                                    aria-label="Does a first-term discount continue at renewal?">
                                <option [ngValue]="true">Yes</option>
                                <option [ngValue]="false">No</option>
                            </select>
                        } @else {
                            <div class="mjc-val">{{ Record.CarryDiscountOnRenewal ? 'Yes' : 'No' }}</div>
                        }
                        <div class="mjc-hint">No means a first-term discount lapses at renewal.</div>
                    </div>
                </div>


                @if (NoTermsRecorded) {
                    <div class="mjc-empty">No renewal terms recorded.</div>
                }
            </div>
        </mj-collapsible-panel>
    `,
})
export class MJCContractRenewalPanel extends BaseFormPanel<ContractEntity> implements DoCheck {
    private readonly cdr = inject(ChangeDetectorRef);

    /**
     * A stored `DATE` column rendered from its UTC parts (bc-aidp-next-golive issue 168).
     *
     * A field rather than a method so the template binds the shared implementation directly: the
     * defect this replaces was a second, local-zone rendering of the same column, and a wrapper
     * method is where a second one grows back. See `contract-dates.ts` for why the date PIPE cannot
     * be used on a calendar day, and why a `DATETIMEOFFSET` must not come through here.
     */
    public DateText = DateAsText;

    /**
     * Seed the four fields from the Contract Type whenever the type changes on an UNSAVED contract
     * (golive issue 217 / C-US1). The rule itself is `ContractEntity.SeedRenewalDefaultsFromType()`; this
     * is only the trigger.
     *
     * WHY `ngDoCheck` AND NOT A CHANGE EVENT. `mj-form-field` emits `ValueChange`, so the Agreement
     * panel could hook the type field it renders, and today that is the only place the type IS edited
     * — the Overview panel replaces the generated `contractDetails` section
     * (`contract-form.panels.ts:130`), so the field does not also appear in Details. (An earlier
     * version of this comment claimed it did, and was wrong. Do not design around a second edit
     * path — there isn't one.)
     *
     * The record watch is kept anyway, because the trigger then lives with the fields it writes rather
     * than in whichever panel happens to render the type today. A panel reshuffle cannot silently
     * disconnect it, and no cross-panel wiring is needed to reach the four fields.
     *
     * The cost is a string compare per change-detection pass, and the guards matter more than the
     * compare: `IsSaved` keeps this off existing contracts entirely, `seededFromTypeID` makes it fire
     * once per distinct type rather than once per pass, and `seedInFlight` stops a second read
     * starting while the first is in the air. A failed read leaves `seededFromTypeID` SET on purpose —
     * retrying from a change-detection pass would turn one unreachable database into a request storm,
     * and the fields simply stay as the user left them, which is the pre-issue-217 behaviour.
     */
    public ngDoCheck(): void {
        const record = this.Record;
        if (!record || record.IsSaved || this.seedInFlight) return;

        const typeID = String(record.ContractTypeID ?? '');
        if (typeID === this.seededFromTypeID) return;

        this.seededFromTypeID = typeID;
        this.seedInFlight = true;
        void record
            .SeedRenewalDefaultsFromType()
            .then((changed) => {
                if (changed) this.cdr.markForCheck();
            })
            .catch(() => {
                /* Unreadable type row: leave the fields alone. See the note above on not retrying. */
            })
            .finally(() => {
                this.seedInFlight = false;
            });
    }

    /** The type the fields currently reflect. `null` until the first pass, so a new form seeds once. */
    private seededFromTypeID: string | null = null;
    private seedInFlight = false;

    /**
     * A day count, where ZERO IS A VALUE (issue #28 item 21).
     *
     * `Record.X ? … : '—'` conflates ZERO with ABSENT: a recorded `0` rendered as the same em dash as
     * a blank, so the panel reported holding no figure about a figure that says "no notice is
     * required" — which somebody negotiated. `== null` is the whole fix, and it is deliberately `==`
     * rather than `===` so `undefined` is caught too.
     */
    public Days(v: number | null | undefined): string {
        return v == null ? '—' : `${v} days`;
    }

    /** Same rule for the percentage: `0%` is a negotiated cap, not a missing value. */
    public Percent(v: number | null | undefined): string {
        return v == null ? '—' : `${v}%`;
    }

    /**
     * Whether this agreement genuinely states no renewal terms.
     *
     * AUTO-RENEWS IS ONE OF THE TERMS, and leaving it out of the condition is why the empty state
     * used to contradict the screen: `AutoRenew = Yes` with blank day counts showed "No renewal terms
     * recorded" directly beneath a field reading Yes. Auto-renewal is the most consequential renewal
     * term there is, so the panel is only empty when it is No, no discount continues, AND all three
     * numbers are absent.
     */
    public get NoTermsRecorded(): boolean {
        return !this.Record?.AutoRenew &&
            !this.Record?.CarryDiscountOnRenewal &&
            this.Record?.RenewalNoticeDays == null &&
            this.Record?.CancellationWindowDays == null &&
            this.Record?.AnnualIncreasePercent == null;
    }

    /**
     * Write a field through the typed entity. Named `Set` rather than bound with two-way `[(ngModel)]`
     * so the write goes through one place — a two-way binding on `Record.X` works but gives no hook for
     * the dirty notification the form toolbar needs.
     */
    public Set(field: ContractRenewalField, value: boolean | number | null): void {
        if (!this.Record) return;
        switch (field) {
            case 'AutoRenew':
                this.Record.AutoRenew = Boolean(value);
                break;
            case 'RenewalNoticeDays':
                this.Record.RenewalNoticeDays = typeof value === 'number' ? value : null;
                break;
            case 'CancellationWindowDays':
                this.Record.CancellationWindowDays = typeof value === 'number' ? value : null;
                break;
            case 'AnnualIncreasePercent':
                this.Record.AnnualIncreasePercent = typeof value === 'number' ? value : null;
                break;
        }
        // The user has now answered this field, so no later type change may overwrite it (issue 217). Said
        // explicitly rather than inferred from the entity's dirty state: `AutoRenew` starts at No, so a
        // deliberate No is byte-identical to a field nobody has touched.
        this.Record.MarkRenewalFieldEdited(field);
    }

    /**
     * The carry-discount flag has no contract-type default, so unlike `Set` there is no seeding to
     * protect from a later type change.
     */
    public SetCarryDiscount(value: boolean): void {
        if (this.Record) this.Record.CarryDiscountOnRenewal = value;
    }

    /** The authoritative view column — unlike State, nobody wants this tracking a half-typed edit. */
    public get NoticeDeadline(): Date | null { return this.Record?.RenewalNoticeDeadline ?? null; }
    public get InCancellationWindow(): boolean { return this.Record?.IsInCancellationWindow === true; }
}

/* ────────────────────────────────────────────────────────────────────────────
 * 2b · Dates — its own rail section, replacing the generated `datesAndTerms`
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * The four dates, with the one piece of interpretation a reader needs.
 *
 * Exists as a panel for the same two reasons as Renewal terms: it earns a rail entry by REPLACING a
 * named field section (a replaced section is not "leftover", so left-nav does not fold it into
 * Details), and it can say things the generated field list cannot — that an executed date before the
 * effective date is normal, and that a terminated date is a fact rather than a projection.
 *
 * The generated form renders these as datetime inputs with a time component (`7/19/2025, 7:00:00 PM`)
 * because the underlying columns are `date` but the default control is a datetime picker. They are
 * calendar dates — a contract does not start at 7pm — so this panel renders them as dates.
 */
@RegisterClassEx(BaseFormPanel, {
    key: 'contracts:dates',
    skipNullKeyWarning: true,
    metadata: {
        entity: MJC_ENTITIES.Contract,
        // After-related, not after-fields: MJ 6.2 files every before/after-fields panel, and every
        // panel that replaces a field section, inside the Details rail item. After-related keeps this
        // a rail item of its own after Details, where it sat before 6.2; the related band sorts by
        // sortKey, descending. The generated section it stands in for is claimed by the hero.
        slot: 'after-related',
        sortKey: 90,
        contributionKey: 'dates',
    },
})
@Component({
    selector: 'mjc-contract-dates-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, FormsModule, BaseFormsModule],
    template: `
        <mj-collapsible-panel
            SectionKey="dates"
            SectionName="Dates"
            Icon="fa-solid fa-calendar"
            [Form]="FormComponent"
            [FormContext]="FormContext">

            <div class="mjc-body">
                <div class="mjc-fields">
                    <div class="mjc-field">
                        <label>Executed date</label>
                        @if (EditMode) {
                            <input type="date" [ngModel]="AsInput(Record.ExecutedDate)"
                                   (ngModelChange)="SetDate('ExecutedDate', $event)" aria-label="Executed date" />
                        } @else {
                            <div class="mjc-val">{{ DateText(Record.ExecutedDate) }}</div>
                        }
                    </div>
                    <div class="mjc-field">
                        <label>Effective date</label>
                        @if (EditMode) {
                            <input type="date" [ngModel]="AsInput(Record.EffectiveDate)"
                                   (ngModelChange)="SetDate('EffectiveDate', $event)" aria-label="Effective date" />
                        } @else {
                            <div class="mjc-val">{{ DateText(Record.EffectiveDate) }}</div>
                        }
                    </div>
                    <div class="mjc-field">
                        <label>End date</label>
                        @if (EditMode) {
                            <input type="date" [ngModel]="AsInput(Record.EndDate)"
                                   (ngModelChange)="SetDate('EndDate', $event)" aria-label="End date" />
                        } @else {
                            <div class="mjc-val">{{ DateText(Record.EndDate) }}</div>
                        }
                    </div>
                    <div class="mjc-field">
                        <label>Terminated date</label>
                        @if (EditMode) {
                            <input type="date" [ngModel]="AsInput(Record.TerminatedDate)"
                                   (ngModelChange)="SetDate('TerminatedDate', $event)" aria-label="Terminated date" />
                        } @else {
                            <div class="mjc-val" [class.mjc-val--ro]="!Record.TerminatedDate">{{ DateText(Record.TerminatedDate) }}</div>
                        }
                        <div class="mjc-hint">Setting this marks the contract Terminated from this date.</div>
                    </div>
                </div>

            </div>
        </mj-collapsible-panel>
    `,
})
export class MJCContractDatesPanel extends BaseFormPanel<ContractEntity> {
    /**
     * A stored `DATE` column rendered from its UTC parts (bc-aidp-next-golive issue 168).
     *
     * A field rather than a method so the template binds the shared implementation directly: the
     * defect this replaces was a second, local-zone rendering of the same column, and a wrapper
     * method is where a second one grows back. See `contract-dates.ts` for why the date PIPE cannot
     * be used on a calendar day, and why a `DATETIMEOFFSET` must not come through here.
     */
    public DateText = DateAsText;

    /** `<input type="date">` needs `yyyy-MM-dd`; the entity hands back a Date or an ISO string. */
    public AsInput(v: Date | string | null | undefined): string {
        return DateAsInput(v);
    }

    /** UTC midnight of the picked day: the shape a DATE column round-trips as. */
    public SetDate(field: ContractDateField, value: string): void {
        if (!this.Record) return;
        const parsed = InputAsDate(value);
        switch (field) {
            case 'ExecutedDate':
                this.Record.ExecutedDate = parsed;
                break;
            case 'EffectiveDate':
                this.Record.EffectiveDate = parsed;
                break;
            case 'EndDate':
                this.Record.EndDate = parsed;
                break;
            case 'TerminatedDate':
                this.Record.TerminatedDate = parsed;
                break;
        }
    }

    /* EndsInText removed with the hint it fed (issue #28 item 20): the countdown is stated once, in
     * the header, where it is visible without opening a tab. The hero keeps its own copy. */
}

/* ────────────────────────────────────────────────────────────────────────────
 * 4 · Lineage — change orders and supersession, read-only
 * ──────────────────────────────────────────────────────────────────────────── */

@RegisterClassEx(BaseFormPanel, {
    key: 'contracts:lineage',
    skipNullKeyWarning: true,
    metadata: {
        entity: MJC_ENTITIES.Contract,
        slot: 'after-related',
        sortKey: 65,
        contributionKey: 'lineage',
        relatedEntity: MJC_ENTITIES.Contract,
        relatedJoinField: 'ParentContractID',
        // NO `inclusion: 'Primary'` — and that omission is what puts Details FIRST.
        //
        // The rail is assembled as fixed BANDS, not from a sortable flat list:
        // `spec.Groups = [...leads, ...details, ...related, ...more]`
        // (`resolve-form-chrome.ts:761`). A panel joins the LEAD band purely by declaring
        // `inclusion: 'Primary'` (`isLeadContribution`, `:313`), and every lead therefore renders
        // BEFORE Details. With all of these marked Primary, Details sat fourth.
        //
        // Reordering `spec.Groups` from a `BaseFormPolicy.DecorateChrome` cannot fix that:
        // `StabilizeFirstClassGroupOrder` re-imposes the bands, and its own comment says it moves
        // groups "into the lead band before Details" — so the reorder is silently undone. Only a
        // user's drag order (`OrderChromeGroups`) outranks the bands, and that is a per-user
        // preference an app cannot ship.
        //
        // Dropping Primary moves these into the `related` band, which sorts DESCENDING by sortKey
        // (`:753`), so the numbers below are the running order after Details.
    },
})
@Component({
    selector: 'mjc-contract-lineage-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    // The tree needs a usable height of its own: it is an SVG canvas, not flow content, so with no
    // intrinsic height it draws into a zero box (and logs translate(NaN,NaN) — MJ issue 3997).
    // WHY THESE RULES EXIST — measured, not guessed, after reading FORMS_ARCHITECTURE_GUIDE §7d.
    //
    // `Variant="related-entity"` is what puts this section on the left-nav RAIL; removing it drops the
    // rail item and the panel collapses into Details (confirmed both ways in the browser). But that
    // variant's CSS was written for AG Grid: it sizes the content box with `height:auto; min-height:0;
    // overflow:hidden` and restores a usable height for exactly ONE child selector —
    //
    //     .mj-forms-panel--related .mj-forms-panel-content > mj-explorer-entity-data-grid { height:100% }
    //
    // Any other child gets no height, and with `overflow:hidden` above it the panel renders BLANK while
    // every node sits in the DOM. So this mirrors MJ's own rule for our content instead of inventing a
    // different sizing scheme (an earlier attempt using `flex: 1 1 auto` was wrong — the content box is
    // not the flex parent that assumes).
    //
    // The host and the slot are both `display: contents` BY DESIGN (§7d), so they contribute no box and
    // `.mjc-body` is the real layout child of the content box. That is also why measuring the host's
    // height proves nothing.
    styles: [`
        /* A PINNED FLOOR, not a percentage. height:100% cannot work here: it resolves against
           .mj-forms-panel-content, which the variant sets to height:auto, and 100% of auto collapses
           straight back to auto - measured blank. AG Grid escapes this because the grid supplies its
           own intrinsic height; a plain div does not. A px min-height resolves regardless of what the
           parent computes to, and stays under the variant's own 800px cap. */
        mjc-contract-lineage-panel .mjc-lineage-surface {
            min-height: 440px;
            overflow-y: auto;
        }
        mjc-contract-lineage-panel .mjc-lineage-parent,
        mjc-contract-lineage-panel .mjc-lineage-empty {
            margin: var(--mj-space-3) var(--mj-space-4);
        }
        mjc-contract-lineage-panel .mjc-lineage-parent-row.mj-row,
        mjc-contract-lineage-panel .mjc-lineage-empty-row.mj-row {
            min-height: 0;
            padding: 0;
            border: 0;
            background: transparent;
        }
        mjc-contract-lineage-panel .mjc-lineage-empty-text {
            color: var(--mj-text-muted);
            font-size: var(--mj-text-sm);
        }
        mjc-contract-lineage-panel mj-hierarchy-tree { display: block; min-height: 380px; }
    `],
    imports: [
        CommonModule,
        FormsModule,
        BaseFormsModule,
        HierarchyTreeComponent,
        MJSurfaceComponent,
        MJCardComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJIconComponent,
    ],
    template: `
        <mj-collapsible-panel
            SectionKey="lineage"
            SectionName="Lineage"
            Icon="fa-solid fa-sitemap"
            Variant="related-entity"
            [BadgeCount]="Count"
            [Form]="FormComponent"
            [FormContext]="FormContext">

            <mj-surface class="mjc-lineage-surface" [class.mjc-body--flush]="HasChildren" Level="bare" [Frameless]="true" Padding="none">
                @if (ParentName) {
                    <mj-card class="mjc-lineage-parent" Level="sunken" Elevation="none" Padding="sm" Gap="none">
                        <mj-row class="mjc-lineage-parent-row" Density="xs">
                            <mj-icon mjRowLeading Name="info" Size="sm" Tone="info" [Decorative]="true" />
                            <p mjRowContent class="mjc-note">
                                This is a change order to <strong>{{ ParentName }}</strong>.
                            </p>
                        </mj-row>
                    </mj-card>
                }

                <!-- The parent/child tree is MJ's, not ours: ParentContractID is an ordinary
                     self-referential hierarchy, which is exactly what mj-hierarchy-tree consumes. It
                     loads its own data from the Config, highlights the contract being viewed, and its
                     nodes NAVIGATE — the thing the hand-rolled table could never do. -->
                <mj-hierarchy-tree
                    [Config]="TreeConfig"
                    [ActiveRecordID]="Record.ID"
                    (NodeDoubleClick)="OpenNode($event)" />

                @if (!ParentName && !HasChildren) {
                    <mj-card class="mjc-lineage-empty" Level="sunken" Elevation="none" Padding="md" Gap="none">
                        <mj-row class="mjc-lineage-empty-row" Density="xs">
                            <mj-icon mjRowLeading Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            <span mjRowContent class="mjc-lineage-empty-text">
                                No parent contract, change orders, or superseding contracts.
                            </span>
                        </mj-row>
                    </mj-card>
                }
            </mj-surface>
        </mj-collapsible-panel>
    `,
})
export class MJCContractLineagePanel extends BaseFormPanel<ContractEntity> {
    private readonly cdr = inject(ChangeDetectorRef);



    /**
     * The whole tree, declared rather than fetched.
     *
     * `ParentContractID` is an ordinary self-referential hierarchy, so MJ's tree does the recursive
     * read, the expand/collapse state, the search box and — the part that matters — turns each node
     * into something you can OPEN. The hand-rolled table this replaces could show a change order's
     * number but gave no way to get to it, which is most of what a person wants from a lineage panel.
     *
     * NO `ExtraFilter`, deliberately — the component does the scoping better than a filter could. Given
     * the whole entity plus `ActiveRecordID`, it focuses this contract's subtree on its own (the header
     * reads "Focusing subtree: CTR-…") and offers "View Full Hierarchy" to widen. A filter rooted at
     * the current record would hard-hide the parent a change order needs to show ABOVE it, with no way
     * back out. Ordering is by contract number so siblings read in the order they were issued.
     */
    public get TreeConfig(): HierarchyTreeConfig {
        return {
            EntityName: MJC_ENTITIES.Contract,
            ParentField: 'ParentContractID',
            NameField: 'ContractNumber',
            SubtitleField: 'Description',
            OrderBy: 'ContractNumber ASC',
            ShowSearch: true,
            InitialExpandDepth: 2,
        };
    }

    /** Whether anything hangs beneath this contract — drives the empty state, nothing else. */
    public HasChildren = false;
    private loadStarted = false;

    /**
     * Open the contract a node stands for.
     *
     * The node carries a real `CompositeKey`, so this does not have to guess that the primary key is
     * called `ID` — the same reasoning as `MJCFkNavigateDirective`, which would break on the first
     * natural-key entity it met, and would break as a WRONG-RECORD navigation rather than an error.
     */
    public OpenNode(e: HierarchyNodeEvent): void {
        const key = e?.Node?.PrimaryKey;
        if (!key) return;
        this.FormComponent.OnFormNavigate({ Kind: 'record', EntityName: MJC_ENTITIES.Contract, PrimaryKey: key });
    }

    public get ParentName(): string { return this.Record?.ParentContract ?? ''; }


    public get Count(): number | undefined {
        this.ensureLoaded();
        return this.ChildCount > 0 ? this.ChildCount : undefined;
    }

    /** Direct children, for the badge. The TREE renders the hierarchy; this is just the count. */
    public ChildCount = 0;

    /**
     * Read the children ONCE, lazily on first template read.
     *
     * `BaseFormPanel` has no lifecycle hook of its own and the slot host sets `Record` before view init,
     * so the first template read is the earliest reliable moment. Read as a table rather than an
     * embedded grid: a grid inside a panel inside a rail section is three nested scroll contexts, and
     * the mockup renders four columns of read-only facts, which is a table.
     */
    private ensureLoaded(): void {
        if (this.loadStarted || !this.Record?.ID) return;
        this.loadStarted = true;
        void this.load();
    }

    private async load(): Promise<void> {
        const me = this.Record!.ID;
        const rv = ScopedRunView(this.FormComponent?.ProviderToUse);
        // Only the COUNT, for the badge and the empty state — mj-hierarchy-tree reads the hierarchy
        // itself from TreeConfig, so duplicating that read here would be a second source of truth.
        try {
            const r = await rv.RunView({
                EntityName: MJC_ENTITIES.Contract,
                ExtraFilter: `ParentContractID = '${me}'`,
                ResultType: 'count_only',
            });
            this.ChildCount = r?.Success ? (r.TotalRowCount ?? 0) : 0;
            this.HasChildren = this.ChildCount > 0;
        } catch {
            this.ChildCount = 0;
            this.HasChildren = false;
        }

        this.cdr.detectChanges();
    }
}


