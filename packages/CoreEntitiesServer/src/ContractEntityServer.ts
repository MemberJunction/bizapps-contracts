/**
 * @fileoverview `ContractEntityServer` — the rules that CANNOT run in a browser.
 *
 * Registered later than the shared `ContractEntity`, so MJ's ClassFactory resolves this one on the
 * server while the browser keeps the shared class (plan §6.3). Everything a client should be able to
 * preflight lives on the shared class instead; what is here needs a lock or a cross-entity read.
 *
 * @module @mj-biz-apps/contracts-core-entities-server
 */
import {
    BaseEntity,
    type DatabaseProviderBase,
    type EntityDeleteOptions,
    LogError,
    type PlatformSQL,
    ValidationErrorInfo,
    ValidationErrorType,
    ValidationResult,
} from '@memberjunction/core';
import { RegisterClass, UUIDsEqual } from '@memberjunction/global';
import {
    BuildCurrentTemplateFilter,
    ContractEntity,
    ContractsEngineBase,
    CurrentTemplateOrderBy,
    IsSameContractLevel,
    MayWriteDefaultTemplate,
} from '@mj-biz-apps/contracts-entities';
import { GuardedDelete, plural } from './delete-guard.js';
import { ApplyContractRenewalTerms, E_CONTRACT_ORDER, type RenewalTermsOutcome, ReportRenewalTermsOutcome } from './renewal-terms.js';
import {
    CompleteRenewalWindowNotificationsForContract,
    IsEndDateExtended,
    NotifyNonRenewalRecorded,
} from './contracts-notifications.js';

/**
 * The template a contract being CREATED should carry when its creator named none, or null to leave
 * the field alone (golive #269).
 *
 * WHY THE SERVER DEFAULTS AT ALL. #218 put this default in the Agreement panel, so a contract made
 * anywhere else — Closed Won in sales, an import, a script — reached `ValidateAsync` with no
 * template, and every Order Form or Payment Link among them was refused by the `TemplateRequired`
 * rule. Defaulting here gives every creation path the same starting value as the form.
 *
 * Same decisions as the panel, read from the same place: {@link MayWriteDefaultTemplate} says the
 * field may be written, `TemplateRequired` says the type wants a template, and the caller's query
 * uses `CurrentTemplateFilter` / `CurrentTemplateOrderBy`. With no persisted default to revisit,
 * "ours" never applies, so only an empty field on an unsaved contract qualifies — a value any caller
 * supplied is never replaced.
 *
 * NO CANDIDATE IS NOT AN ERROR HERE. It returns null, the field stays empty, and `ValidateAsync`
 * refuses the save — the same outcome as before this default existed, with a message
 * ({@link TemplateRequiredMessage}) that says no usable template exists rather than asking for a choice.
 *
 * Takes its two reads as callbacks so a unit test can assert which of them run without a provider.
 * The type is read only when the field is writable, so a saved contract pays nothing.
 */
export async function ResolveServerDefaultTemplate(
    state: { isSaved: boolean; contractTypeID: string | null | undefined; currentTemplateID: string | null | undefined },
    readTemplateRequired: () => Promise<boolean>,
    readCurrentTemplateID: () => Promise<string | null>,
): Promise<string | null> {
    if (!(state.contractTypeID ?? '').trim()) return null;
    if (!MayWriteDefaultTemplate({ isSaved: state.isSaved, currentTemplateID: state.currentTemplateID, lastDefaultedID: null })) {
        return null;
    }
    if (!(await readTemplateRequired())) return null;
    return (await readCurrentTemplateID()) ?? null;
}

/**
 * The R-4 refusal for a contract whose type requires a template and carries none.
 *
 * WHY TWO MESSAGES. A fresh install ships no template — `metadata/` carries template TYPES, never one
 * organisation's agreement (docs/database-migrations.md) — so until someone publishes one, every
 * contract of a template-requiring type is refused, including one created by another app with no form
 * to choose from. "Choose the template" names a choice that does not exist; the message has to say
 * what to set up instead (#95).
 *
 * `usableTemplateExists` is the same question the server default asks: is there a Published template
 * with a document or source URL.
 */
export function TemplateRequiredMessage(typeName: string, usableTemplateExists: boolean): string {
    if (usableTemplateExists) {
        return (
            `A ${typeName} must reference the agreement version it incorporates. Choose the template ` +
            `whose standard terms this contract is written against.`
        );
    }
    return (
        `A ${typeName} must reference the agreement version it incorporates, and no Published template ` +
        `with a document or source URL exists yet. Publish one under Templates, then save again.`
    );
}

/**
 * Whether a foreign key is being CHOSEN right now, as opposed to merely being present.
 *
 * A free function so it can be unit-tested against a duck-typed record without a provider — the same
 * reason `ValidateValueLists` and `ExplainMissingRequiredFields` are free functions. The semantics
 * are the whole point and they are easy to get subtly wrong, so they are pinned by tests rather than
 * by this comment:
 *
 *   · NEW record          -> any value is a new selection.  (accounting's identity lock skips this
 *                            case, correctly for its purpose and wrongly for ours)
 *   · SAVED, key changed  -> a new selection.
 *   · SAVED, key the same -> NOT a new selection, whatever the referenced row now says.
 *
 * The comparison is case-insensitive and string-wise because these are UUIDs, which MJ can hand back
 * in either casing depending on how the record was loaded (MJ's UUID_COMPARISON_GUIDE). A `!==` here
 * would report a change on a record nobody touched.
 */
export function IsNewlySelected(entity: BaseEntity, fieldName: string): boolean {
    if (!entity.IsSaved) return true;
    const field = entity.GetFieldByName(fieldName);
    if (!field) return false;
    return String(field.OldValue ?? '').toLowerCase() !== String(field.Value ?? '').toLowerCase();
}

/** The columns of `ContractType` this class reads, in one shot. */
type ContractTypeRule = {
    Name: string;
    /** R-4: may NOT name a ParentContractID. Mutually exclusive with MustBeChild. */
    MustBeRoot: boolean;
    /** R-4: MUST name one. */
    MustBeChild: boolean;
    /** R-4: must carry its own ContractTemplateID. */
    TemplateRequired: boolean;
    /** #114: which ContractTemplateType this contract type incorporates by default when TemplateRequired = 1. */
    ContractTemplateTypeID: string | null;
    /** R-5: 'Active' | 'Inactive'. */
    Status: string | null;
};

/** A retired lookup row. The string is the value the `IN (...)` CHECK constrains `Status` to. */
const RETIRED = 'Inactive';

/** Guards an ID before it is interpolated into the R-3 lineage walk. */
const UUID_SHAPE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/**
 * The call that mints a contract number, one form per database.
 *
 * SQL Server: `spAssignNextContractNumber` is a procedure with one OUTPUT parameter, which only a
 * T-SQL batch can read — DECLARE, EXEC … OUTPUT, SELECT.
 *
 * PostgreSQL: a function of the same name, taking nothing and returning the formatted number, ships
 * in the PostgreSQL baseline (`migrations-pg/`). A PostgreSQL function is called from a SELECT, so
 * the call shape differs even though the object and its contract do not. The schema is unquoted and
 * the function name quoted, the converter's convention: it folds the schema to lowercase and keeps
 * object names' case. The alias is quoted so the row key keeps its case instead of folding to
 * `contractnumber`.
 */
export const ASSIGN_CONTRACT_NUMBER_SQL: PlatformSQL = {
    default: `DECLARE @contractNumber NVARCHAR(50);
             EXEC __mj_BizAppsContracts.spAssignNextContractNumber @ContractNumber = @contractNumber OUTPUT;
             SELECT @contractNumber AS ContractNumber;`,
    postgresql: `SELECT __mj_bizappscontracts."spAssignNextContractNumber"() AS "ContractNumber";`,
};

/**
 * The R-3 cycle probe: walk up `column` from `startID` and return the chain if it reaches `selfID`.
 *
 * Same walk on both databases; PostgreSQL needs `WITH RECURSIVE`, `||` for concatenation, `LIMIT 1`
 * and quoted identifiers (the converter quotes table and column names). The aliases are quoted so the
 * row keys stay `Chain` and `Depth` instead of folding to lowercase.
 *
 * Callers check both IDs against `UUID_SHAPE` first; `column` comes from a fixed internal list.
 */
export function lineageProbeSQL(
    column: 'ParentContractID' | 'SupersededByContractID',
    startID: string,
    selfID: string,
): PlatformSQL {
    return {
        default: `WITH lineage AS (
                 SELECT [ID], [${column}], 1 AS Depth,
                        CAST([ContractNumber] AS NVARCHAR(MAX)) AS Chain
                   FROM __mj_BizAppsContracts.[Contract]
                  WHERE [ID] = '${startID}'
                 UNION ALL
                 SELECT c.[ID], c.[${column}], l.Depth + 1,
                        CAST(l.Chain + N' -> ' + c.[ContractNumber] AS NVARCHAR(MAX))
                   FROM __mj_BizAppsContracts.[Contract] c
                   JOIN lineage l ON c.[ID] = l.[${column}]
                  WHERE l.Depth < 50
             )
             SELECT TOP 1 Chain, Depth FROM lineage WHERE [ID] = '${selfID}' ORDER BY Depth;`,
        postgresql: `WITH RECURSIVE lineage AS (
                 SELECT "ID", "${column}", 1 AS "Depth",
                        "ContractNumber"::text AS "Chain"
                   FROM __mj_bizappscontracts."Contract"
                  WHERE "ID" = '${startID}'
                 UNION ALL
                 SELECT c."ID", c."${column}", l."Depth" + 1,
                        l."Chain" || ' -> ' || c."ContractNumber"
                   FROM __mj_bizappscontracts."Contract" c
                   JOIN lineage l ON c."ID" = l."${column}"
                  WHERE l."Depth" < 50
             )
             SELECT "Chain", "Depth" FROM lineage WHERE "ID" = '${selfID}' ORDER BY "Depth" LIMIT 1;`,
    };
}

/**
 * The R-4 tree-wide count: the modifications that clearing `templateID` from `contractID` would orphan.
 *
 * A modification is counted when it sits on `contractID` or any contract below it (walking
 * `ParentContractID` down, depth-capped at 50 like the ancestor walks), cites a provision of
 * `templateID`, and no OTHER contract at or above its own contract still references `templateID`.
 * The saving contract is excluded from that ancestor check because during validation its row still
 * holds the template being cleared. A child that references the template itself, or sits under
 * another contract that does, keeps its modifications reachable and is not counted.
 *
 * Returns `Hits` (modifications on `contractID` itself) and `ChildHits` (modifications on contracts
 * below it), so the message can say where to look.
 *
 * A `RunView` cannot replace this: the modifications view carries no template column and the walk is
 * recursive, both dialect-specific. `SUM` comes back as a string from the PostgreSQL driver (bigint),
 * which the caller's `Number()` handles.
 *
 * Callers check both IDs against `UUID_SHAPE` first.
 */
export function modificationsAgainstTemplateSQL(contractID: string, templateID: string): PlatformSQL {
    return {
        default: `WITH subtree AS (
                 SELECT [ID], 1 AS Depth
                   FROM __mj_BizAppsContracts.[Contract]
                  WHERE [ID] = '${contractID}'
                 UNION ALL
                 SELECT c.[ID], s.Depth + 1
                   FROM __mj_BizAppsContracts.[Contract] c
                   JOIN subtree s ON c.[ParentContractID] = s.[ID]
                  WHERE s.Depth < 50
             ),
             hits AS (
                 SELECT m.[ContractID]
                   FROM __mj_BizAppsContracts.[ContractTemplateModification] m
                   JOIN __mj_BizAppsContracts.[ContractTemplateProvision] p ON p.[ID] = m.[ContractTemplateProvisionID]
                   JOIN subtree s ON s.[ID] = m.[ContractID]
                  WHERE p.[ContractTemplateID] = '${templateID}'
             ),
             ancestry AS (
                 SELECT o.[ContractID] AS Origin, c.[ID], c.[ParentContractID], c.[ContractTemplateID], 1 AS Depth
                   FROM (SELECT DISTINCT [ContractID] FROM hits) o
                   JOIN __mj_BizAppsContracts.[Contract] c ON c.[ID] = o.[ContractID]
                 UNION ALL
                 SELECT a.Origin, c.[ID], c.[ParentContractID], c.[ContractTemplateID], a.Depth + 1
                   FROM __mj_BizAppsContracts.[Contract] c
                   JOIN ancestry a ON c.[ID] = a.[ParentContractID]
                  WHERE a.Depth < 50
             ),
             covered AS (
                 SELECT DISTINCT a.Origin
                   FROM ancestry a
                  WHERE a.[ID] <> '${contractID}' AND a.[ContractTemplateID] = '${templateID}'
             )
             SELECT COALESCE(SUM(CASE WHEN h.[ContractID] = '${contractID}' THEN 1 ELSE 0 END), 0)  AS Hits,
                    COALESCE(SUM(CASE WHEN h.[ContractID] <> '${contractID}' THEN 1 ELSE 0 END), 0) AS ChildHits
               FROM hits h
              WHERE NOT EXISTS (SELECT 1 FROM covered cv WHERE cv.Origin = h.[ContractID]);`,
        postgresql: `WITH RECURSIVE subtree AS (
                 SELECT "ID", 1 AS "Depth"
                   FROM __mj_bizappscontracts."Contract"
                  WHERE "ID" = '${contractID}'
                 UNION ALL
                 SELECT c."ID", s."Depth" + 1
                   FROM __mj_bizappscontracts."Contract" c
                   JOIN subtree s ON c."ParentContractID" = s."ID"
                  WHERE s."Depth" < 50
             ),
             hits AS (
                 SELECT m."ContractID"
                   FROM __mj_bizappscontracts."ContractTemplateModification" m
                   JOIN __mj_bizappscontracts."ContractTemplateProvision" p ON p."ID" = m."ContractTemplateProvisionID"
                   JOIN subtree s ON s."ID" = m."ContractID"
                  WHERE p."ContractTemplateID" = '${templateID}'
             ),
             ancestry AS (
                 SELECT o."ContractID" AS "Origin", c."ID", c."ParentContractID", c."ContractTemplateID", 1 AS "Depth"
                   FROM (SELECT DISTINCT "ContractID" FROM hits) o
                   JOIN __mj_bizappscontracts."Contract" c ON c."ID" = o."ContractID"
                 UNION ALL
                 SELECT a."Origin", c."ID", c."ParentContractID", c."ContractTemplateID", a."Depth" + 1
                   FROM __mj_bizappscontracts."Contract" c
                   JOIN ancestry a ON c."ID" = a."ParentContractID"
                  WHERE a."Depth" < 50
             ),
             covered AS (
                 SELECT DISTINCT a."Origin"
                   FROM ancestry a
                  WHERE a."ID" <> '${contractID}' AND a."ContractTemplateID" = '${templateID}'
             )
             SELECT COALESCE(SUM(CASE WHEN h."ContractID" = '${contractID}' THEN 1 ELSE 0 END), 0)  AS "Hits",
                    COALESCE(SUM(CASE WHEN h."ContractID" <> '${contractID}' THEN 1 ELSE 0 END), 0) AS "ChildHits"
               FROM hits h
              WHERE NOT EXISTS (SELECT 1 FROM covered cv WHERE cv."Origin" = h."ContractID");`,
    };
}

/** What clearing a template would orphan: modifications on the contract itself, and below it. */
export interface TemplateClearCounts {
    Hits: number;
    ChildHits: number;
}

/** One row of {@link modificationsAgainstTemplateSQL}; PostgreSQL returns the sums as strings. */
export interface TemplateClearRow {
    Hits: number | string | null;
    ChildHits: number | string | null;
}

/**
 * Runs {@link modificationsAgainstTemplateSQL} through `run` and reads both counts.
 *
 * `run` is the provider's `ExecuteSQL` in production and a stub in tests, so the parsing and the ID
 * guard are exercised without a database.
 */
export async function CountModificationsAgainstTemplate(
    contractID: string,
    templateID: string,
    run: (sql: PlatformSQL) => Promise<TemplateClearRow[] | undefined>,
): Promise<TemplateClearCounts> {
    if (!UUID_SHAPE.test(templateID) || !UUID_SHAPE.test(contractID)) {
        throw new Error(`Refusing to count modifications: '${templateID}' or '${contractID}' is not a UUID.`);
    }
    const row = (await run(modificationsAgainstTemplateSQL(contractID, templateID)))?.[0];
    return { Hits: Number(row?.Hits ?? 0), ChildHits: Number(row?.ChildHits ?? 0) };
}

/**
 * The refusal for clearing a template, or `null` when nothing would be orphaned.
 *
 * Own modifications keep the original wording; modifications on child contracts are named separately,
 * because the user editing this contract cannot see them on its form and needs to know where to look.
 */
export function TemplateClearRefusalMessage(counts: TemplateClearCounts): string | null {
    const { Hits, ChildHits } = counts;
    if (Hits === 0 && ChildHits === 0) return null;
    const consequence =
        'those modifications would be left describing deviations from terms no contract above them claims to incorporate.';
    if (ChildHits === 0) {
        return (
            `This contract records ${Hits} modification(s) to provisions of the agreement version it ` +
            `currently references, so the reference cannot be removed — ${consequence} Remove the ` +
            `modifications first, or point the contract at a different version instead of clearing it.`
        );
    }
    const own = Hits > 0 ? `This contract records ${Hits} modification(s), and its ` : 'This contract\'s ';
    return (
        `${own}child contracts record ${ChildHits} modification(s), to provisions of the agreement version ` +
        `this contract currently references, so the reference cannot be removed — ${consequence} Remove ` +
        `those modifications first (open the child contracts to find them), or point this contract at a ` +
        `different version instead of clearing it.`
    );
}

@RegisterClass(BaseEntity, 'MJ_BizApps_Contracts: Contracts')
export class ContractEntityServer extends ContractEntity {
    /** What the last save's copy to subscriptions did (issue #77). Null when no copy ran. */
    public LastRenewalTermsOutcome: RenewalTermsOutcome | null = null;

    /**
     * Mint `ContractNumber` on first save, default an empty `ContractTemplateID` when the type requires
     * one (see {@link ResolveServerDefaultTemplate}), then persist.
     *
     * WHY THE NUMBER IS MINTED HERE and not defaulted in SQL. It comes from the `seq_ContractNumber`
     * sequence through `spAssignNextContractNumber` (see {@link assignContractNumber}), and a column
     * default cannot be used: it stops spCreateContract from compiling (MJ#4000). A client cannot be
     * trusted with it.
     *
     * Contracts needs no `SkipRelatedCollections` dance, unlike orders: nothing here prepares child
     * rows before the graph executor runs, so the plain save carries `Modifications` with it.
     *
     * After the save, a change to the annual increase or the carry-discount flag is copied to the
     * subscriptions of every linked order (issue #77, `renewal-terms.ts`). A subscription that refuses
     * the value is logged and reported on {@link LastRenewalTermsOutcome}; the contract save still
     * succeeds, because the contract records the paper whatever Orders accepts.
     */
    public override async Save(): Promise<boolean> {
        try {
            // MINT WHENEVER THE INCOMING VALUE IS ABSENT, and treat blank as absent.
            //
            // The column is NULLABLE (baseline) — MJ cannot express "NOT NULL, assigned by the
            // server on insert" (MJ#4001), and both workarounds broke creation: a DB DEFAULT stops
            // spCreateContract from compiling (MJ#4000), and marking the field read-only drops it from
            // the insert payload entirely. So the database no longer holds this invariant and THIS LINE
            // does. That is the trade, and it is why blank is handled and not just null: a form that
            // posts an empty string, a seed script, or an import would otherwise persist '' as a
            // contract number and the filtered unique index would happily accept exactly one of them.
            if (!this.IsSaved && !(this.ContractNumber ?? '').trim()) {
                this.ContractNumber = await this.assignContractNumber();
                // Tell the shared guard this CTR-… came from the sequence, not from a person. Without
                // it, `refuseReservedContractNumber` would refuse the number we just minted — `Save()`
                // validates below, and on an unsaved record a system-assigned number is
                // indistinguishable from a hand-typed one by shape alone.
                this.NumberWasSystemAssigned = true;
            }
            // Before `super.Save()`, because that is where `ValidateAsync` runs and refuses a missing
            // template on a type that requires one.
            const template = await ResolveServerDefaultTemplate(
                { isSaved: this.IsSaved, contractTypeID: this.ContractTypeID, currentTemplateID: this.ContractTemplateID },
                async () => !!(await this.typeRule())?.TemplateRequired,
                () => this.typeDefaultTemplateID(),
            );
            if (template) {
                this.ContractTemplateID = template;
            }
            // Read before the save clears the dirty flags. A new contract has no linked orders yet, so
            // only an edit to a saved one can have subscriptions to update.
            const wasSaved = this.IsSaved;
            const termsChanged =
                wasSaved &&
                (!!this.GetFieldByName('AnnualIncreasePercent')?.Dirty ||
                    !!this.GetFieldByName('CarryDiscountOnRenewal')?.Dirty);
            const renewedBySupersession =
                wasSaved && !!this.SupersededByContractID && this.isNewlySelected('SupersededByContractID');
            const endDateField = wasSaved ? this.GetFieldByName('EndDate') : null;
            const renewedByEndDateExtension =
                wasSaved && !!endDateField?.Dirty && IsEndDateExtended(endDateField.OldValue, endDateField.Value);
            const terminatedOnSave =
                wasSaved &&
                !!this.TerminatedDate &&
                this.isNewlySelected('TerminatedDate') &&
                !this.SupersededByContractID;

            if (!(await super.Save())) return false;

            this.LastRenewalTermsOutcome = null;
            if (termsChanged) {
                await this.copyRenewalTerms();
            }
            if (renewedBySupersession || renewedByEndDateExtension) {
                await this.completeRenewalWindowNotifications();
            }
            if (terminatedOnSave) {
                await this.handleTerminationNotifications();
            }
            return true;
        } catch (err) {
            LogError(`ContractEntityServer.Save failed for contract ${this.ContractNumber ?? this.ID}: ${err}`);
            throw err;
        }
    }

    /**
     * Server-authoritative rules that need to read another entity.
     *
     * SETTLE THE `HasModifications` UNKNOWN CASE. The shared `ContractEntity.Validate()` only rejects
     * a false flag when it can PROVE rows exist — `Modifications.Count > 0`. On an ordinary form load
     * the collection is not loaded, so `Count === 0` means *unknown*, and the shared guard stays
     * silent by design rather than refusing a legitimate save.
     *
     * That design is only honest if something settles the unknown case, and until now nothing did:
     * load a saved contract without its modifications, set `HasModifications = false`, save, and it
     * succeeded — flag false with rows in the table, which ERD §4.4 explicitly rejects and which the
     * modification subclass's own comment calls the single most misleading state this app can produce.
     *
     * One `EXISTS`, and only when it can matter (`IsSaved && HasModifications === false`), so the
     * ordinary save pays nothing. The message is the shared class's, deliberately — the user should
     * not be able to tell which tier refused them.
     *
     * THE TYPE DECIDES WHERE IN THE TREE A CONTRACT MAY SIT, and whether it needs its own paper.
     * `ContractType.MustBeRoot` / `MustBeChild` / `TemplateRequired` — three booleans, all read from the
     * one memoised type row. The rules need that row, which is a join the browser has no business
     * doing, so the shared class cannot carry them (ERD §7.1).
     *
     * ⚠ TWO GENERATIONS OF DEFECT ARE BURIED HERE, and both are worth remembering.
     *
     * FIRST, this compared the type's NAME to the string 'Change Order'. A display name is not a rule:
     * renaming that lookup row — an ordinary thing to do — silently stopped the check from ever firing,
     * with nothing failing and no error to notice.
     *
     * SECOND, the column that replaced the name match was a THREE-STATE STRING,
     * `ParentStatusRequirement IN ('Required','Prohibited')` or NULL. That was replaced because it was
     * confusing and overly complex, with the transposition argument as the proof: a column whose values
     * INVERT the rule when read in the wrong order is a column that will eventually be read in the
     * wrong order. Now two booleans, mutually exclusive by `CK_ContractType_RootOrChild`, and "both
     * false" means unrestricted — a real and in fact majority state.
     *
     * Both placement directions are enforced, because a rule that only ever checks one of them is half
     * decoration: `MustBeChild` refuses a missing parent (a change order that amends nothing would
     * never appear in the original agreement's lineage), and `MustBeRoot` refuses a present one (a root
     * agreement sitting under another contract is a lineage ring waiting to happen — see R-3).
     */
    public override async ValidateAsync(): Promise<ValidationResult> {
        const result = await super.ValidateAsync();

        if (this.IsSaved && this.HasModifications === false && (await this.modificationRowsExist())) {
            result.Success = false;
            result.Errors.push(
                new ValidationErrorInfo(
                    'HasModifications',
                    `Contract ${this.ContractNumber ?? ''} has modifications recorded against the standard ` +
                        `agreement, so it cannot be marked as unmodified. Remove the modifications first if the ` +
                        `agreement really is standard.`,
                    this.HasModifications,
                    ValidationErrorType.Failure,
                ),
            );
        }

        if (this.ContractTypeID) {
            const rule = await this.typeRule();

            // R-4 — WHERE IN THE TREE this type may sit. Two booleans replacing the three-state
            // `ParentStatusRequirement` string. Both false = unrestricted, which is what
            // two of the four seeded types want, and the CHECK guarantees they are never both true.
            if (rule?.MustBeChild && !this.ParentContractID) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(
                        'ParentContractID',
                        `Contract ${this.ContractNumber ?? ''} is a ${rule.Name}, which must name the contract it ` +
                            `changes. One that names nothing amends nothing, and would not appear in the original ` +
                            `agreement's lineage.`,
                        this.ParentContractID,
                        ValidationErrorType.Failure,
                    ),
                );
            } else if (rule?.MustBeRoot && this.ParentContractID) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(
                        'ParentContractID',
                        `Contract ${this.ContractNumber ?? ''} is a ${rule.Name}, which stands on its own and cannot ` +
                            `sit under another contract. Record the relationship the other way round, or change the ` +
                            `contract type.`,
                        this.ParentContractID,
                        ValidationErrorType.Failure,
                    ),
                );
            }

            // R-4 — DOES THIS TYPE NEED ITS OWN PAPER. A separate axis from placement: a type could
            // want any combination, which is why `TemplateRequired` is its own column rather than
            // inferred from the flags above.
            //
            // The current-template read runs only on this refusal path, so a save that passes pays nothing.
            if (rule?.TemplateRequired && !this.ContractTemplateID) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(
                        'ContractTemplateID',
                        TemplateRequiredMessage(rule.Name, !!(await this.currentTemplateID(rule.ContractTemplateTypeID))),
                        this.ContractTemplateID,
                        ValidationErrorType.Failure,
                    ),
                );
            }
        }

        await this.refuseClearingAReferencedTemplate(result);
        await this.refuseUnusableTemplate(result);

        await this.refuseRetiredSelections(result);
        // Runs BEFORE both lineage guards: each of them skips the self-referential case, and this call
        // is what makes that skip a deduplication rather than an assumption.
        this.refuseSelfReferences(result);
        await this.refuseLineageCycles(result);
        await this.refuseCrossLevelSupersession(result);
        await this.refuseCrossCustomerSupersession(result);

        return result;
    }

    /**
     * R-8 — a contract that other records point at cannot be deleted, and the refusal says who.
     *
     * THREE DEPENDENCIES, and the two lineage ones are the reason this is not obvious. A contract is
     * referenced not only by its modifications but by any contract naming it as `ParentContractID`
     * (its change orders) or as `SupersededByContractID` (the agreement it replaced). Both of those are
     * self-references on `Contract`, so the rows blocking the delete are *other contracts* — and the
     * user is looking at the record they wanted gone, not at the ones pointing to it. Naming them is
     * the whole value.
     *
     * Deleting a superseded contract is the case worth spelling out: it is the *predecessor* in a
     * re-papering chain, so removing it destroys the history the successor exists to continue.
     */
    public override async Delete(options?: EntityDeleteOptions): Promise<boolean> {
        const label = this.ContractNumber ?? this.ID;
        return GuardedDelete(
            this,
            options,
            `Contract ${label} cannot be deleted.`,
            [
                {
                    EntityName: 'MJ_BizApps_Contracts: Contract Template Modifications',
                    Filter: `ContractID = '${this.ID}'`,
                    Describe: (n) =>
                        `It records ${plural(n, 'modification')} to the standard agreement — the record of what was ` +
                        `negotiated. Remove ${n === 1 ? 'it' : 'them'} first if this contract really should go.`,
                },
                {
                    EntityName: E_CONTRACT_ORDER,
                    Filter: `ContractID = '${this.ID}'`,
                    Describe: (n) =>
                        `It governs ${plural(n, 'order')}, whose subscriptions take their renewal terms from it. ` +
                        `Remove the order ${n === 1 ? 'link' : 'links'} first if this contract really should go.`,
                },
                {
                    EntityName: 'MJ_BizApps_Contracts: Contracts',
                    Filter: `ParentContractID = '${this.ID}'`,
                    Describe: (n) =>
                        `${plural(n, 'contract')} ${n === 1 ? 'names' : 'name'} it as a parent, so deleting it would ` +
                        `leave ${n === 1 ? 'a change order' : 'change orders'} amending nothing.`,
                },
                {
                    EntityName: 'MJ_BizApps_Contracts: Contracts',
                    Filter: `SupersededByContractID = '${this.ID}'`,
                    Describe: (n) =>
                        `${plural(n, 'contract')} ${n === 1 ? 'was' : 'were'} superseded BY it, so deleting it would ` +
                        `break the re-papering history those contracts point at.`,
                },
            ],
            (o) => super.Delete(o),
        );
    }

    /** Copy this contract's renewal terms to the subscriptions of its linked orders. */
    private async copyRenewalTerms(): Promise<void> {
        const terms = {
            ContractID: this.ID,
            ContractNumber: this.ContractNumber,
            AnnualIncreasePercent: this.AnnualIncreasePercent,
            CarryDiscountOnRenewal: this.CarryDiscountOnRenewal,
        };
        this.LastRenewalTermsOutcome = await ApplyContractRenewalTerms(this.RunViewProviderToUse, terms, this.ContextCurrentUser);
        ReportRenewalTermsOutcome(terms, this.LastRenewalTermsOutcome);
    }

    /**
     * Stamp `ActionCompletedAt` on open `Contracts: Renewal Window Opening` notifications when
     * a contract is renewed (superseded by a successor or term end date extended). Fails gracefully
     * so notification side effects never block a contract save.
     */
    private async completeRenewalWindowNotifications(): Promise<void> {
        try {
            await CompleteRenewalWindowNotificationsForContract(
                this.ID,
                this.RunViewProviderToUse,
                this.ContextCurrentUser,
            );
        } catch (err) {
            LogError(
                `ContractEntityServer failed to stamp renewal window notifications for ${this.ContractNumber ?? this.ID}: ` +
                    `${err instanceof Error ? err.message : String(err)}`,
            );
        }
    }

    /**
     * Handle Unified Inbox notification updates when a termination date is recorded on save:
     * resolves open renewal-window notifications and, when the termination is effective today
     * or earlier (matching `fnContractNonRenewalOutcome`), sends `Contracts: Non-Renewal Recorded`
     * with deduplication.
     */
    private async handleTerminationNotifications(): Promise<void> {
        try {
            const terminated = this.TerminatedDate ? new Date(this.TerminatedDate) : null;
            const todayEndUtc = new Date();
            todayEndUtc.setUTCHours(23, 59, 59, 999);
            const isEffectiveNow =
                terminated != null && Number.isFinite(terminated.getTime()) && terminated.getTime() <= todayEndUtc.getTime();

            if (isEffectiveNow) {
                await NotifyNonRenewalRecorded(
                    {
                        ID: this.ID,
                        ContractNumber: this.ContractNumber,
                        CustomerOrganization: this.CustomerOrganization,
                        CompanyID: this.CompanyID,
                        State: this.State,
                        EndDate: this.EndDate,
                        TerminatedDate: this.TerminatedDate,
                        NonRenewalOutcome: 1,
                    },
                    { reason: 'Terminated' },
                    this.RunViewProviderToUse,
                    this.ContextCurrentUser,
                );
            } else {
                await CompleteRenewalWindowNotificationsForContract(
                    this.ID,
                    this.RunViewProviderToUse,
                    this.ContextCurrentUser,
                );
            }
        } catch (err) {
            LogError(
                `ContractEntityServer failed to send termination notifications for ${this.ContractNumber ?? this.ID}: ` +
                    `${err instanceof Error ? err.message : String(err)}`,
            );
        }
    }

    /**
     * R-5 — A RETIRED TYPE MUST NOT BE *NEWLY* SELECTED, and the word doing the work is "newly".
     *
     * A contract that already references a type keeps working. We assume the type was Active when it
     * was chosen, and retiring a type is not a statement about the contracts already signed under it —
     * refusing to save an existing contract because a lookup row was retired years later would make
     * the retirement itself a destructive act. So this is a rule about the EDIT, not about the row.
     *
     * "Newly selected" means one of exactly two things, and both must be covered:
     *   · the record is NEW and names the type at all, or
     *   · the record is SAVED and the foreign key CHANGED.
     *
     * That first clause is why this does not reuse `GLAccountEntityServer`'s shape verbatim.
     * Accounting's identity lock returns early when `OldValue` is null — correct there, because it is
     * asking "did an existing value change". Here the same early return would skip every CREATE, which
     * is the primary case the rule exists for: the Configuration page promises a retired type "stops
     * being offered for new contracts", and a create is the newest selection there is.
     *
     * TIER: code only, no trigger. `Status` lives on another table so a CHECK cannot see it, and a
     * trigger is not worth it — the failure mode is a person picking a retired value in our own UI,
     * not silent corruption by an outside writer.
     *
     * COST: the `ContractTypeID` half is FREE — `typeRule()` already reads that row for the
     * parent-status rule, and `Status` now rides along on the same RunView. The `ContractTemplateID`
     * half costs two reads (template -> its type -> that type's `Status`) and only runs when the
     * template FK is newly selected, which is rare. There is no single view exposing the template's
     * type's status; `vwContractTemplates` carries the type's NAME, not its `Status`.
     */
    private async refuseRetiredSelections(result: ValidationResult): Promise<void> {
        if (this.ContractTypeID && this.isNewlySelected('ContractTypeID')) {
            const rule = await this.typeRule();
            if (rule?.Status === RETIRED) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(
                        'ContractTypeID',
                        `"${rule.Name}" has been retired and cannot be chosen for a contract. Existing ` +
                            `contracts of this type are unaffected — pick a current type for this one.`,
                        this.ContractTypeID,
                        ValidationErrorType.Failure,
                    ),
                );
            }
        }

        if (this.ContractTemplateID && this.isNewlySelected('ContractTemplateID')) {
            const retired = await this.retiredTemplateType();
            if (retired) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(
                        'ContractTemplateID',
                        `That agreement template is a "${retired}", which has been retired and cannot be ` +
                            `chosen for a contract. Existing contracts referencing it are unaffected — pick a ` +
                            `template of a current type.`,
                        this.ContractTemplateID,
                        ValidationErrorType.Failure,
                    ),
                );
            }
        }
    }

    /**
     * Whether this foreign key is being chosen right now, as opposed to merely being present.
     *
     * On a NEW record any value is a new selection. On a SAVED one, only a change counts — and the
     * comparison is case-insensitively string-wise because these are UUIDs, which MJ can hand back in
     * either casing depending on the path that loaded them (see MJ's UUID_COMPARISON_GUIDE). Comparing
     * them with `!==` would report a change on a record nobody touched, which would refuse saves of
     * contracts whose type is perfectly legal.
     */
    private isNewlySelected(fieldName: string): boolean {
        return IsNewlySelected(this, fieldName);
    }

    /**
     * The NAME of the template's type when that type is retired, or null.
     *
     * Two hops, because `Status` lives on `ContractTemplateType` and the contract points at a
     * `ContractTemplate`. Returns the type's name rather than a boolean so the refusal can say WHICH
     * kind of template was retired — "that template is an Order Form, which we no longer issue" is
     * actionable where "invalid template" sends the user back to the same picker.
     */
    private async retiredTemplateType(): Promise<string | null> {
        const template = await this.selectedTemplate();
        const typeID = template?.ContractTemplateTypeID;
        // A template we cannot read is not a template we can call retired. Staying silent leaves the
        // FK constraint as the floor, which is the right failure for a missing row.
        if (!typeID) return null;

        const engine = ContractsEngineBase.Instance;
        if (engine.MatchesProvider(this.ProviderToUse)) {
            const cachedType = engine.GetContractTemplateTypeByID(typeID);
            if (cachedType) {
                return cachedType.Status === RETIRED ? cachedType.Name : null;
            }
        }

        const type = await this.RunViewProviderToUse.RunView<{ Name: string; Status: string | null }>(
            {
                EntityName: 'MJ_BizApps_Contracts: Contract Template Types',
                ExtraFilter: `ID = '${typeID}'`,
                Fields: ['Name', 'Status'],
                ResultType: 'simple',
            },
            this.ContextCurrentUser,
        );
        const row = type?.Results?.[0];
        return row?.Status === RETIRED ? row.Name : null;
    }


    /**
     * R-3 — a contract may not end up in its own lineage, on either axis.
     *
     * THE HOLE. `CK_Contract_ParentNotSelf` and `CK_Contract_SupersededNotSelf` stop only `A -> A`.
     * Nothing stopped `A -> B -> A`, or a longer ring, because every individual save is legal in
     * isolation: setting B's parent to A is fine, and later setting A's parent to B is fine — the row
     * being written references a different row, which is all a CHECK can see.
     *
     * A cycle can only be created by THE EDGE BEING ADDED, which is what makes the check cheap: the
     * question is not "is the graph acyclic" but "starting from the parent I am proposing, can I reach
     * myself?" One upward walk along an indexed FK, one row per level, and change-order chains are 1–3
     * deep in practice. `Depth < 50` caps it and — more importantly — means an ALREADY-corrupt ring
     * terminates instead of spinning.
     *
     * ⚠ THE CONSEQUENCE OF A CYCLE IS WORSE THAN THE PLAN SAYS, and this is worth recording because it
     * changes the tier. R-3 argued a cycle "corrupts nothing silently — it makes the Lineage panel walk
     * forever, which is loud." That was true when written. It is not true now: `vwContracts` computes
     * `RootParentContractID` and `RootSupersededByContractID` through
     * `fnContract*_GetRootID`, whose CTE walks to `Depth < 100` and then selects the row
     * `WHERE ParentContractID IS NULL`. In a ring **no row satisfies that**, so the function returns no
     * row and the column comes back **NULL** — silently wrong, on the app's primary view, for every
     * contract in the ring, while also costing 100 levels of recursion per row on every read. So a
     * cycle is quiet after all, which is exactly the shape of defect this app keeps designing away.
     *
     * SKIPPED ON A CREATE. An unsaved contract has an ID but no row, so nothing can point at it and no
     * walk can reach it. Skipped when the proposed target IS this record, too — that is `A -> A`, which
     * the generated CHECK validator already reports, and two errors for one mistake is its own defect.
     */
    private async refuseLineageCycles(result: ValidationResult): Promise<void> {
        if (!this.IsSaved) return;

        const axes = [
            {
                Field: 'ParentContractID',
                Proposed: this.ParentContractID,
                Message: (chain: string) =>
                    `That would put contract ${this.ContractNumber ?? this.ID} inside its own parent chain ` +
                    `(${chain}). A contract cannot be, directly or indirectly, its own parent — the lineage has ` +
                    `to end somewhere for the app to know which agreement is the original.`,
            },
            {
                Field: 'SupersededByContractID',
                Proposed: this.SupersededByContractID,
                Message: (chain: string) =>
                    `That would make contract ${this.ContractNumber ?? this.ID} supersede itself through a chain ` +
                    `(${chain}). Re-papering has to move forward: the agreement that replaces this one cannot ` +
                    `already be replaced by it.`,
            },
        ] as const;

        for (const axis of axes) {
            const proposed = axis.Proposed;
            if (!proposed) continue;
            if (!this.isNewlySelected(axis.Field)) continue;
            // A -> A is reported by `refuseSelfReferences`, called just before this method, so skipping
            // it here deduplicates a failure THIS CLASS has already recorded. It previously said the
            // error "belongs to the generated CHECK validator" — an assumption about code this class does
            // not own, and that validator turns out to miss the case where the two UUIDs differ only in
            // casing. `ParentContractID -> self` had NO other check here at all, so that axis was relying
            // entirely on it.
            if (UUIDsEqual(proposed, this.ID)) continue;

            const chain = await this.lineageReachesSelf(axis.Field, proposed);
            if (chain) {
                result.Success = false;
                result.Errors.push(
                    new ValidationErrorInfo(axis.Field, axis.Message(chain), proposed, ValidationErrorType.Failure),
                );
            }
        }
    }

    /**
     * A contract may not be its own parent, nor its own successor. Reported HERE, unconditionally.
     *
     * WHY THIS EXISTS when `CK_Contract_ParentNotSelf` / `CK_Contract_SupersededNotSelf` and their
     * generated validators all cover it: because the generated validators DO NOT actually cover it.
     * They are LLM-authored from the constraint text (`generateValidatorFunctionFromCheckConstraint`
     * → the `CodeGen: Check Constraint Parser` prompt), and both emitted `===` on a `uniqueidentifier`:
     *
     *     if (this.SupersededByContractID != null && this.SupersededByContractID === this.ID) { ... }
     *
     * MJ returns UUIDs in either casing depending on how a row was loaded, so a lowercase value against
     * an uppercase `ID` is the SAME contract and that check silently misses it. Filed in MJ-UPSTREAM.md.
     *
     * AND THE RULE IS CHECKED WHOLE, not only the part the generated code misses. Covering just the
     * casing-differs case and deferring the rest would bless a genuinely invalid state on an assumption
     * about code this class does not own — and the moment that code changes, an invalid state starts
     * reading as success. The cost of overlap is one duplicated message; the cost of the gap is a wrong
     * save. This is also why the two lineage guards below delegate here rather than each deciding: one
     * owner, checked fully, in this file, where the skip can be verified by reading it.
     */
    private refuseSelfReferences(result: ValidationResult): void {
        const axes: Array<{ Field: 'ParentContractID' | 'SupersededByContractID'; Value: string | null; Message: string }> = [
            { Field: 'ParentContractID', Value: this.ParentContractID, Message: 'A contract cannot be its own parent.' },
            { Field: 'SupersededByContractID', Value: this.SupersededByContractID, Message: 'A contract cannot be superseded by itself.' },
        ];
        for (const axis of axes) {
            if (!axis.Value || !UUIDsEqual(axis.Value, this.ID)) continue;
            result.Success = false;
            result.Errors.push(new ValidationErrorInfo(axis.Field, axis.Message, axis.Value, ValidationErrorType.Failure));
        }
    }

    /**
     * A contract may only supersede a contract at the SAME LEVEL of the tree — same `ParentContractID`.
     *
     * WHY THIS IS NOT "ROOT ONLY". The obvious-looking rule is that only
     * a top-level agreement may be re-papered. It is wrong in both directions. A change order genuinely
     * does get renegotiated and replaced by a second change order under the same order form — forbidding
     * that would force somebody to DELETE the first one, destroying the history re-papering exists to
     * preserve. And "root only" would still permit the incoherent case: a change order claiming to
     * replace a whole order form, which asserts that a subordinate document replaced the agreement it
     * hangs off.
     *
     * So the axis that matters is not depth, it is SIBLINGHOOD. `ParentContractID` says what a document
     * sits under; `SupersededByContractID` says what replaced it. A supersession that crosses levels is
     * the only genuinely meaningless combination, and same-parent is exactly the predicate that excludes
     * it while allowing everything real: two roots (both NULL) or two siblings (same parent).
     *
     * TYPE IS DELIBERATELY NOT CONSTRAINED. An Order Form replaced by an Order Form is the common case,
     * but a Payment Link customer graduating to signed paper is a real cross-type supersession — and
     * `Payment Link -> Order Form` is precisely the upgrade path the two types exist to distinguish.
     * Constraining `ContractTypeID` here would forbid it for no benefit.
     *
     * WHY THIS IS NOT A CHECK CONSTRAINT. The rule compares THIS row's `ParentContractID` with ANOTHER
     * row's, and a CHECK sees only the row being written — the same reason `refuseLineageCycles` lives
     * here. One indexed read of the target contract is the whole cost.
     *
     * RUNS ON CREATE TOO, unlike `refuseLineageCycles`. A cycle is impossible before the row exists
     * (nothing can point at it yet), but a cross-level supersession is entirely possible on a brand-new
     * contract — a successor composed in the browser names its predecessor before either is saved, which
     * is the primary flow this rule exists to police. Gated on `isNewlySelected` instead, so an ordinary
     * re-save of an existing chain is not re-policed and legacy rows are not retro-refused.
     */
    /**
     * R-4 — a contract may only be superseded by another contract for the SAME CUSTOMER.
     *
     * `supersede.panel.ts` filters the picker to the same customer, and that decides what is OFFERED.
     * This decides what is ALLOWED, which is a different question: the operation is reachable without
     * the picker — `Contracts.Supersede` is a remote operation, and `SupersededByContractID` is a
     * writable column — so a rule enforced only in the dropdown is a rule enforced nowhere.
     *
     * WHY IT MATTERS BEYOND TIDINESS. Linking across customers points one organisation's lineage at
     * another's, so the successor's terms read as governing a party that never signed them, and the
     * predecessor's customer loses the trail to whatever actually replaced their agreement.
     *
     * `CustomerOrganizationID` is NOT NULL on this table, so both sides always have one and there is no
     * "unknown customer" case to be lenient about. A row that cannot be read is reported by
     * {@link refuseCrossLevelSupersession}, which runs first and returns on the same not-found; this
     * skips a second message for a failure already recorded rather than trusting another layer.
     */
    private async refuseCrossCustomerSupersession(result: ValidationResult): Promise<void> {
        if (!this.SupersededByContractID) return;
        if (!this.isNewlySelected('SupersededByContractID')) return;
        if (UUIDsEqual(this.SupersededByContractID, this.ID)) return;

        const row = await this.supersededTarget();
        // Not-found is refuseCrossLevelSupersession's to report — see the note above.
        if (!row) return;

        if (UUIDsEqual(row.CustomerOrganizationID, this.CustomerOrganizationID)) return;

        result.Success = false;
        result.Errors.push(
            new ValidationErrorInfo(
                'SupersededByContractID',
                `Contract ${this.ContractNumber ?? this.ID} cannot be superseded by ` +
                    `${row.ContractNumber ?? 'that contract'}: they belong to different customers. A re-papering ` +
                    `replaces one customer's agreement with another agreement for that same customer. Pick a ` +
                    `successor for this contract's customer, or correct whichever customer is wrong.`,
                this.SupersededByContractID,
                ValidationErrorType.Failure,
            ),
        );
    }

    private async refuseCrossLevelSupersession(result: ValidationResult): Promise<void> {
        if (!this.SupersededByContractID) return;
        if (!this.isNewlySelected('SupersededByContractID')) return;

        // Reported in full by `refuseSelfReferences`, which runs immediately before this method.
        // Comparing a contract's level against its own is meaningless, so there is nothing further to
        // say here — this skips a SECOND message for a failure this class has already recorded, which is
        // not the same thing as trusting another layer to catch it.
        if (UUIDsEqual(this.SupersededByContractID, this.ID)) return;

        const row = await this.supersededTarget();
        if (!row) {
            // A contract cannot be superseded by one that does not exist — the successor must be saved
            // before anything can point at it. `FK_Contract_SupersededBy` would refuse this too, but it
            // reports a constraint name and no field, so the refusal is worth stating properly.
            result.Success = false;
            result.Errors.push(
                new ValidationErrorInfo(
                    'SupersededByContractID',
                    `The contract named as replacing ${this.ContractNumber ?? this.ID} could not be found. It may ` +
                        `have been deleted, or you may not have access to it. Pick an existing contract, or clear ` +
                        `the field if this agreement has not been re-papered.`,
                    this.SupersededByContractID,
                    ValidationErrorType.Failure,
                ),
            );
            return;
        }

        const myParentID = this.ParentContractID ?? null;
        const theirParentID = row.ParentContractID ?? null;
        if (IsSameContractLevel(myParentID, theirParentID)) return;

        // Say which side is which, because "levels differ" leaves the reader to work out whether to move
        // the parent or pick a different successor.
        const describe = (parent: string | null, label: string): string =>
            parent === null ? `${label} is a top-level agreement` : `${label} sits under another contract`;

        result.Success = false;
        result.Errors.push(
            new ValidationErrorInfo(
                'SupersededByContractID',
                `Contract ${this.ContractNumber ?? this.ID} cannot be superseded by ${row.ContractNumber ?? 'that contract'}: ` +
                    `${describe(myParentID, 'this contract')}, but ${describe(theirParentID, 'that one')}. A re-papering replaces an ` +
                    `agreement with one at the same level — two top-level agreements, or two documents under the same ` +
                    `parent. Pick a successor alongside this contract, or correct whichever parent is wrong.`,
                this.SupersededByContractID,
                ValidationErrorType.Failure,
            ),
        );
    }

    /**
     * Walk up `<column>` from `startID`; return the chain as text if it reaches this record, else null.
     *
     * Returns the CHAIN rather than a boolean so the refusal can show the ring — "A -> B -> A" is
     * something a person can act on, where "cycle detected" sends them to guess which edge to remove.
     *
     * The column name comes from a fixed internal list, never from input, and both IDs are checked
     * against a UUID shape before interpolation — `ExecuteSQL`'s object-parameter form needs the
     * concrete `SQLServerDataProvider` type rather than the `DatabaseProviderBase` this class holds
     * (see the note on `assignContractNumber`), so a guard plus interpolation is the honest option here
     * rather than a cast that switches off checking.
     */
    private async lineageReachesSelf(column: 'ParentContractID' | 'SupersededByContractID', startID: string): Promise<string | null> {
        if (!UUID_SHAPE.test(startID) || !UUID_SHAPE.test(this.ID)) {
            throw new Error(`Refusing to walk the ${column} lineage: '${startID}' or '${this.ID}' is not a UUID.`);
        }
        const rows = await this.db.ExecuteSQL<{ Chain: string; Depth: number }>(
            this.db.ResolveSQL(lineageProbeSQL(column, startID, this.ID)),
            undefined,
            { isMutation: false, description: `R-3 ${column} cycle probe` },
            this.ContextCurrentUser,
        );
        const hit = rows?.[0];
        return hit ? `${this.ContractNumber ?? this.ID} -> ${hit.Chain}` : null;
    }

    /**
     * A shrotcut to get the datbaseProvider.
     *
     * `ExecuteSQL<T>(query, parameters?, options?, contextUser?)` is a public member of
     * `DatabaseProviderBase`, which `@memberjunction/core` exports — so the four
     * `as unknown as { ExecuteSQL: … }` casts this replaces were never necessary. Each of them
     * re-declared a narrower signature than the real one: no generic (forcing a second cast on every
     * result), and no `contextUser` parameter, which made the API look as though it could not carry a
     * context user at all. Worse, `as unknown as` switches off checking, so a signature change
     * upstream would have compiled here and failed at runtime.
     *
     * `ProviderToUse` is typed as the metadata-provider interface, which does not declare
     * `ExecuteSQL`; this is a narrowing cast to the concrete base class, which is what a server-side
     * entity subclass always has. It is one cast in one place instead of four scattered ones, and it
     * keeps the real generic signature.
     */
    private get db(): DatabaseProviderBase {
        return this.ProviderToUse as unknown as DatabaseProviderBase;
    }

    /**
     * Whether any modification row exists for this contract, read from the DATABASE rather than the
     * collection — which is the whole point: the collection is exactly what the browser could not
     * know about. `TOP 1` because existence is the question, not the count.
     */
    private async modificationRowsExist(): Promise<boolean> {
        // `count_only` returns no rows and populates TotalRowCount, which is exactly the question.
        const result = await this.RunViewProviderToUse.RunView(
            {
                EntityName: 'MJ_BizApps_Contracts: Contract Template Modifications',
                ExtraFilter: `ContractID = '${this.ID}'`,
                ResultType: 'count_only',
            },
            this.ContextCurrentUser,
        );
        if (!result?.Success) {
            // A failed read must not read as "no modifications" — that would let the flag be cleared
            // on a contract whose rows simply could not be counted.
            throw new Error(`Could not count modifications for contract ${this.ID}: ${result?.ErrorMessage ?? 'unknown error'}`);
        }
        return (result.TotalRowCount ?? 0) > 0;
    }

    /**
     * What this contract's TYPE says about naming a parent: `'Required'`, `'Prohibited'` or null.
     *
     * One scalar read, no entity load, and memoised for the call — `ValidateAsync` asks for the
     * requirement and then for the type's name to build the message, and a validation pass should not
     * make two round trips to say one thing.
     */
    private async typeRule(): Promise<ContractTypeRule | null> {
        if (this.cachedTypeRule !== undefined) return this.cachedTypeRule;
        // `Status` rides along on a read that already happens (R-5). Asking for it here rather than in
        // its own RunView is the difference between one round trip per validation and two, on the
        // path every single contract save takes.
        const result = await this.RunViewProviderToUse.RunView<ContractTypeRule>(
            {
                EntityName: 'MJ_BizApps_Contracts: Contract Types',
                ExtraFilter: `ID = '${this.ContractTypeID}'`,
                Fields: ['Name', 'MustBeRoot', 'MustBeChild', 'TemplateRequired', 'ContractTemplateTypeID', 'Status'],
                ResultType: 'simple',
            },
            this.ContextCurrentUser,
        );
        this.cachedTypeRule = result?.Results?.[0] ?? null;
        return this.cachedTypeRule;
    }

    /**
     * Cleared on nothing, and that is safe: a contract's type can change between saves, but this cache
     * lives only for the duration of one `ValidateAsync` call tree — the field is re-read from the
     * database on the next validation because a new entity instance is what a new save uses.
     */
    private cachedTypeRule: ContractTypeRule | null | undefined = undefined;

    /** The current template for this contract's type, scoped by the type's `ContractTemplateTypeID` (#114). */
    private async typeDefaultTemplateID(): Promise<string | null> {
        return this.currentTemplateID((await this.typeRule())?.ContractTemplateTypeID);
    }

    /**
     * The newest Published, usable template matching the type's `ContractTemplateTypeID` (#114) —
     * the query the Agreement panel runs, on the server.
     *
     * A failed read is logged and returns null rather than throwing: the field stays empty and
     * `ValidateAsync` refuses the save with the type's own message, which names what the user must do.
     */
    private async currentTemplateID(contractTemplateTypeID?: string | null): Promise<string | null> {
        const result = await this.RunViewProviderToUse.RunView<{ ID: string }>(
            {
                EntityName: 'MJ_BizApps_Contracts: Contract Templates',
                ExtraFilter: BuildCurrentTemplateFilter(contractTemplateTypeID),
                OrderBy: CurrentTemplateOrderBy,
                Fields: ['ID'],
                MaxRows: 1,
                ResultType: 'simple',
            },
            this.ContextCurrentUser,
        );
        if (!result?.Success) {
            LogError(`ContractEntityServer could not read the current contract template: ${result?.ErrorMessage ?? 'unknown error'}`);
            return null;
        }
        return result.Results?.[0]?.ID ?? null;
    }


    /**
     * R-12 — a contract may not reference a template nobody can read.
     *
     * `IsUsable` is derived in `vwContractTemplates`: 1 when the template records a `SourceURL` **or**
     * has a file attached, 0 when it has neither. The flag and this refusal do different jobs and both
     * are needed:
     *
     *   · **the flag is the affordance** — someone authoring a template sees the red "Unusable" chip and
     *     fixes it, rather than being blocked by a condition they cannot see;
     *   · **this refusal is the floor** — a contract citing standard terms nobody can read is the actual
     *     harm, and it is worth stopping at the moment it would happen.
     *
     * Shipping only the flag leaves the harm unprevented; shipping only the refusal is the confusing
     * version this item started as, where a person is refused for something invisible.
     *
     * ONLY ON A NEW REFERENCE. Whether an EXISTING contract should be affected when its template later
     * becomes unusable is a lifecycle question, and it is R-15's — not this one. So this fires on the
     * same `isNewlySelected` gate as R-5, which also means an ordinary re-save of an existing contract
     * costs nothing.
     */
    /**
     * Single memoized read of the superseded target contract shared by
     * `refuseCrossLevelSupersession` and `refuseCrossCustomerSupersession`, avoiding two separate
     * `RunView` round-trips against the same row during one validation pass.
     */
    private async supersededTarget(): Promise<{
        ContractNumber: string;
        ParentContractID: string | null;
        CustomerOrganizationID: string;
    } | null> {
        const id = this.SupersededByContractID;
        if (!id) return null;
        if (this.cachedSupersededTarget?.id === id) {
            return this.cachedSupersededTarget.row;
        }
        const target = await this.RunViewProviderToUse.RunView<{
            ContractNumber: string;
            ParentContractID: string | null;
            CustomerOrganizationID: string;
        }>(
            {
                EntityName: 'MJ_BizApps_Contracts: Contracts',
                ExtraFilter: `ID = '${id}'`,
                Fields: ['ContractNumber', 'ParentContractID', 'CustomerOrganizationID'],
                ResultType: 'simple',
            },
            this.ContextCurrentUser,
        );
        const row = target?.Results?.[0] ?? null;
        this.cachedSupersededTarget = { id, row };
        return row;
    }

    private cachedSupersededTarget:
        | {
              id: string;
              row: { ContractNumber: string; ParentContractID: string | null; CustomerOrganizationID: string } | null;
          }
        | undefined = undefined;

    /**
     * Single memoized read of the newly selected template shared by `refuseUnusableTemplate` and
     * `retiredTemplateType`, avoiding two separate `RunView` round-trips against the same row.
     */
    private async selectedTemplate(): Promise<{
        Name: string;
        IsUsable: boolean;
        Status: string;
        ContractTemplateTypeID: string;
    } | null> {
        const id = this.ContractTemplateID;
        if (!id) return null;
        if (this.cachedSelectedTemplate?.id === id) {
            return this.cachedSelectedTemplate.row;
        }
        const template = await this.RunViewProviderToUse.RunView<{
            Name: string;
            IsUsable: boolean;
            Status: string;
            ContractTemplateTypeID: string;
        }>(
            {
                EntityName: 'MJ_BizApps_Contracts: Contract Templates',
                ExtraFilter: `ID = '${id}'`,
                Fields: ['Name', 'IsUsable', 'Status', 'ContractTemplateTypeID'],
                ResultType: 'simple',
            },
            this.ContextCurrentUser,
        );
        const row = template?.Results?.[0] ?? null;
        this.cachedSelectedTemplate = { id, row };
        return row;
    }

    private cachedSelectedTemplate:
        | {
              id: string;
              row: { Name: string; IsUsable: boolean; Status: string; ContractTemplateTypeID: string } | null;
          }
        | undefined = undefined;

    private async refuseUnusableTemplate(result: ValidationResult): Promise<void> {
        if (!this.ContractTemplateID) return;
        if (!this.isNewlySelected('ContractTemplateID')) return;

        const row = await this.selectedTemplate();
        // A template we cannot read is not one we can call unusable — the FK stays the floor.
        if (!row) return;

        // R-12 — the terms must be readable.
        if (!row.IsUsable) {
            result.Success = false;
            result.Errors.push(
                new ValidationErrorInfo(
                    'ContractTemplateID',
                    `"${row.Name}" has no source URL and no attached document, so nobody can read the standard ` +
                        `terms it names — a contract cannot incorporate terms that are not available. Add a URL or ` +
                        `attach the agreement document to that template first.`,
                    this.ContractTemplateID,
                    ValidationErrorType.Failure,
                ),
            );
        }

        // And the version must be PUBLISHED. A draft is still being authored: its
        // provisions can be added to, edited and removed freely, so a contract pointing at one would
        // have its standard terms change underneath it. This is the other half of what makes the
        // publication freeze meaningful — the freeze protects referenced versions, and this ensures a
        // referenced version is a frozen one.
        //
        // Only NEW references are policed (the isNewlySelected gate above), which is what keeps the
        // contracts that already point at now-Draft templates valid. Same shape as R-5's retired types.
        if (row.Status !== 'Published') {
            result.Success = false;
            result.Errors.push(
                new ValidationErrorInfo(
                    'ContractTemplateID',
                    `"${row.Name}" is still a draft, so its clauses can change at any time — a contract cannot ` +
                        `incorporate terms that are not settled. Publish that version first, or choose one that ` +
                        `is already published.`,
                    this.ContractTemplateID,
                    ValidationErrorType.Failure,
                ),
            );
        }
    }

    /**
     * R-4 (contract side) — do not clear `ContractTemplateID` while a modification anywhere in this
     * contract's tree cites a provision of that template and no other contract at or above the
     * modification still references it.
     *
     * Clearing it would leave each such modification comparing negotiated language against standard
     * language nothing above it claims to incorporate — the rows survive and quietly stop meaning
     * anything, which is the app's worst failure shape. The walk covers this contract and every
     * contract below it; a child that references the same template itself, or sits under another
     * contract that does, keeps its modifications reachable and does not block the clear. The
     * modification-side rule (`ContractTemplateModificationEntityServer`) is the same ancestor set
     * read from the other end: it refuses to save a modification whose provision's template is not
     * at or above it.
     *
     * Scope is clearing only. Repointing to a different template, or re-parenting a child, can orphan
     * modifications the same way and is not checked here.
     */
    private async refuseClearingAReferencedTemplate(result: ValidationResult): Promise<void> {
        if (!this.IsSaved) return;
        if (this.ContractTemplateID) return;                       // not being cleared
        if (!this.isNewlySelected('ContractTemplateID')) return;    // was already empty

        const field = this.GetFieldByName('ContractTemplateID');
        const previousTemplateID = field?.OldValue ? String(field.OldValue) : null;
        if (!previousTemplateID) return;

        const message = TemplateClearRefusalMessage(await this.modificationsAgainstTemplate(previousTemplateID));
        if (!message) return;

        result.Success = false;
        result.Errors.push(
            new ValidationErrorInfo('ContractTemplateID', message, this.ContractTemplateID, ValidationErrorType.Failure),
        );
    }

    /** How many modifications in this contract's tree would be orphaned by clearing the given template. */
    private async modificationsAgainstTemplate(templateID: string): Promise<TemplateClearCounts> {
        return CountModificationsAgainstTemplate(this.ID, templateID, (sql) =>
            this.db.ExecuteSQL<TemplateClearRow>(
                this.db.ResolveSQL(sql),
                undefined,
                { isMutation: false, description: 'R-4 modifications-against-template count' },
                this.ContextCurrentUser,
            ),
        );
    }

    /**
     * Mint the next contract number by calling the database's own numbering procedure.
     *
     * WHY A SPROC AND NOT `RunView` / `RunQuery` / `BaseEntity`. This is an atomic
     * read-modify-write, and none of those can express one: `RunView` is read-only, `RunQuery` is a
     * read surface (hiding DML inside a "query" would be worse than being honest about it), and the
     * entity path removes the lock — two concurrent creates would both read N, both mint the same
     * number, and the collision would surface later as a unique-index violation on the insert rather
     * than as a serialised wait.
     *
     * So the numbering stays in the database, in a DATABASE OBJECT rather than a TypeScript string.
     * `spAssignNextContractNumber` takes `NEXT VALUE FOR seq_ContractNumber`, which is atomic and needs
     * no lock, and applies the format; this method is one call. That is accounting's pattern, adopted
     * rather than invented — `SequenceService.ts` there keeps `spAssignNextJournalEntryNumber` at DB
     * level for the same stated reason. Orders still inlines the same UPDATE in four places, which is what this stops
     * doing.
     *
     * The PostgreSQL port keeps the name and the contract but not the call: a procedure's OUTPUT
     * parameter is read through a T-SQL batch, and a PostgreSQL function through a SELECT. So the
     * provider picks the form (`ASSIGN_CONTRACT_NUMBER_SQL`, resolved by `PlatformKey`) — sending the
     * T-SQL batch to PostgreSQL is what failed every new contract's save there (#88).
     *
     * `isMutation: true` matters and was missing while this was inline: MJ's SQL-statement logging
     * uses it to know a statement CHANGED data, which is what lets a logging session capture the
     * mutation. `description` names the operation in that log.
     *
     * ⚠ NOT gap-free. A sequence value is spent when it is taken, and a rollback does not return it,
     * so a save that fails after minting leaves a gap. The unique index is the real guard.
     */
    private async assignContractNumber(): Promise<string> {
        const rows = await this.db.ExecuteSQL<{ ContractNumber: string }>(
            this.db.ResolveSQL(ASSIGN_CONTRACT_NUMBER_SQL),
            // No parameters: the sproc takes only an OUTPUT, declared in the batch. Accounting
            // passes an OBJECT here because its sprocs take inputs and `ExecuteSQL` binds objects BY
            // NAME while an array binds positionally as @p0 — worth knowing before adding a parameter
            // to this call, and worth noting that the object form needs the SQLServerDataProvider type
            // rather than the DatabaseProviderBase one this uses.
            undefined,
            { isMutation: true, description: 'spAssignNextContractNumber' },
            this.ContextCurrentUser,
        );

        const assigned = rows?.[0]?.ContractNumber; 
        if (!assigned) {
            throw new Error(
                `Could not obtain the next contract number — spAssignNextContractNumber returned nothing. ` +
                    `The number comes from the schema-owned SQL sequence seq_ContractNumber; ` +
                    `check that the sequence and the procedure both exist in __mj_BizAppsContracts.`,
            );
        }
        return assigned;
    }
}

/** Anti-tree-shake anchor — see the note in index.ts. */
export function LoadContractEntityServer(): void {
    void ContractEntityServer;
}
