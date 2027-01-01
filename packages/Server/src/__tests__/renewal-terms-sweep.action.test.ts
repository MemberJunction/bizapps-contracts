/**
 * Unit tests for `SweepRenewalTermsAction` (`Contracts.SweepRenewalTerms`) Unified Inbox
 * notifications:
 *  - `Contracts: Renewal Terms Sweep Failed` on PARTIAL and ERROR
 *  - `ActionCompletedAt` auto-stamping on subsequent clean SUCCESS recovery
 *  - `Contracts: Renewal Window Opening` detection and deduplication on repeated sweeps
 */
import { describe, expect, it } from 'vitest';
import type { RunActionParams } from '@memberjunction/actions-base';
import type { UserInfo } from '@memberjunction/core';
import type { NotificationResult, SendNotificationParams } from '@memberjunction/notifications';
import {
    ACTIONS_ENTITY_NAME,
    CONTRACT_NOTIFICATION_TYPES,
    CONTRACTS_APPLICATION_ID,
    CONTRACTS_ENTITY_NAME,
    type NotificationEngineLike,
    type NotificationRunViewProvider,
    type RenewalTermsProvider,
    type RenewalTermsSweepOutcome,
    SWEEP_RENEWAL_TERMS_ACTION_ID,
    type UnifiedInboxNotificationParams,
    USER_NOTIFICATIONS_ENTITY_NAME,
} from '@mj-biz-apps/contracts-core-entities-server';
import { SweepRenewalTermsAction } from '../custom/renewal-terms-sweep.action.js';

const CONTEXT_USER = { ID: '00000000-0000-4000-8000-000000000099', Name: 'Scheduler' } as UserInfo;
const ADMIN_ID = '44444444-4444-4444-8444-444444444444';
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const AM_ID = '22222222-2222-4222-8222-222222222222';
const CONTRACT_ID = 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB';

interface StoredNotification {
    ID: string;
    UserID: string;
    ResourceRecordID: string;
    NotificationTypeID: string;
    ActionCompletedAt: Date | null;
}

function makeHarness(contracts: Array<Record<string, unknown>> = []) {
    const stored: StoredNotification[] = [];
    const sent: UnifiedInboxNotificationParams[] = [];

    const engine: NotificationEngineLike = {
        async Config() {},
        async SendNotification(params: SendNotificationParams): Promise<NotificationResult> {
            const p = params as UnifiedInboxNotificationParams;
            sent.push(p);
            const typeId =
                p.typeNameOrId === CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name
                    ? CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.ID
                    : CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID;
            stored.push({
                ID: `NOTIF-${stored.length + 1}`,
                UserID: p.userId,
                ResourceRecordID: p.resourceRecordId!,
                NotificationTypeID: typeId,
                ActionCompletedAt: null,
            });
            return { success: true, deliveryChannels: { inApp: true, email: true, sms: false } };
        },
    };

    const provider: RenewalTermsProvider & NotificationRunViewProvider = {
        async RunView(params) {
            const filter = params.ExtraFilter ?? '';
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
                const allRoles = [
                    { UserID: ADMIN_ID, Role: 'Contracts Admin' },
                    { UserID: AM_ID, Role: 'Account Manager' },
                ];
                return {
                    Success: true,
                    Results: allRoles.filter((r) => roles.includes(r.Role.toLowerCase())),
                } as never;
            }
            if (params.EntityName === CONTRACTS_ENTITY_NAME) {
                return { Success: true, Results: contracts } as never;
            }
            return { Success: true, Results: [] } as never;
        },
    };

    const runAction = (action: SweepRenewalTermsAction) => {
        const params = { Params: [], ContextUser: CONTEXT_USER } as unknown as RunActionParams;
        return (action as unknown as { InternalRunAction(p: RunActionParams): Promise<unknown> }).InternalRunAction(params);
    };

    return { stored, sent, engine, provider, runAction };
}

describe('SweepRenewalTermsAction Unified Inbox integration', () => {
    it('sends Renewal Terms Sweep Failed on PARTIAL and stamps ActionCompletedAt when a subsequent sweep succeeds', async () => {
        const { stored, sent, engine, provider, runAction } = makeHarness();

        let nextOutcome: RenewalTermsSweepOutcome = {
            Contracts: 1,
            Updated: 0,
            Unchanged: 0,
            Failed: [{ ContractNumber: 'CTR-001', SubscriptionNumber: 'SUB-1', Message: 'locked' }],
        };
        const action = new SweepRenewalTermsAction({
            runViewProvider: provider,
            notificationEngine: engine,
            sweepFn: async () => nextOutcome,
        });

        // 1. PARTIAL sweep triggers High / NeedsAction alert to admins
        const partial = await runAction(action);
        expect(partial).toMatchObject({ Success: false, ResultCode: 'PARTIAL' });
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            userId: ADMIN_ID,
            typeNameOrId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name,
            priority: 'High',
            needsAction: true,
            resourceRecordId: SWEEP_RENEWAL_TERMS_ACTION_ID,
            resourceEntityName: ACTIONS_ENTITY_NAME,
            sourceApplicationId: CONTRACTS_APPLICATION_ID,
        });
        expect(stored[0].ActionCompletedAt).toBeNull();

        // 2. Subsequent clean SUCCESS auto-stamps ActionCompletedAt
        nextOutcome = { Contracts: 1, Updated: 1, Unchanged: 0, Failed: [] };
        const recovered = await runAction(action);
        expect(recovered).toMatchObject({ Success: true, ResultCode: 'SUCCESS' });
        expect(stored[0].ActionCompletedAt).toBeInstanceOf(Date);
    });

    it('sends Renewal Terms Sweep Failed on ERROR when sweep throws', async () => {
        const { sent, engine, provider, runAction } = makeHarness();
        const action = new SweepRenewalTermsAction({
            runViewProvider: provider,
            notificationEngine: engine,
            sweepFn: async () => {
                throw new Error('Orders database unavailable');
            },
        });

        const res = await runAction(action);
        expect(res).toMatchObject({ Success: false, ResultCode: 'ERROR' });
        expect(sent).toHaveLength(1);
        expect(sent[0].typeNameOrId).toBe(CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name);
        expect(sent[0].priority).toBe('High');
        expect(sent[0].needsAction).toBe(true);
        expect(sent[0].message).toContain('Orders database unavailable');
    });

    it('notifies Renewal Window Opening for eligible contracts and deduplicates across repeated sweep runs', async () => {
        const { sent, engine, provider, runAction } = makeHarness([
            {
                ID: CONTRACT_ID,
                ContractNumber: 'CTR-2026-042',
                CustomerOrganization: 'Alpine Cheese Co',
                State: 'Active',
                EndDate: '2026-12-31',
                RenewalNoticeDeadline: '2026-11-30',
                DaysUntilNoticeDeadline: 12,
                IsInCancellationWindow: false,
                AutoRenew: true,
                NonRenewalOutcome: null,
            },
        ]);

        const action = new SweepRenewalTermsAction({
            runViewProvider: provider,
            notificationEngine: engine,
            sweepFn: async () => ({ Contracts: 1, Updated: 0, Unchanged: 1, Failed: [] }),
        });

        // First run sends to Owner + Account Manager
        await runAction(action);
        expect(sent).toHaveLength(2);
        expect(sent.map((s) => s.userId)).toEqual([OWNER_ID, AM_ID]);
        expect(sent[0]).toMatchObject({
            typeNameOrId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.Name,
            priority: 'High',
            needsAction: true,
            resourceRecordId: CONTRACT_ID,
            resourceEntityName: CONTRACTS_ENTITY_NAME,
            sourceApplicationId: CONTRACTS_APPLICATION_ID,
        });

        // Second run must not duplicate
        await runAction(action);
        expect(sent).toHaveLength(2);
    });
});
