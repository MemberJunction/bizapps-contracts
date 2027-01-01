/**
 * Unit tests for BizApps Contracts Unified Inbox notifications (`contracts-notifications.ts`),
 * metadata alignment (`metadata/notification-types/`), deduplication, and `ActionCompletedAt`
 * auto-completion hooks.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { BaseEntity, type UserInfo } from '@memberjunction/core';
import { NotificationEngine, type NotificationResult, type SendNotificationParams } from '@memberjunction/notifications';
import { ContractEntityServer } from '../ContractEntityServer.js';
import {
    ACTIONS_ENTITY_NAME,
    BuildRenewalWindowFilter,
    CompleteRenewalTermsSweepFailedNotifications,
    CompleteRenewalWindowNotificationsForContract,
    CONTRACT_NOTIFICATION_TYPES,
    CONTRACTS_APPLICATION_ID,
    CONTRACTS_ENTITY_NAME,
    HasExistingNotification,
    IsContractInRenewalWindow,
    IsEndDateExtended,
    type NotificationEngineLike,
    type NotificationRunViewProvider,
    NotifyContractsEnteringRenewalWindow,
    NotifyNonRenewalRecorded,
    NotifyRenewalTermsSweepFailed,
    ResolveContractNotificationRecipients,
    StampNotificationsActionCompleted,
    SWEEP_RENEWAL_TERMS_ACTION_ID,
    type UnifiedInboxNotificationParams,
    USER_NOTIFICATIONS_ENTITY_NAME,
} from '../contracts-notifications.js';

const CONTEXT_USER = { ID: '00000000-0000-4000-8000-000000000099', Name: 'System' } as UserInfo;
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const AM_ID = '22222222-2222-4222-8222-222222222222';
const FINANCE_ID = '33333333-3333-4333-8333-333333333333';
const ADMIN_ID = '44444444-4444-4444-8444-444444444444';
const CONTRACT_ID = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';

interface StoredNotification {
    ID: string;
    UserID: string;
    ResourceRecordID: string;
    NotificationTypeID: string;
    Unread: boolean;
    ActionCompletedAt: Date | null;
    FailSave?: boolean;
}

function makeFakeEngine() {
    const sent: UnifiedInboxNotificationParams[] = [];
    const configCalls: number[] = [];
    const engine: NotificationEngineLike = {
        async Config() {
            configCalls.push(1);
        },
        async SendNotification(params: SendNotificationParams): Promise<NotificationResult> {
            sent.push(params as UnifiedInboxNotificationParams);
            return {
                success: true,
                inAppNotificationId: `NOTIF-${sent.length}`,
                deliveryChannels: { inApp: true, email: false, sms: false },
            };
        },
    };
    return { engine, sent, configCalls };
}

function makeFakeProvider(opts: {
    contracts?: Array<Record<string, unknown>>;
    grants?: Array<{ RecordUUID: string; PrincipalID: string }>;
    userRoles?: Array<{ UserID: string; Role: string }>;
    notifications?: StoredNotification[];
    simulatePreEdge10?: boolean;
}) {
    const notifications = opts.notifications ?? [];
    const stampedIds: string[] = [];

    const matchesFilter = (row: StoredNotification, filter: string): boolean => {
        const userMatch = /UserID='([^']+)'/i.exec(filter);
        if (userMatch && row.UserID.toLowerCase() !== userMatch[1].toLowerCase()) return false;
        const recordMatch = /ResourceRecordID='([^']+)'/i.exec(filter);
        if (recordMatch && row.ResourceRecordID.toLowerCase() !== recordMatch[1].toLowerCase()) return false;
        const typeMatch = /NotificationTypeID='([^']+)'/i.exec(filter);
        if (typeMatch && row.NotificationTypeID.toLowerCase() !== typeMatch[1].toLowerCase()) return false;
        if (/ActionCompletedAt IS NULL/i.test(filter) && row.ActionCompletedAt !== null) return false;
        if (/Unread=1/i.test(filter) && !row.Unread) return false;
        return true;
    };

    const wrapNotificationEntity = (row: StoredNotification) => ({
        Get(field: string) {
            return (row as unknown as Record<string, unknown>)[field];
        },
        Set(field: string, value: unknown) {
            if (field === 'ActionCompletedAt') {
                row.ActionCompletedAt = value as Date;
            }
        },
        LatestResult: { CompleteMessage: row.FailSave ? 'simulated save failure' : '' },
        async Save() {
            if (row.FailSave) return false;
            stampedIds.push(row.ID);
            return true;
        },
    });

    const provider: NotificationRunViewProvider = {
        async RunView(params) {
            const filter = params.ExtraFilter ?? '';
            if (params.EntityName === USER_NOTIFICATIONS_ENTITY_NAME) {
                if (opts.simulatePreEdge10 && /ActionCompletedAt/i.test(filter)) {
                    return {
                        Success: false,
                        Results: [],
                        ErrorMessage: "Invalid column name 'ActionCompletedAt'.",
                    } as never;
                }
                const matched = notifications.filter((n) => matchesFilter(n, filter));
                if (params.ResultType === 'count_only') {
                    return { Success: true, Results: [], TotalRowCount: matched.length } as never;
                }
                return {
                    Success: true,
                    Results: matched.map(wrapNotificationEntity),
                    TotalRowCount: matched.length,
                } as never;
            }
            if (params.EntityName === 'MJ: Record Access Grants') {
                const recordMatch = /RecordUUID='([^']+)'/i.exec(filter);
                const rows = (opts.grants ?? []).filter(
                    (g) => !recordMatch || g.RecordUUID.toLowerCase() === recordMatch[1].toLowerCase(),
                );
                return { Success: true, Results: rows } as never;
            }
            if (params.EntityName === 'MJ: User Roles') {
                const roles = [...filter.matchAll(/'([^']+)'/g)].map((m) => m[1].toLowerCase());
                const rows = (opts.userRoles ?? []).filter((r) => roles.includes(r.Role.toLowerCase()));
                return { Success: true, Results: rows } as never;
            }
            if (params.EntityName === CONTRACTS_ENTITY_NAME) {
                return { Success: true, Results: opts.contracts ?? [] } as never;
            }
            return { Success: true, Results: [] } as never;
        },
    };

    return { provider, notifications, stampedIds };
}

describe('contracts-notifications predicates & filters', () => {
    it('identifies active contracts entering their renewal notice window or cancellation window', () => {
        expect(
            IsContractInRenewalWindow({
                ID: CONTRACT_ID,
                State: 'Active',
                EndDate: '2026-12-31',
                DaysUntilNoticeDeadline: 15,
                IsInCancellationWindow: false,
                NonRenewalOutcome: null,
            }),
        ).toBe(true);

        expect(
            IsContractInRenewalWindow({
                ID: CONTRACT_ID,
                State: 'Active',
                EndDate: '2026-12-31',
                DaysUntilNoticeDeadline: 45,
                IsInCancellationWindow: true,
                NonRenewalOutcome: null,
            }),
        ).toBe(true);

        // Outside 30-day lead window and not in cancellation window
        expect(
            IsContractInRenewalWindow({
                ID: CONTRACT_ID,
                State: 'Active',
                EndDate: '2027-06-30',
                DaysUntilNoticeDeadline: 90,
                IsInCancellationWindow: false,
                NonRenewalOutcome: null,
            }),
        ).toBe(false);

        // Already concluded or non-active
        expect(
            IsContractInRenewalWindow({
                ID: CONTRACT_ID,
                State: 'Expired',
                EndDate: '2026-01-01',
                DaysUntilNoticeDeadline: 0,
                IsInCancellationWindow: true,
                NonRenewalOutcome: null,
            }),
        ).toBe(false);
        expect(
            IsContractInRenewalWindow({
                ID: CONTRACT_ID,
                State: 'Active',
                EndDate: '2026-12-31',
                DaysUntilNoticeDeadline: 5,
                NonRenewalOutcome: 0,
            }),
        ).toBe(false);
    });

    it('builds SQL filter using derived view columns', () => {
        const filter = BuildRenewalWindowFilter(30);
        expect(filter).toContain("State = 'Active'");
        expect(filter).toContain('NonRenewalOutcome IS NULL');
        expect(filter).toContain('DaysUntilNoticeDeadline >= 0 AND DaysUntilNoticeDeadline <= 30');
        expect(filter).toContain('IsInCancellationWindow = 1');
    });

    it('detects EndDate extension for in-place renewals', () => {
        expect(IsEndDateExtended('2026-12-31', '2027-12-31')).toBe(true);
        expect(IsEndDateExtended('2026-12-31', '2026-12-31')).toBe(false);
        expect(IsEndDateExtended('2026-12-31', '2026-06-30')).toBe(false);
        expect(IsEndDateExtended(null, '2027-12-31')).toBe(false);
    });
});

describe('NotifyContractsEnteringRenewalWindow (Contracts: Renewal Window Opening)', () => {
    it('notifies Contract owner & Account Manager with High priority and needsAction=true', async () => {
        const { engine, sent, configCalls } = makeFakeEngine();
        const { provider } = makeFakeProvider({
            contracts: [
                {
                    ID: CONTRACT_ID,
                    ContractNumber: 'CTR-2026-001',
                    CustomerOrganization: 'Acme Dairy Corp',
                    State: 'Active',
                    EndDate: '2026-12-31',
                    RenewalNoticeDeadline: '2026-11-30',
                    DaysUntilNoticeDeadline: 14,
                    IsInCancellationWindow: false,
                    AutoRenew: true,
                    NonRenewalOutcome: null,
                },
            ],
            grants: [{ RecordUUID: CONTRACT_ID, PrincipalID: OWNER_ID }],
            userRoles: [{ UserID: AM_ID, Role: 'Account Manager' }],
        });

        const res = await NotifyContractsEnteringRenewalWindow({}, provider, CONTEXT_USER, engine);

        expect(res.ContractsChecked).toBe(1);
        expect(res.NotificationsSent).toBe(2);
        expect(res.DuplicatesSkipped).toBe(0);
        expect(configCalls.length).toBe(2);
        expect(sent.map((s) => s.userId)).toEqual([OWNER_ID, AM_ID]);

        for (const payload of sent) {
            expect(payload.typeNameOrId).toBe(CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.Name);
            expect(payload.priority).toBe('High');
            expect(payload.needsAction).toBe(true);
            expect(payload.resourceRecordId).toBe(CONTRACT_ID);
            expect(payload.resourceEntityName).toBe(CONTRACTS_ENTITY_NAME);
            expect(payload.sourceApplicationId).toBe(CONTRACTS_APPLICATION_ID);
            expect(payload.title).toContain('CTR-2026-001');
        }
    });

    it('deduplicates repeated sweep runs so open notifications are never spammed', async () => {
        const notifications: StoredNotification[] = [];
        const sent: UnifiedInboxNotificationParams[] = [];
        const engine: NotificationEngineLike = {
            async Config() {},
            async SendNotification(params: SendNotificationParams): Promise<NotificationResult> {
                const p = params as UnifiedInboxNotificationParams;
                sent.push(p);
                notifications.push({
                    ID: `N-${notifications.length + 1}`,
                    UserID: p.userId,
                    ResourceRecordID: p.resourceRecordId!,
                    NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                    Unread: true,
                    ActionCompletedAt: null,
                });
                return { success: true, deliveryChannels: { inApp: true, email: true, sms: false } };
            },
        };
        const { provider } = makeFakeProvider({
            contracts: [
                {
                    ID: CONTRACT_ID,
                    ContractNumber: 'CTR-2026-001',
                    State: 'Active',
                    EndDate: '2026-12-31',
                    DaysUntilNoticeDeadline: 10,
                    NonRenewalOutcome: null,
                },
            ],
            userRoles: [
                { UserID: OWNER_ID, Role: 'Contract Owner' },
                { UserID: AM_ID, Role: 'Account Manager' },
            ],
            notifications,
        });

        // First daily sweep sends to both recipients
        const first = await NotifyContractsEnteringRenewalWindow({}, provider, CONTEXT_USER, engine);
        expect(first.NotificationsSent).toBe(2);
        expect(first.DuplicatesSkipped).toBe(0);

        // Second daily sweep skips both because open notifications already exist
        const second = await NotifyContractsEnteringRenewalWindow({}, provider, CONTEXT_USER, engine);
        expect(second.NotificationsSent).toBe(0);
        expect(second.DuplicatesSkipped).toBe(2);
        expect(sent).toHaveLength(2);
    });
});

describe('NotifyRenewalTermsSweepFailed & recovery ActionCompletedAt', () => {
    it('notifies Contracts / RevOps admins with High priority, needsAction=true, and deduplicates while open', async () => {
        const notifications: StoredNotification[] = [];
        const sent: UnifiedInboxNotificationParams[] = [];
        const engine: NotificationEngineLike = {
            async Config() {},
            async SendNotification(params: SendNotificationParams): Promise<NotificationResult> {
                const p = params as UnifiedInboxNotificationParams;
                sent.push(p);
                notifications.push({
                    ID: `SWEEP-${notifications.length + 1}`,
                    UserID: p.userId,
                    ResourceRecordID: p.resourceRecordId!,
                    NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.ID,
                    Unread: true,
                    ActionCompletedAt: null,
                });
                return { success: true, deliveryChannels: { inApp: true, email: true, sms: false } };
            },
        };
        const { provider, stampedIds } = makeFakeProvider({
            userRoles: [{ UserID: ADMIN_ID, Role: 'RevOps Admin' }],
            notifications,
        });

        const first = await NotifyRenewalTermsSweepFailed(
            {
                resultCode: 'PARTIAL',
                summary: 'Checked 2 linked contract(s): 1 subscription(s) updated, 0 already current, 1 not updated.',
                sweep: {
                    Contracts: 2,
                    Updated: 1,
                    Unchanged: 0,
                    Failed: [{ ContractNumber: 'CTR-0001', SubscriptionNumber: 'SUB-1', Message: 'refused' }],
                },
            },
            provider,
            CONTEXT_USER,
            engine,
        );
        expect(first.NotificationsSent).toBe(1);
        expect(sent[0].typeNameOrId).toBe(CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name);
        expect(sent[0].priority).toBe('High');
        expect(sent[0].needsAction).toBe(true);
        expect(sent[0].resourceRecordId).toBe(SWEEP_RENEWAL_TERMS_ACTION_ID);
        expect(sent[0].resourceEntityName).toBe(ACTIONS_ENTITY_NAME);

        // Repeated failure before recovery does not duplicate
        const duplicate = await NotifyRenewalTermsSweepFailed(
            { resultCode: 'ERROR', summary: 'DB timeout', errorMessage: 'DB timeout' },
            provider,
            CONTEXT_USER,
            engine,
        );
        expect(duplicate.NotificationsSent).toBe(0);
        expect(duplicate.DuplicatesSkipped).toBe(1);

        // Clean recovery stamps ActionCompletedAt
        const recovery = await CompleteRenewalTermsSweepFailedNotifications(provider, CONTEXT_USER);
        expect(recovery.StampedCount).toBe(1);
        expect(stampedIds).toEqual(['SWEEP-1']);
        expect(notifications[0].ActionCompletedAt).toBeInstanceOf(Date);

        // A subsequent failure AFTER recovery creates a fresh alert
        const afterRecovery = await NotifyRenewalTermsSweepFailed(
            { resultCode: 'ERROR', summary: 'New error', errorMessage: 'New error' },
            provider,
            CONTEXT_USER,
            engine,
        );
        expect(afterRecovery.NotificationsSent).toBe(1);
    });
});

describe('NotifyNonRenewalRecorded & renewal-window ActionCompletedAt stamping', () => {
    it('notifies owner & Finance lead (Normal, needsAction=false) and stamps open Renewal Window notifications', async () => {
        const notifications: StoredNotification[] = [
            {
                ID: 'OPEN-RENEWAL-1',
                UserID: OWNER_ID,
                ResourceRecordID: CONTRACT_ID,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                Unread: true,
                ActionCompletedAt: null,
            },
            {
                ID: 'OPEN-RENEWAL-2',
                UserID: AM_ID,
                ResourceRecordID: CONTRACT_ID,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                Unread: false,
                ActionCompletedAt: null,
            },
        ];
        const { engine, sent } = makeFakeEngine();
        const { provider, stampedIds } = makeFakeProvider({
            grants: [{ RecordUUID: CONTRACT_ID, PrincipalID: OWNER_ID }],
            userRoles: [{ UserID: FINANCE_ID, Role: 'Finance Lead' }],
            notifications,
        });

        const res = await NotifyNonRenewalRecorded(
            {
                ID: CONTRACT_ID,
                ContractNumber: 'CTR-2026-009',
                CustomerOrganization: 'Beta Creamery LLC',
                State: 'Expired',
                EndDate: '2026-11-30',
                NonRenewalOutcome: 1,
            },
            { reason: 'Expired' },
            provider,
            CONTEXT_USER,
            engine,
        );

        expect(res.CompletedOpenRenewalNotifications).toBe(2);
        expect(stampedIds).toEqual(['OPEN-RENEWAL-1', 'OPEN-RENEWAL-2']);
        expect(notifications[0].ActionCompletedAt).toBeInstanceOf(Date);
        expect(notifications[1].ActionCompletedAt).toBeInstanceOf(Date);

        expect(res.NotificationsSent).toBe(2);
        expect(sent.map((s) => s.userId)).toEqual([OWNER_ID, FINANCE_ID]);
        for (const payload of sent) {
            expect(payload.typeNameOrId).toBe(CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.Name);
            expect(payload.priority).toBe('Normal');
            expect(payload.needsAction).toBe(false);
            expect(payload.resourceRecordId).toBe(CONTRACT_ID);
            expect(payload.resourceEntityName).toBe(CONTRACTS_ENTITY_NAME);
            expect(payload.sourceApplicationId).toBe(CONTRACTS_APPLICATION_ID);
        }
    });

    it('stamps open Renewal Window Opening notifications when a contract renews', async () => {
        const notifications: StoredNotification[] = [
            {
                ID: 'OPEN-RENEWAL-9',
                UserID: OWNER_ID,
                ResourceRecordID: CONTRACT_ID,
                NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                Unread: true,
                ActionCompletedAt: null,
            },
        ];
        const { provider, stampedIds } = makeFakeProvider({ notifications });
        const stampedAt = new Date('2026-12-01T12:00:00.000Z');

        const res = await CompleteRenewalWindowNotificationsForContract(CONTRACT_ID, provider, CONTEXT_USER, stampedAt);

        expect(res.StampedCount).toBe(1);
        expect(res.FailedCount).toBe(0);
        expect(stampedIds).toEqual(['OPEN-RENEWAL-9']);
        expect(notifications[0].ActionCompletedAt).toEqual(stampedAt);
    });
});

describe('Pre-Edge-10 graceful degradation & recipient deduplication', () => {
    it('gracefully skips ActionCompletedAt stamping on pre-Edge-10 schemas without throwing', async () => {
        const { provider } = makeFakeProvider({ simulatePreEdge10: true });
        const res = await StampNotificationsActionCompleted({ resourceRecordId: CONTRACT_ID }, provider, CONTEXT_USER);
        expect(res.StampedCount).toBe(0);
        expect(res.SkippedPreEdge10).toBe(true);
    });

    it('falls back to Unread=1 dedup check on pre-Edge-10 schemas', async () => {
        const { provider } = makeFakeProvider({
            simulatePreEdge10: true,
            notifications: [
                {
                    ID: 'LEGACY-1',
                    UserID: OWNER_ID,
                    ResourceRecordID: CONTRACT_ID,
                    NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                    Unread: true,
                    ActionCompletedAt: null,
                },
            ],
        });
        const exists = await HasExistingNotification(
            {
                userId: OWNER_ID,
                resourceRecordId: CONTRACT_ID,
                notificationTypeId: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                onlyOpen: true,
            },
            provider,
            CONTEXT_USER,
        );
        expect(exists).toBe(true);
    });

    it('deduplicates recipients case-insensitively and falls back cleanly', async () => {
        const { provider } = makeFakeProvider({
            grants: [{ RecordUUID: CONTRACT_ID, PrincipalID: OWNER_ID.toLowerCase() }],
            userRoles: [
                { UserID: OWNER_ID.toUpperCase(), Role: 'Contract Owner' },
                { UserID: AM_ID, Role: 'Account Manager' },
            ],
        });
        const recipients = await ResolveContractNotificationRecipients(
            'renewal_owner_and_am',
            { contractId: CONTRACT_ID },
            provider,
            CONTEXT_USER,
        );
        expect(recipients).toHaveLength(2);
        expect(recipients.map((id) => id.toLowerCase())).toEqual([OWNER_ID.toLowerCase(), AM_ID.toLowerCase()]);

        // Empty roles/grants falls back to contextUser
        const emptyProvider = makeFakeProvider({}).provider;
        const fallback = await ResolveContractNotificationRecipients('sweep_admins', {}, emptyProvider, CONTEXT_USER);
        expect(fallback).toEqual([CONTEXT_USER.ID]);
    });

    it('never throws when an individual notification save fails during stamping', async () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { provider } = makeFakeProvider({
            notifications: [
                {
                    ID: 'FAIL-1',
                    UserID: OWNER_ID,
                    ResourceRecordID: CONTRACT_ID,
                    NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                    Unread: true,
                    ActionCompletedAt: null,
                    FailSave: true,
                },
            ],
        });
        const res = await StampNotificationsActionCompleted({ resourceRecordId: CONTRACT_ID }, provider, CONTEXT_USER);
        expect(res.StampedCount).toBe(0);
        expect(res.FailedCount).toBe(1);
        spy.mockRestore();
    });
});

describe('Metadata alignment for notification-types', () => {
    const repoRoot = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));

    it('ships all 3 MJ: User Notification Types matching constants and Edge 10 Unified Inbox fields', () => {
        const raw = readFileSync(
            resolve(repoRoot, 'metadata/notification-types/.contracts-notification-types.json'),
            'utf8',
        );
        const records = JSON.parse(raw) as Array<{
            fields: Record<string, unknown>;
            primaryKey: { ID: string };
        }>;
        expect(records).toHaveLength(3);

        const byName = new Map(records.map((r) => [r.fields.Name, r]));

        const renewal = byName.get(CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.Name);
        expect(renewal?.primaryKey.ID).toBe(CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID);
        expect(renewal?.fields).toMatchObject({
            DefaultPriority: 'High',
            Priority: 5,
            DefaultNeedsAction: true,
            DefaultInApp: true,
            DefaultEmail: true,
            DefaultSMS: false,
            Icon: 'fa-file-contract',
            Color: '#B45309',
            WrapInBrandKit: true,
        });

        const sweepFailed = byName.get(CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.Name);
        expect(sweepFailed?.primaryKey.ID).toBe(CONTRACT_NOTIFICATION_TYPES.RENEWAL_TERMS_SWEEP_FAILED.ID);
        expect(sweepFailed?.fields).toMatchObject({
            DefaultPriority: 'High',
            Priority: 5,
            DefaultNeedsAction: true,
            DefaultInApp: true,
            DefaultEmail: true,
            DefaultSMS: false,
            Icon: 'fa-triangle-exclamation',
            Color: '#D32F2F',
            WrapInBrandKit: true,
        });

        const nonRenewal = byName.get(CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.Name);
        expect(nonRenewal?.primaryKey.ID).toBe(CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.ID);
        expect(nonRenewal?.fields).toMatchObject({
            DefaultPriority: 'Normal',
            Priority: 10,
            DefaultNeedsAction: false,
            DefaultInApp: true,
            DefaultEmail: false,
            DefaultSMS: false,
            Icon: 'fa-file-circle-xmark',
            Color: '#546E7A',
            WrapInBrandKit: true,
        });
    });

    it('lists notification-types in metadata/.mj-sync.json directoryOrder', () => {
        const sync = JSON.parse(readFileSync(resolve(repoRoot, 'metadata/.mj-sync.json'), 'utf8')) as {
            directoryOrder: string[];
        };
        expect(sync.directoryOrder).toContain('notification-types');
    });
});

describe('ContractEntityServer.Save() renewal & termination notification hooks', () => {
    function makeContractServerHarness(opts: {
        initial: {
            ID: string;
            ContractNumber: string;
            SupersededByContractID?: string | null;
            OldSupersededByContractID?: string | null;
            EndDate?: Date | null;
            OldEndDate?: Date | null;
            TerminatedDate?: Date | null;
            OldTerminatedDate?: Date | null;
        };
        openNotifications: StoredNotification[];
    }) {
        const { provider, notifications, stampedIds } = makeFakeProvider({
            grants: [{ RecordUUID: opts.initial.ID, PrincipalID: OWNER_ID }],
            userRoles: [{ UserID: FINANCE_ID, Role: 'Finance Lead' }],
            notifications: opts.openNotifications,
        });

        const fields: Record<string, { Value: unknown; OldValue: unknown; Dirty: boolean }> = {
            AnnualIncreasePercent: { Value: null, OldValue: null, Dirty: false },
            CarryDiscountOnRenewal: { Value: false, OldValue: false, Dirty: false },
            SupersededByContractID: {
                Value: opts.initial.SupersededByContractID ?? null,
                OldValue: opts.initial.OldSupersededByContractID ?? null,
                Dirty: (opts.initial.SupersededByContractID ?? null) !== (opts.initial.OldSupersededByContractID ?? null),
            },
            EndDate: {
                Value: opts.initial.EndDate ?? null,
                OldValue: opts.initial.OldEndDate ?? null,
                Dirty: String(opts.initial.EndDate ?? '') !== String(opts.initial.OldEndDate ?? ''),
            },
            TerminatedDate: {
                Value: opts.initial.TerminatedDate ?? null,
                OldValue: opts.initial.OldTerminatedDate ?? null,
                Dirty: String(opts.initial.TerminatedDate ?? '') !== String(opts.initial.OldTerminatedDate ?? ''),
            },
        };

        const instance = Object.create(ContractEntityServer.prototype) as ContractEntityServer;
        Object.defineProperties(instance, {
            IsSaved: { value: true, configurable: true },
            ID: { value: opts.initial.ID, configurable: true },
            ContractNumber: { value: opts.initial.ContractNumber, configurable: true },
            ContractTypeID: { value: null, configurable: true },
            ContractTemplateID: { value: null, configurable: true },
            CustomerOrganization: { value: 'Alpine Creamery', configurable: true },
            CompanyID: { value: 'COMP-1', configurable: true },
            State: { value: 'Active', configurable: true },
            SupersededByContractID: { value: opts.initial.SupersededByContractID ?? null, configurable: true },
            EndDate: { value: opts.initial.EndDate ?? null, configurable: true },
            TerminatedDate: { value: opts.initial.TerminatedDate ?? null, configurable: true },
            RunViewProviderToUse: { value: provider, configurable: true },
            ContextCurrentUser: { value: CONTEXT_USER, configurable: true },
        });
        (instance as unknown as { GetFieldByName: (name: string) => unknown }).GetFieldByName = (name: string) =>
            fields[name] ?? null;

        return { instance, notifications, stampedIds };
    }

    it('stamps ActionCompletedAt on open Renewal Window Opening notifications when a contract is renewed via supersession', async () => {
        const superSaveSpy = vi.spyOn(BaseEntity.prototype, 'Save').mockResolvedValue(true);
        try {
            const { instance, notifications, stampedIds } = makeContractServerHarness({
                initial: {
                    ID: CONTRACT_ID,
                    ContractNumber: 'CTR-2026-200',
                    OldSupersededByContractID: null,
                    SupersededByContractID: 'EEEEEEEE-EEEE-4EEE-8EEE-EEEEEEEEEEEE',
                },
                openNotifications: [
                    {
                        ID: 'RENEWAL-OPEN-1',
                        UserID: OWNER_ID,
                        ResourceRecordID: CONTRACT_ID,
                        NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                        Unread: true,
                        ActionCompletedAt: null,
                    },
                ],
            });

            const saved = await instance.Save();
            expect(saved).toBe(true);
            expect(stampedIds).toEqual(['RENEWAL-OPEN-1']);
            expect(notifications[0].ActionCompletedAt).toBeInstanceOf(Date);
        } finally {
            superSaveSpy.mockRestore();
        }
    });

    it('stamps ActionCompletedAt on open Renewal Window Opening notifications when EndDate is extended (in-place renewal)', async () => {
        const superSaveSpy = vi.spyOn(BaseEntity.prototype, 'Save').mockResolvedValue(true);
        try {
            const { instance, notifications, stampedIds } = makeContractServerHarness({
                initial: {
                    ID: CONTRACT_ID,
                    ContractNumber: 'CTR-2026-201',
                    OldEndDate: new Date('2026-12-31T00:00:00.000Z'),
                    EndDate: new Date('2027-12-31T00:00:00.000Z'),
                },
                openNotifications: [
                    {
                        ID: 'RENEWAL-OPEN-2',
                        UserID: AM_ID,
                        ResourceRecordID: CONTRACT_ID,
                        NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                        Unread: true,
                        ActionCompletedAt: null,
                    },
                ],
            });

            const saved = await instance.Save();
            expect(saved).toBe(true);
            expect(stampedIds).toEqual(['RENEWAL-OPEN-2']);
            expect(notifications[0].ActionCompletedAt).toBeInstanceOf(Date);
        } finally {
            superSaveSpy.mockRestore();
        }
    });

    it('stamps open Renewal Window alerts and sends Non-Renewal Recorded when TerminatedDate is saved effective today or earlier', async () => {
        const superSaveSpy = vi.spyOn(BaseEntity.prototype, 'Save').mockResolvedValue(true);
        const sent: UnifiedInboxNotificationParams[] = [];
        const configSpy = vi.spyOn(NotificationEngine.Instance, 'Config').mockResolvedValue(undefined);
        const sendSpy = vi
            .spyOn(NotificationEngine.Instance, 'SendNotification')
            .mockImplementation(async (params: SendNotificationParams) => {
                sent.push(params as UnifiedInboxNotificationParams);
                return { success: true, deliveryChannels: { inApp: true, email: false, sms: false } };
            });

        try {
            const { instance, notifications, stampedIds } = makeContractServerHarness({
                initial: {
                    ID: CONTRACT_ID,
                    ContractNumber: 'CTR-2026-202',
                    OldTerminatedDate: null,
                    TerminatedDate: new Date('2026-01-15T00:00:00.000Z'),
                },
                openNotifications: [
                    {
                        ID: 'RENEWAL-OPEN-3',
                        UserID: OWNER_ID,
                        ResourceRecordID: CONTRACT_ID,
                        NotificationTypeID: CONTRACT_NOTIFICATION_TYPES.RENEWAL_WINDOW_OPENING.ID,
                        Unread: true,
                        ActionCompletedAt: null,
                    },
                ],
            });

            const saved = await instance.Save();
            expect(saved).toBe(true);
            expect(stampedIds).toEqual(['RENEWAL-OPEN-3']);
            expect(notifications[0].ActionCompletedAt).toBeInstanceOf(Date);
            expect(sent).toHaveLength(2);
            expect(sent.map((s) => s.userId)).toEqual([OWNER_ID, FINANCE_ID]);
            expect(sent[0].typeNameOrId).toBe(CONTRACT_NOTIFICATION_TYPES.NON_RENEWAL_RECORDED.Name);
            expect(sent[0].priority).toBe('Normal');
            expect(sent[0].needsAction).toBe(false);
        } finally {
            superSaveSpy.mockRestore();
            configSpy.mockRestore();
            sendSpy.mockRestore();
        }
    });
});
