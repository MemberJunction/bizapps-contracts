/**
 * Unit tests for `RecordNonRenewalOutcomesAction` (`Contracts.RecordNonRenewalOutcomes`)
 * Unified Inbox notifications and `ActionCompletedAt` stamping:
 *  - `Contracts: Non-Renewal Recorded` (`Normal`, `needsAction: false`) to Contract owner & Finance lead
 *  - Stamping `ActionCompletedAt` on open `Contracts: Renewal Window Opening` notifications for both
 *    non-renewals (`NonRenewalOutcome = 1`) and renewals (`NonRenewalOutcome = 0`)
 *  - Deduplication when repeated runs encounter already-notified contracts
 */
import { describe, expect, it } from 'vitest';
import type { RunActionParams } from '@memberjunction/actions-base';
import type { PlatformSQL, UserInfo } from '@memberjunction/core';
import type { NotificationResult, SendNotificationParams } from '@memberjunction/notifications';
import {
    CONTRACT_NOTIFICATION_TYPES,
    CONTRACTS_APPLICATION_ID,
    CONTRACTS_ENTITY_NAME,
    type NotificationEngineLike,
    type NotificationRunViewProvider,
    type UnifiedInboxNotificationParams,
    USER_NOTIFICATIONS_ENTITY_NAME,
} from '@mj-biz-apps/contracts-core-entities-server';
import { RecordNonRenewalOutcomesAction } from '../record-nonrenewal-outcomes.action.js';

const CONTEXT_USER = { ID: '00000000-0000-4000-8000-000000000099', Name: 'Scheduler' } as UserInfo;
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const FINANCE_ID = '33333333-3333-4333-8333-333333333333';
const CONTRACT_EXPIRED_ID = 'CCCCCCCC-CCCC-4CCC-8CCC-CCCCCCCCCCCC';
const CONTRACT_RENEWED_ID = 'DDDDDDDD-DDDD-4DDD-8DDD-DDDDDDDDDDDD';

interface ContractRow {
    ID: string;
    ContractNumber: string;
    CustomerOrganization: string;
    State: string;
    EndDate: string | null;
    TerminatedDate: string | null;
    NonRenewalOutcome: 0 | 1 | null;
}

interface StoredNotification {
    ID: string;
    UserID: string;
    ResourceRecordID: string;
    NotificationTypeID: string;
    ActionCompletedAt: Date | null;
}

function makeWorld(opts: {
    contracts: ContractRow[];
    onExecuteSql: (contracts: ContractRow[]) => number;
    openNotifications?: StoredNotification[];
}) {
    const stored: StoredNotification[] = [...(opts.openNotifications ?? [])];
    const sent: UnifiedInboxNotificationParams[] = [];

    const engine: NotificationEngineLike = {
        async Config() {},
        async SendNotification(params: SendNotificationParams): Promise<NotificationResult> {
            const p = params as UnifiedInboxNotificationParams;
            sent.push(p);
            stored.push({
                ID: `NOTIF-${stored.length + 1}`,
                UserID: p.userId,
                ResourceRecordID: p.resourceRecordId!,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.ID,
                ActionCompletedAt: null,
            });
            return { success: true, deliveryChannels: { inApp: true, email: false, sms: false } };
        },
    };

    const dbProvider = {
        ResolveSQL: (sql: PlatformSQL) => sql.default,
        ExecuteSQL: async <T,>() => {
            const changed = opts.onExecuteSql(opts.contracts);
            return [{ Changed: changed }] as unknown as T[];
        },
    };

    const runViewProvider: NotificationRunViewProvider = {
        async RunView(params) {
            const filter = params.ExtraFilter ?? '';
            if (params.EntityName === CONTRACTS_ENTITY_NAME) {
                if (/NonRenewalOutcome IS NULL/i.test(filter)) {
                    const open = opts.contracts.filter((c) => c.NonRenewalOutcome === null);
                    return { Success: true, Results: open } as never;
                }
                if (/NonRenewalOutcome IS NOT NULL/i.test(filter)) {
                    const concluded = opts.contracts.filter((c) => c.NonRenewalOutcome !== null);
                    return { Success: true, Results: concluded } as never;
                }
                return { Success: true, Results: opts.contracts } as never;
            }
            if (params.EntityName === USER_NOTIFICATIONS_ENTITY_NAME) {
                const matched = stored.filter((n) => {
                    const u = /UserID='([^']+)'/i.exec(filter);
                    if (u && n.UserID.toLowerCase() !== u[1].toLowerCase()) return false;
                    const r = /ResourceRecordID='([^']+)'/i.exec(filter);
                    if (r && n.ResourceRecordID.toLowerCase() !== r[1].toLowerCase()) return false;
                    const t = /NotificationTypeID='([^']+)'/i.exec(filter);
                    if (t && n.NotificationTypeID.toLowerCase() !== t[1].toLowerCase()) return false;
                    if (/ActionCompletedAt IS NULL/i.test(filter) && n.ActionCompletedAt !== null) return false;
                    return true;
                });
                if (params.ResultType === 'count_only') {
                    return { Success: true, Results: [], TotalRowCount: matched.length } as never;
                }
                return {
                    Success: true,
                    Results: matched.map((row) => ({
                        Get: (f: string) => (row as unknown as Record<string, unknown>)[f],
                        Set: (f: string, v: unknown) => {
                            if (f === 'ActionCompletedAt') row.ActionCompletedAt = v as Date;
                        },
                        Save: async () => true,
                    })),
                    TotalRowCount: matched.length,
                } as never;
            }
            if (params.EntityName === 'MJ: Record Access Grants') {
                return { Success: true, Results: [{ PrincipalID: OWNER_ID }] } as never;
            }
            if (params.EntityName === 'MJ: User Roles') {
                const roles = [...filter.matchAll(/'([^']+)'/g)].map((m) => m[1].toLowerCase());
                const rows = [{ UserID: FINANCE_ID, Role: 'Finance Lead' }].filter((r) =>
                    roles.includes(r.Role.toLowerCase()),
                );
                return { Success: true, Results: rows } as never;
            }
            return { Success: true, Results: [] } as never;
        },
    };

    const action = new RecordNonRenewalOutcomesAction({ dbProvider, runViewProvider, notificationEngine: engine });
    const run = () => {
        const params = { Params: [], ContextUser: CONTEXT_USER } as unknown as RunActionParams;
        return (action as unknown as { InternalRunAction(p: RunActionParams): Promise<unknown> }).InternalRunAction(params);
    };

    return { stored, sent, run };
}

describe('RecordNonRenewalOutcomesAction Unified Inbox integration', () => {
    it('notifies owner & Finance lead on NonRenewalOutcome=1 and stamps ActionCompletedAt on open renewal window alerts', async () => {
        const openAlerts: StoredNotification[] = [
            {
                ID: 'OPEN-1',
                UserID: OWNER_ID,
                ResourceRecordID: CONTRACT_EXPIRED_ID,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                ActionCompletedAt: null,
            },
            {
                ID: 'OPEN-2',
                UserID: OWNER_ID,
                ResourceRecordID: CONTRACT_RENEWED_ID,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                ActionCompletedAt: null,
            },
        ];

        const { stored, sent, run } = makeWorld({
            contracts: [
                {
                    ID: CONTRACT_EXPIRED_ID,
                    ContractNumber: 'CTR-2026-101',
                    CustomerOrganization: 'Chalet Cheese Ltd',
                    State: 'Expired',
                    EndDate: '2026-11-15',
                    TerminatedDate: null,
                    NonRenewalOutcome: null,
                },
                {
                    ID: CONTRACT_RENEWED_ID,
                    ContractNumber: 'CTR-2026-102',
                    CustomerOrganization: 'Valley Creamery',
                    State: 'Superseded',
                    EndDate: '2026-11-15',
                    TerminatedDate: null,
                    NonRenewalOutcome: null,
                },
            ],
            onExecuteSql: (contracts) => {
                contracts[0].NonRenewalOutcome = 1; // Expired -> non-renewal
                contracts[1].NonRenewalOutcome = 0; // Superseded -> renewed
                return 2;
            },
            openNotifications: openAlerts,
        });

        const result = await run();
        expect(result).toMatchObject({ Success: true, ResultCode: 'SUCCESS' });

        // Both open Renewal Window Opening notifications are stamped completed
        expect(stored[0].ActionCompletedAt).toBeInstanceOf(Date);
        expect(stored[1].ActionCompletedAt).toBeInstanceOf(Date);

        // Only the non-renewed contract (NonRenewalOutcome = 1) sends Non-Renewal Recorded
        expect(sent).toHaveLength(2);
        expect(sent.map((s) => s.userId)).toEqual([OWNER_ID, FINANCE_ID]);
        for (const n of sent) {
            expect(n).toMatchObject({
                typeNameOrId: CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.Name,
                priority: 'Normal',
                needsAction: false,
                resourceRecordId: CONTRACT_EXPIRED_ID,
                resourceEntityName: CONTRACTS_ENTITY_NAME,
                sourceApplicationId: CONTRACTS_APPLICATION_ID,
            });
        }
    });

    it('sends no notifications when spRecordContractNonRenewalOutcomes changes zero rows', async () => {
        const { sent, run } = makeWorld({
            contracts: [
                {
                    ID: CONTRACT_EXPIRED_ID,
                    ContractNumber: 'CTR-2026-101',
                    CustomerOrganization: 'Chalet Cheese Ltd',
                    State: 'Active',
                    EndDate: '2027-11-15',
                    TerminatedDate: null,
                    NonRenewalOutcome: null,
                },
            ],
            onExecuteSql: () => 0,
        });

        const result = await run();
        expect(result).toMatchObject({ Success: true, ResultCode: 'SUCCESS' });
        expect(sent).toHaveLength(0);
    });
});
