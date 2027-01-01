/**
 * @fileoverview `Contracts.RecordNonRenewalOutcomes` — records the renewal-risk label on contracts whose
 * end date has passed (issue #159), and emits Unified Inbox notifications:
 *
 *  · `Contracts: Non-Renewal Recorded` (`priority: 'Normal'`, `needsAction: false`) to Contract owner
 *    & Finance lead whenever `spRecordContractNonRenewalOutcomes` records `NonRenewalOutcome = 1`.
 *  · Stamps `ActionCompletedAt` on open `Contracts: Renewal Window Opening` notifications for every
 *    contract whose outcome resolves (`NonRenewalOutcome = 1` non-renewal or `NonRenewalOutcome = 0`
 *    superseded/renewed).
 *
 * `Contract.NonRenewalOutcome` is a stored column. The database writes it on every save (a trigger) and
 * holds the rule in one function, so a termination or a supersession is recorded by the save that makes
 * it. An expiry has no save behind it: the end date passes. This action runs the procedure that applies
 * the same rule to every row whose stored value differs from it today, and a scheduled job runs it hourly.
 *
 * The rule stays in SQL, in `fnContractNonRenewalOutcome`. This file calls it and relays the newly
 * concluded contracts to `NotificationEngine`.
 *
 * @module @mj-biz-apps/contracts-actions
 */
import { BaseAction } from '@memberjunction/actions';
import type { ActionParam, ActionResultSimple, RunActionParams } from '@memberjunction/actions-base';
import { type DatabaseProviderBase, LogError, Metadata, type PlatformSQL, RunView, type UserInfo } from '@memberjunction/core';
import { EscapeSQLString, RegisterClass } from '@memberjunction/global';
import {
    CompleteRenewalWindowNotificationsForContract,
    CONTRACTS_ENTITY_NAME,
    type ContractNotificationRow,
    type NotificationEngineLike,
    type NotificationRunViewProvider,
    NotifyNonRenewalRecorded,
} from '@mj-biz-apps/contracts-core-entities-server';

/**
 * The call, one form per database. SQL Server: a procedure that ends with `SELECT @Changed AS Changed`.
 * PostgreSQL: a function of the same name returning the count. The schema is unquoted and the function
 * name quoted, the converter's convention (see `ASSIGN_CONTRACT_NUMBER_SQL` in CoreEntitiesServer).
 */
export const RECORD_NON_RENEWAL_OUTCOMES_SQL: PlatformSQL = {
    default: `EXEC __mj_BizAppsContracts.spRecordContractNonRenewalOutcomes;`,
    postgresql: `SELECT __mj_bizappscontracts."spRecordContractNonRenewalOutcomes"() AS "Changed";`,
};

function setOutput(params: RunActionParams, name: string, value: unknown): void {
    const existing = params.Params?.find((p) => p.Name?.toLowerCase() === name.toLowerCase());
    if (existing) {
        existing.Value = value;
        return;
    }
    params.Params = params.Params ?? [];
    params.Params.push({ Name: name, Value: value, Type: 'Output' } as ActionParam);
}

export interface RecordNonRenewalOutcomesActionDependencies {
    dbProvider?: Pick<DatabaseProviderBase, 'ExecuteSQL' | 'ResolveSQL'>;
    runViewProvider?: NotificationRunViewProvider;
    notificationEngine?: NotificationEngineLike;
}

@RegisterClass(BaseAction, 'Contracts.RecordNonRenewalOutcomes')
export class RecordNonRenewalOutcomesAction extends BaseAction {
    private readonly deps: RecordNonRenewalOutcomesActionDependencies;

    constructor(deps: RecordNonRenewalOutcomesActionDependencies = {}) {
        super();
        this.deps = deps;
    }

    protected async InternalRunAction(params: RunActionParams): Promise<ActionResultSimple> {
        try {
            // A server-side action always runs on a database provider; the metadata-provider type does not
            // declare ExecuteSQL, so this narrows to the base class that does.
            const db = this.deps.dbProvider ?? (Metadata.Provider as unknown as DatabaseProviderBase);
            const rv = this.deps.runViewProvider ?? RunView.FromMetadataProvider(Metadata.Provider);

            // Snapshot contracts currently open (NonRenewalOutcome IS NULL) before running the stored
            // procedure so we can identify the exact contracts that just transitioned.
            const openCandidateIds = await this.readOpenOutcomeCandidateIds(rv, params.ContextUser);

            const rows = await db.ExecuteSQL<{ Changed: number | string }>(
                db.ResolveSQL(RECORD_NON_RENEWAL_OUTCOMES_SQL),
                undefined,
                { isMutation: true, description: 'spRecordContractNonRenewalOutcomes' },
                params.ContextUser,
            );
            const changed = Number(rows?.[0]?.Changed ?? 0);
            setOutput(params, 'Changed', changed);

            if (changed > 0 && openCandidateIds.length > 0) {
                await this.processConcludedContractNotifications(openCandidateIds, rv, params.ContextUser);
            }

            return {
                Success: true,
                ResultCode: 'SUCCESS',
                Message: `Recorded the renewal outcome on ${changed} contract(s).`,
            };
        } catch (error) {
            return {
                Success: false,
                ResultCode: 'ERROR',
                Message: `Recording renewal outcomes failed: ${error instanceof Error ? error.message : String(error)}`,
            };
        }
    }

    private async readOpenOutcomeCandidateIds(
        rv: NotificationRunViewProvider,
        contextUser: UserInfo | undefined,
    ): Promise<string[]> {
        try {
            const res = await rv.RunView<{ ID: string }>(
                {
                    EntityName: CONTRACTS_ENTITY_NAME,
                    ExtraFilter:
                        `NonRenewalOutcome IS NULL AND ` +
                        `(EndDate IS NOT NULL OR TerminatedDate IS NOT NULL OR SupersededByContractID IS NOT NULL)`,
                    Fields: ['ID'],
                    ResultType: 'simple',
                    IgnoreMaxRows: true,
                },
                contextUser,
            );
            if (!res?.Success) return [];
            return (res.Results ?? []).map((r) => String(r.ID)).filter(Boolean);
        } catch (err) {
            LogError(
                `RecordNonRenewalOutcomesAction could not snapshot open outcome candidates: ` +
                    `${err instanceof Error ? err.message : String(err)}`,
            );
            return [];
        }
    }

    private async processConcludedContractNotifications(
        candidateIds: readonly string[],
        rv: NotificationRunViewProvider,
        contextUser: UserInfo | undefined,
    ): Promise<void> {
        try {
            const idList = candidateIds.map((id) => `'${EscapeSQLString(id)}'`).join(',');
            const res = await rv.RunView<ContractNotificationRow>(
                {
                    EntityName: CONTRACTS_ENTITY_NAME,
                    ExtraFilter: `ID IN (${idList}) AND NonRenewalOutcome IS NOT NULL`,
                    Fields: [
                        'ID',
                        'ContractNumber',
                        'CustomerOrganization',
                        'CompanyID',
                        'State',
                        'EndDate',
                        'TerminatedDate',
                        'NonRenewalOutcome',
                    ],
                    ResultType: 'simple',
                    IgnoreMaxRows: true,
                },
                contextUser,
            );
            if (!res?.Success) {
                LogError(
                    `RecordNonRenewalOutcomesAction could not load concluded contracts for notifications: ` +
                        `${res?.ErrorMessage ?? 'unknown error'}`,
                );
                return;
            }

            for (const contract of res.Results ?? []) {
                const outcome = Number(contract.NonRenewalOutcome);
                if (outcome === 1) {
                    await NotifyNonRenewalRecorded(
                        contract,
                        { reason: contract.TerminatedDate ? 'Terminated' : 'Expired' },
                        rv,
                        contextUser,
                        this.deps.notificationEngine,
                    );
                } else if (outcome === 0) {
                    await CompleteRenewalWindowNotificationsForContract(contract.ID, rv, contextUser);
                }
            }
        } catch (err) {
            LogError(
                `RecordNonRenewalOutcomesAction notification dispatch failed: ` +
                    `${err instanceof Error ? err.message : String(err)}`,
            );
        }
    }
}

/** Anti-tree-shaking anchor — `@RegisterClass` is a side effect of import. */
export function LoadRecordNonRenewalOutcomesAction(): void {
    void RecordNonRenewalOutcomesAction;
}
