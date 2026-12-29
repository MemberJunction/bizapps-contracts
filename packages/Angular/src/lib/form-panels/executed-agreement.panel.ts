/**
 * @fileoverview Executed agreement — mark WHICH linked file is the signed contract (golive issue 213).
 *
 * WHY THIS PANEL EXISTS. Since contracts issue 36 (golive issue 203 item 16) `vwContracts.IsAwaitingDocument`
 * clears only when a file linked to the contract carries MJ's file category named
 * 'Executed Agreement'. Files themselves attach through MJ's stock Attachments panel on the form
 * toolbar — but at 6.1.0-edge.4 that panel cannot set a file's category: its upload has no dialog to
 * put a checkbox in, its Edit Details writes only name and description, and the form container
 * passes it no default category. So the gate the migration introduced could never be satisfied from
 * the UI, and a contract whose type requires an executed document read "Awaiting document" whatever
 * was attached. This panel closes exactly that gap and nothing else: attach, remove and open stay
 * with the stock panel.
 *
 * UPLOAD AND MARK IN ONE STEP (golive #490). People attached the signed PDF from the toolbar and never
 * found the mark, so the contract stayed "awaiting". "Upload executed agreement" opens MJ's own
 * attachments component with `Config.DefaultCategoryID` set to the Executed Agreement category, which
 * makes MJ create the file already carrying it: no second step. MJ's component owns the upload, its
 * storage-account choice and its create permissions on MJ: Files and MJ: File Entity Record Links.
 * Closing it re-reads the record, because the upload may have cleared `IsAwaitingDocument`.
 *
 * THE RE-PAPERING RULE, adopted deliberately (supersede.panel.ts): ALWAYS VISIBLE, not gated on
 * EditMode. Marking writes the FILE, not this record, in its own save — it is not one of the form's
 * fields, so it is available in read mode and shown read-only while the form is editing or the
 * contract is unsaved. A contract with no primary key yet has nothing linked to mark.
 *
 * BY NAME, never by id, for the same reason the view and the migration do it that way: the category
 * row is seeded per database, so a hardcoded UUID stops matching the first time an environment is
 * rebuilt from zero. The one spelling lives in `@mj-biz-apps/contracts-entities` and a test pins it
 * to the migration seed.
 *
 * WHAT "MARKED" MEANS HERE is what the VIEW means: the linked file's category NAME is
 * 'Executed Agreement'. Mark sets `File.CategoryID` to that category's row; Unmark clears it to null
 * (a previous category, if any, is not restored — the stock panel shows and never sets one, so there
 * is nothing to restore in practice). After either write the form re-reads the record, because the
 * header chip and the Overview health line read the PERSISTED view column rather than re-deriving it.
 *
 * ASKED AT ATTACH TIME (#117). Users attached the signed PDF and stopped, leaving the contract
 * "Awaiting document". The panel listens for a file link to this contract being created or removed
 * (MJ's Attachments panel saves the `MJ: File Entity Record Links` row in the browser, which raises
 * MJ's entity event), reloads the list, and, while the contract awaits its document, asks whether
 * the new file is the executed agreement. Which file to offer is `SuggestExecutedAgreementFile`; a
 * person still confirms the mark.
 *
 * THE TERMINATION AGREEMENT is a second category on the same list: the signed agreement that ends a
 * contract before its term. A file in it is always shown with its own chip; marking one is offered
 * only when the contract has a Terminated Date or already holds such a file, because no other
 * contract has a termination agreement to mark. It does not affect `IsAwaitingDocument`.
 *
 * @module @mj-biz-apps/contracts-ng
 */
import { ChangeDetectorRef, Component, ViewEncapsulation, inject, type OnDestroy, type OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EscapeSQLString, MJEventType, MJGlobal, RegisterClassEx, UUIDsEqual, type MJEvent } from '@memberjunction/global';
import { BaseEntity, Metadata, type BaseEntityEvent, type IMetadataProvider, type RunView } from '@memberjunction/core';
import type { MJFileEntity } from '@memberjunction/core-entities';
import { BaseFormPanel, BaseFormsModule } from '@memberjunction/ng-base-forms';
import { FileStorageModule, type RecordAttachmentsConfig } from '@memberjunction/ng-file-storage';
import { MJAlertComponent, MJButtonDirective, MJRefreshButtonComponent } from '@memberjunction/ng-ui-components';
import {
    ContractEntity,
    EXECUTED_AGREEMENT_FILE_CATEGORY,
    IsExecutedAgreementCategory,
    SuggestExecutedAgreementFile,
    TERMINATION_AGREEMENT_FILE_CATEGORY,
} from '@mj-biz-apps/contracts-entities';
import { MJC_ENTITIES, MJC_FOREIGN_ENTITIES } from '../data/entity-names';
import { ScopedRunView } from '../data/provider';

/** One file linked to this contract, with the loaded entity so Mark/Unmark save exactly the row that was read. */
interface LinkedFile {
    FileID: string;
    Name: string;
    CategoryName: string | null;
    Entity: MJFileEntity;
}

/** The view's predicate for the termination-agreement category under a case-insensitive collation. */
function isTerminationAgreementCategory(categoryName: string | null | undefined): boolean {
    return (categoryName ?? '').trim().toLowerCase() === TERMINATION_AGREEMENT_FILE_CATEGORY.toLowerCase();
}
@RegisterClassEx(BaseFormPanel, {
    key: 'contracts:executed-agreement',
    skipNullKeyWarning: true,
    metadata: {
        entity: MJC_ENTITIES.Contract,
        // `after-fields` puts this in the FIELD-panel band, which the left-nav chrome collapses into the
        // single "Details" rail item, next to Re-papering (sortKey 40; higher sorts earlier).
        // After-related, not after-fields: MJ 6.2 files every before/after-fields panel, and every
        // panel that replaces a field section, inside the Details rail item. After-related keeps this
        // a rail item of its own after Details, where it sat before 6.2; the related band sorts by
        // sortKey, descending.
        slot: 'after-related',
        sortKey: 45,
        // MUST equal the panel's SectionKey — the container resolves chrome by this and builds rail
        // groups from that (see metadata/entities/.entities.json).
        contributionKey: 'executedAgreement',
    },
})
@Component({
    selector: 'mjc-contract-executed-agreement-panel',
    standalone: true,
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, BaseFormsModule, FileStorageModule, MJButtonDirective, MJAlertComponent, MJRefreshButtonComponent],
    template: `
        <mj-collapsible-panel
            SectionKey="executedAgreement"
            SectionName="Executed agreement"
            Icon="fa-solid fa-file-circle-check"
            [Form]="FormComponent"
            [FormContext]="FormContext">

            <!-- Mirrors mj-form-field's markup so this reads as an ordinary form line. It cannot BE an
                 mj-form-field: the value it edits lives on MJ: Files, not on this record. -->
            <div class="mj-forms-field">
                <div class="mjc-exec-head">
                    <label class="mj-forms-field-label">Executed agreement</label>
                    <!-- Files attach through the toolbar's Attachments panel, which tells this panel nothing:
                         closing it refreshes only the toolbar count. Without this, a file attached a moment
                         ago is not listed until the record is reloaded. -->
                    @if (CanUpload) {
                        <button mjButton variant="primary" size="sm" type="button" [disabled]="Busy"
                                (click)="OpenUpload()">
                            <i class="fa-solid fa-upload" aria-hidden="true"></i> Upload executed agreement
                        </button>
                    }
                    @if (Record.IsSaved) {
                        <mj-refresh-button Variant="flat" Size="sm" [ShowLabel]="false"
                                           Title="Reload the linked files"
                                           [Loading]="Loading" [Disabled]="Busy"
                                           (Clicked)="Refresh()" />
                    }
                </div>
                <div class="mj-forms-field-control">
                    @let files = Files;

                    @if (CanUpload) {
                        <div class="mjc-hint">Upload the signed agreement here, or attach it from the toolbar and mark it below.</div>
                    }

                    @if (Loading) {
                        <div class="mjc-hint">Loading linked files…</div>
                    } @else if (LoadError) {
                        <mj-alert Variant="warning" Size="sm" [Message]="LoadError" />
                    } @else if (!files.length) {
                        <span class="mj-forms-field-value">—</span>
                        @if (Record.IsSaved) {
                            <div class="mjc-hint">No files are linked to this contract.</div>
                        }
                    } @else {
                        <div class="mjc-table-scroll">
                        <table class="mjc-grid mjc-exec-table">
                            <thead>
                                <tr><th>File</th><th>Category</th><th></th></tr>
                            </thead>
                            <tbody>
                                @for (f of files; track f.FileID) {
                                    <tr>
                                        <td class="mjc-exec-file-cell">{{ f.Name }}</td>
                                        <td class="mjc-exec-cat-cell">
                                            @if (IsExecutedAgreement(f)) {
                                                <span class="mjc-chip mjc-chip--ok">
                                                    <i class="fa-solid fa-file-circle-check" aria-hidden="true"></i> Executed agreement
                                                </span>
                                            } @else if (IsTerminationAgreement(f)) {
                                                <span class="mjc-chip mjc-chip--ok">
                                                    <i class="fa-solid fa-file-circle-xmark" aria-hidden="true"></i> Termination agreement
                                                </span>
                                            } @else if (f.CategoryName) {
                                                <span class="mjc-chip mjc-chip--muted">{{ f.CategoryName }}</span>
                                            } @else {
                                                <span class="mjc-muted">—</span>
                                            }
                                        </td>
                                        <td class="mjc-exec-actions-cell">
                                            @if (CanMark) {
                                                <div class="mjc-exec-actions">
                                                @if (IsExecutedAgreement(f)) {
                                                    <button mjButton variant="flat" size="sm" type="button" [disabled]="Busy"
                                                            (click)="Unmark(f)"
                                                            [attr.aria-label]="'Unmark ' + f.Name + ' as the executed agreement'">
                                                        Unmark
                                                    </button>
                                                } @else if (IsTerminationAgreement(f)) {
                                                    <button mjButton variant="flat" size="sm" type="button" [disabled]="Busy"
                                                            (click)="UnmarkTermination(f)"
                                                            [attr.aria-label]="'Unmark ' + f.Name + ' as the termination agreement'">
                                                        Unmark
                                                    </button>
                                                } @else {
                                                    <button mjButton variant="primary" size="sm" type="button"
                                                            [disabled]="Busy || !CategoryID"
                                                            (click)="Mark(f)"
                                                            [attr.aria-label]="'Mark ' + f.Name + ' as the executed agreement'">
                                                        Mark as executed agreement
                                                    </button>
                                                    @if (ShowTermination) {
                                                        <button mjButton variant="flat" size="sm" type="button"
                                                                [disabled]="Busy || !TerminationCategoryID"
                                                                (click)="MarkTermination(f)"
                                                                [attr.aria-label]="'Mark ' + f.Name + ' as the termination agreement'">
                                                            Mark as termination agreement
                                                        </button>
                                                    }
                                                }
                                                </div>
                                            }
                                        </td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                        </div>
                    }

                    <!-- The Re-papering rule: read-only while editing or unsaved, with the same two chips. -->
                    @if (ReadOnly) {
                        <span class="mjc-chip mjc-chip--muted">
                            {{ Record.IsSaved ? 'Finish editing to change' : 'Save this contract first' }}
                        </span>
                    } @else {
                        @if (!CanUpdateFiles) {
                            <div class="mjc-hint">
                                You don't have permission to mark a file as the executed agreement.
                                Please contact your administrator if you need access.
                            </div>
                        } @else if (CategoryMissing) {
                            <mj-alert Variant="warning" Size="sm"
                                      [Message]="'The file category named ' + CategoryName + ' does not exist on this database, so nothing can be marked. The contracts migration V202609010100 seeds it.'" />
                        }
                        @if (ShowTermination && CanUpdateFiles && !LoadError && !Loading && !TerminationCategoryID) {
                            <mj-alert Variant="warning" Size="sm"
                                      [Message]="'The file category named ' + TerminationCategoryName + ' does not exist on this database, so no file can be marked as the termination agreement. It ships in the contracts metadata.'" />
                        }
                        @if (Unreadable) {
                            <div class="mjc-hint">
                                {{ Unreadable }} linked file(s) could not be read and are not listed — reading MJ: Files needs
                                read permission on that entity.
                            </div>
                        }
                        @let suggested = Suggested;
                        @if (suggested && CanMark) {
                            <div class="mjc-exec-suggest" role="status">
                                <span>
                                    Is <strong>{{ suggested.Name }}</strong> the signed agreement? Marking it clears
                                    “Awaiting document”.
                                </span>
                                <span class="mjc-exec-suggest__actions">
                                    <button mjButton variant="primary" size="sm" type="button"
                                            [disabled]="Busy || !CategoryID" (click)="Mark(suggested)">
                                        Yes, mark it
                                    </button>
                                    <button mjButton variant="flat" size="sm" type="button" [disabled]="Busy"
                                            (click)="Dismiss(suggested)">
                                        Not this file
                                    </button>
                                </span>
                            </div>
                        }
                        @if (ActionError) { <mj-alert Variant="error" Size="sm" [Message]="ActionError" /> }
                        @if (ActionOk) { <mj-alert Variant="success" Size="sm" [Message]="ActionOk" /> }
                    }

                    <div class="mjc-hint">
                        “Awaiting document” clears when a linked file is marked as the executed agreement. Removing
                        and opening files stays with the Attachments button on the toolbar.
                    </div>
                    @if (ShowTermination) {
                        <div class="mjc-hint">
                            This contract has a Terminated Date or a termination agreement on file: the signed
                            early-termination agreement is the linked file marked as the termination agreement.
                        </div>
                    }
                </div>
            </div>
        </mj-collapsible-panel>

        <!-- MJ's attachments component, opened by "Upload executed agreement": every file uploaded
             through it is created in the Executed Agreement category. -->
        @if (UploadOpen && Record.IsSaved) {
            <mj-record-attachments
                [Record]="Record"
                [Visible]="true"
                [Config]="UploadConfig"
                Title="Upload executed agreement"
                (PanelClosed)="OnUploadClosed()" />
        }
    `,
    styles: [`
        .mjc-exec-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--mj-space-2); }
        .mjc-exec-head > .mj-forms-field-label { margin-right: auto; }
        .mjc-exec-suggest {
            display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--mj-space-2);
            margin-top: var(--mj-space-2); padding: var(--mj-space-2) var(--mj-space-3);
            border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md);
            background: var(--mj-bg-surface-sunken);
        }
        .mjc-exec-suggest__actions { display: flex; gap: var(--mj-space-2); }
        .mjc-exec-file-cell { overflow-wrap: anywhere; }
        .mjc-exec-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--mj-space-2); }
        @media (max-width: 640px) {
            table.mjc-exec-table thead {
                position: absolute;
                width: 1px;
                height: 1px;
                padding: 0;
                margin: -1px;
                overflow: hidden;
                clip: rect(0, 0, 0, 0);
                white-space: nowrap;
                border: 0;
            }
            table.mjc-exec-table,
            table.mjc-exec-table tbody,
            table.mjc-exec-table tr,
            table.mjc-exec-table td {
                display: block;
                width: 100%;
                box-sizing: border-box;
            }
            table.mjc-exec-table tr {
                padding: var(--mj-space-3) 0;
                border-bottom: 1px solid var(--mj-border-subtle);
            }
            table.mjc-exec-table tr:last-child {
                border-bottom: 0;
            }
            table.mjc-exec-table td {
                padding: var(--mj-space-1) 0;
                border-bottom: 0;
            }
            .mjc-exec-file-cell {
                font-weight: 600;
            }
        }
    `],
})
export class MJCContractExecutedAgreementPanel extends BaseFormPanel<ContractEntity> implements OnInit, OnDestroy {
    private readonly cdr = inject(ChangeDetectorRef);
    /** Typed structurally: rxjs is not a declared dependency of this package (see fk-navigate.directive.ts). */
    private entityEvents: { unsubscribe(): void } | null = null;
    /** The file whose link to this contract was created most recently in this session (#117). */
    private justAttachedFileID: string | null = null;
    /** Files the person answered "Not this file" for, so they are not offered again. */
    private dismissedIDs: string[] = [];

    /** The category's display name, for copy. */
    public readonly CategoryName = EXECUTED_AGREEMENT_FILE_CATEGORY;
    /** The `MJ: File Categories` row named {@link EXECUTED_AGREEMENT_FILE_CATEGORY}, resolved per load; null when absent. */
    public CategoryID: string | null = null;
    /** True after a successful load that found no category row — a database the migration has not reached. */
    public CategoryMissing = false;
    public readonly TerminationCategoryName = TERMINATION_AGREEMENT_FILE_CATEGORY;
    /** The `MJ: File Categories` row named {@link TERMINATION_AGREEMENT_FILE_CATEGORY}, resolved per load; null when absent. */
    public TerminationCategoryID: string | null = null;
    public Loading = false;
    /** True while a Mark/Unmark is in flight, so a button cannot be double-fired. */
    public Busy = false;
    /** Why the list is empty, when the reason is a failed read rather than genuinely nothing. */
    public LoadError = '';
    public ActionError = '';
    /** Confirmation, so a working mark is never indistinguishable from a silent no-op. */
    public ActionOk = '';
    /** Links whose file row did not come back — most likely no read permission on MJ: Files. */
    public Unreadable = 0;
    /** Whether MJ's attachments component is open for an executed-agreement upload. */
    public UploadOpen = false;
    /** Set when the upload opens, so the component's input does not change identity on every check. */
    public UploadConfig: RecordAttachmentsConfig = {};

    private _files: LinkedFile[] = [];
    /**
     * WHICH contract the list was loaded for, not merely whether it was (the #28 item 23 lesson): the
     * form reuses this instance when it navigates to another contract, and a boolean would keep the
     * previous contract's files on screen.
     */
    private loadedFor: string | null = null;

    /** The linked files. Loaded on first read; no EditMode gate, because the panel is always shown. */
    public get Files(): LinkedFile[] {
        const id = this.Record?.ID;
        if (id && this.loadedFor !== id) {
            this.loadedFor = id;
            this.justAttachedFileID = null;
            this.dismissedIDs = [];
            void this.load();
        }
        return this._files;
    }

    /** The file to ask about, or null (#117). The rule is `SuggestExecutedAgreementFile`. */
    public get Suggested(): LinkedFile | null {
        const id = SuggestExecutedAgreementFile({
            isAwaitingDocument: this.Record?.IsAwaitingDocument === true,
            files: this._files,
            justAttachedFileID: this.justAttachedFileID,
            dismissedIDs: this.dismissedIDs,
        });
        return id ? (this._files.find((f) => f.FileID === id) ?? null) : null;
    }

    public ngOnInit(): void {
        this.entityEvents = MJGlobal.Instance.GetEventListener(false).subscribe((e) => this.onEntityEvent(e));
    }

    public ngOnDestroy(): void {
        this.entityEvents?.unsubscribe();
        this.entityEvents = null;
    }

    /** "Not this file": stop offering it. Marking stays available on its row. */
    public Dismiss(file: LinkedFile): void {
        this.dismissedIDs = [...this.dismissedIDs, file.FileID];
    }

    /** Read-only while the form is editing or the contract has never been saved — the Re-papering rule. */
    public get ReadOnly(): boolean {
        return this.EditMode || !this.Record?.IsSaved;
    }

    /** Whether the buttons render at all: writable, permitted, and a category row to point at. */
    public get CanMark(): boolean {
        return !this.ReadOnly && this.CanUpdateFiles && !this.LoadError;
    }

    /**
     * Whether this user may change a file's category — the `MJ: Files` entity's update permission, which
     * is the platform's own allow/deny aggregation across the user's roles. FALSE on any doubt: a hidden
     * button and a sentence saying why beat a button that fails.
     */
    public get CanUpdateFiles(): boolean {
        const provider = this.provider;
        const user = provider.CurrentUser;
        if (!user) return false;
        const files = provider.EntityByName(MJC_FOREIGN_ENTITIES.File);
        return files?.GetUserPermisions(user).CanUpdate === true;
    }

    /**
     * Whether "Upload executed agreement" shows: a saved contract outside edit mode, and a category row
     * to put the upload in. Create permission is MJ's component's to check; it disables its uploader.
     */
    public get CanUpload(): boolean {
        return !this.ReadOnly && !!this.CategoryID && !this.LoadError;
    }

    public OpenUpload(): void {
        if (!this.CategoryID) return;
        this.ActionOk = '';
        this.ActionError = '';
        this.UploadConfig = { DefaultCategoryID: this.CategoryID };
        this.UploadOpen = true;
    }

    /** The upload may have cleared `IsAwaitingDocument`: re-read the record, which reloads this list too. */
    public async OnUploadClosed(): Promise<void> {
        this.UploadOpen = false;
        await this.reReadRecord();
        this.cdr.detectChanges();
    }

    public IsExecutedAgreement(file: LinkedFile): boolean {
        return IsExecutedAgreementCategory(file.CategoryName);
    }

    /**
     * A file link to THIS contract was created or removed — most often by the toolbar's Attachments
     * panel, which tells this panel nothing directly. Reload the list; on a create, remember the file
     * so `Suggested` can ask about it (#117).
     */
    private onEntityEvent(e: MJEvent): void {
        if (e.event !== MJEventType.ComponentEvent || e.eventCode !== BaseEntity.BaseEventCode) return;
        const ev = e.args as BaseEntityEvent | undefined;
        if (ev?.type !== 'save' && ev?.type !== 'delete') return;
        const link = ev.baseEntity;
        if (link?.EntityInfo?.Name !== MJC_FOREIGN_ENTITIES.FileEntityRecordLink) return;

        const record = this.Record;
        if (!record?.IsSaved) return;
        if (!UUIDsEqual(String(link.Get('EntityID') ?? ''), record.EntityInfo.ID)) return;
        if (!UUIDsEqual(String(link.Get('RecordID') ?? ''), record.ID)) return;

        if (ev.type === 'save' && ev.saveSubType === 'create') {
            this.justAttachedFileID = String(link.Get('FileID') ?? '') || null;
        }
        this.ActionOk = '';
        void this.load();
    }

    public IsTerminationAgreement(file: LinkedFile): boolean {
        return isTerminationAgreementCategory(file.CategoryName);
    }

    /**
     * Whether the termination-agreement controls and copy show: only a contract with a Terminated Date,
     * or one that already holds a file in that category, has a termination agreement to point at.
     */
    public get ShowTermination(): boolean {
        return this.Record?.TerminatedDate != null || this._files.some((f) => this.IsTerminationAgreement(f));
    }

    /** The form's toolbar Refresh, or a refresh this panel triggered after a write: re-read the list. */
    public override OnRecordRefreshed(): void {
        void this.load();
    }

    /** The panel's own refresh button — the list only, since attaching a file does not change the record. */
    public async Refresh(): Promise<void> {
        this.ActionOk = '';
        this.ActionError = '';
        await this.load();
    }

    public async Mark(file: LinkedFile): Promise<void> {
        if (!this.CategoryID) return;
        await this.setCategory(file, this.CategoryID, `Marked — ${file.Name} is the executed agreement.`);
    }

    public async Unmark(file: LinkedFile): Promise<void> {
        await this.setCategory(file, null, `Unmarked — ${file.Name} is no longer the executed agreement.`);
    }

    public async MarkTermination(file: LinkedFile): Promise<void> {
        if (!this.TerminationCategoryID) return;
        await this.setCategory(file, this.TerminationCategoryID, `Marked — ${file.Name} is the termination agreement.`);
    }

    public async UnmarkTermination(file: LinkedFile): Promise<void> {
        await this.setCategory(file, null, `Unmarked — ${file.Name} is no longer the termination agreement.`);
    }

    /** The host form's provider, so this panel reads and writes wherever the record it is showing came from. */
    private get provider(): IMetadataProvider {
        return this.FormComponent?.ProviderToUse ?? Metadata.Provider;
    }

    /**
     * Write the category on the FILE, then re-read the RECORD. `Save()` does not throw; it returns false
     * and leaves the reason on `LatestResult`. On failure the in-memory entity is reverted so the row
     * does not claim a category the database refused.
     */
    private async setCategory(file: LinkedFile, categoryID: string | null, okMessage: string): Promise<void> {
        this.Busy = true;
        this.ActionError = '';
        this.ActionOk = '';
        try {
            file.Entity.CategoryID = categoryID;
            if (!(await file.Entity.Save())) {
                file.Entity.Revert();
                throw new Error(file.Entity.LatestResult?.CompleteMessage || 'The file could not be saved.');
            }
            this.ActionOk = okMessage;
            await this.reReadRecord();
        } catch (e) {
            this.ActionError = e instanceof Error ? e.message : String(e);
        } finally {
            this.Busy = false;
            this.cdr.detectChanges();
        }
    }

    /**
     * The header chip and the Overview read `IsAwaitingDocument` off the PERSISTED view column, so the
     * record has to come back from the database. `RefreshRecord()` also notifies every panel through
     * `OnRecordRefreshed`, which is how this list reloads; when it declines (editing, unsaved, or no
     * form host) the list is reloaded directly so the row at least shows what was written.
     */
    private async reReadRecord(): Promise<void> {
        const refreshed = this.FormComponent ? await this.FormComponent.RefreshRecord() : false;
        if (!refreshed) await this.load();
    }

    /** Both category rows + record links batched in one `RunViews` call, then the files they name (skipped when nothing is linked). */
    private async load(): Promise<void> {
        if (!this.Record?.IsSaved) return;
        this.Loading = true;
        try {
            const rv = ScopedRunView(this.FormComponent?.ProviderToUse);
            const entityID = this.Record.EntityInfo.ID;
            const [categoryResult, terminationResult, linksResult] = await rv.RunViews([
                {
                    EntityName: MJC_FOREIGN_ENTITIES.FileCategory,
                    Fields: ['ID', 'Name'],
                    ExtraFilter: `Name = '${EscapeSQLString(EXECUTED_AGREEMENT_FILE_CATEGORY)}'`,
                    ResultType: 'simple',
                },
                {
                    EntityName: MJC_FOREIGN_ENTITIES.FileCategory,
                    Fields: ['ID', 'Name'],
                    ExtraFilter: `Name = '${EscapeSQLString(TERMINATION_AGREEMENT_FILE_CATEGORY)}'`,
                    ResultType: 'simple',
                },
                {
                    EntityName: MJC_FOREIGN_ENTITIES.FileEntityRecordLink,
                    Fields: ['ID', 'FileID'],
                    ExtraFilter: `EntityID = '${EscapeSQLString(entityID)}' AND RecordID = '${EscapeSQLString(this.Record.ID)}'`,
                    ResultType: 'simple',
                },
            ]);
            if (!categoryResult?.Success) {
                throw new Error(categoryResult?.ErrorMessage || 'file categories could not be read');
            }
            const categoryRows = categoryResult.Results as Array<{ ID: string; Name: string }>;
            this.CategoryID = categoryRows[0]?.ID ?? null;
            this.CategoryMissing = !this.CategoryID;

            if (!terminationResult?.Success) {
                throw new Error(terminationResult?.ErrorMessage || 'file categories could not be read');
            }
            const terminationRows = terminationResult.Results as Array<{ ID: string; Name: string }>;
            this.TerminationCategoryID = terminationRows[0]?.ID ?? null;

            if (!linksResult?.Success) {
                throw new Error(linksResult?.ErrorMessage || 'file links could not be read');
            }
            const linkRows = linksResult.Results as Array<{ ID: string; FileID: string }>;
            this._files = await this.loadFilesByLinks(rv, linkRows);
            // A later success clears an earlier failure, and clears it HERE rather than at the top of the
            // try, so a reload does not blank the explanation while it is in flight.
            this.LoadError = '';
        } catch (e) {
            // Do NOT swallow this: an empty list and a failed read look identical on screen, and the
            // difference is the whole diagnosis.
            this._files = [];
            this.LoadError = `Could not read the files linked to this contract: ${e instanceof Error ? e.message : String(e)}`;
            this.loadedFor = null; // let the next read retry
        } finally {
            this.Loading = false;
            this.cdr.detectChanges();
        }
    }

    /**
     * Load the `MJ: Files` entities named by `links`.
     * `entity_object` on the files is load-bearing: Mark/Unmark save the very entity that was read.
     */
    private async loadFilesByLinks(
        rv: RunView,
        linkRows: ReadonlyArray<{ ID: string; FileID: string }>,
    ): Promise<LinkedFile[]> {
        this.Unreadable = 0;
        if (!linkRows.length) return [];

        const ids = linkRows.map((l) => `'${EscapeSQLString(l.FileID)}'`).join(',');
        const files = await rv.RunView<MJFileEntity>({
            EntityName: MJC_FOREIGN_ENTITIES.File,
            ExtraFilter: `ID IN (${ids})`,
            OrderBy: 'Name ASC',
            ResultType: 'entity_object',
        });
        if (!files?.Success) throw new Error(files?.ErrorMessage || 'file details could not be read');
        this.Unreadable = Math.max(0, linkRows.length - files.Results.length);
        return files.Results.map((f) => ({ FileID: f.ID, Name: f.Name, CategoryName: f.Category, Entity: f }));
    }
}
