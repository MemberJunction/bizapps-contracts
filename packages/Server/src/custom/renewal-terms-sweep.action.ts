/**
 * @fileoverview `Contracts.SweepRenewalTerms` — the daily copy of every linked contract's renewal terms
 * to its orders' subscriptions (issue #77), plus Unified Inbox renewal notifications:
 *
 *  1. `Contracts: Renewal Window Opening` — notifies Contract owner & Account Manager when live
 *     contracts enter their renewal / non-renewal notice window (deduplicated per contract + user).
 *  2. `Contracts: Renewal Terms Sweep Failed` — notifies Contracts / RevOps admins when the sweep
 *     returns `PARTIAL` or `ERROR`, and auto-stamps `ActionCompletedAt` when a subsequent sweep
 *     succeeds cleanly (`SUCCESS`).
 *
 * Calls the sweep, reports tallies as outputs, never throws at the caller. A subscription that refused
 * the terms makes the run fail, so the job log shows it rather than a green night.
 *
 * @module @mj-biz-apps/contracts-server
 */
import { BaseAction } from '@memberjunction/actions';
import type { ActionParam, ActionResultSimple, RunActionParams } from '@memberjunction/actions-base';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import {
    CompleteRenewalTermsSweepFailedNotifications,
    type NotificationEngineLike,
    type NotificationRunViewProvider,
    NotifyContractsEnteringRenewalWindow,
    NotifyRenewalTermsSweepFailed,
    SweepContractRenewalTerms,
    type RenewalTermsProvider,
    type RenewalTermsSweepOutcome,
} from '@mj-biz-apps/contracts-core-entities-server';

function setOutput(params: RunActionParams, name: string, value: unknown): void {
    const existing = params.Params?.find((p) => p.Name?.toLowerCase() === name.toLowerCase());
    if (existing) {
        existing.Value = value;
        return;
    }
    params.Params = params.Params ?? [];
    params.Params.push({ Name: name, Value: value, Type: 'Output' } as ActionParam);
}

function describe(sweep: RenewalTermsSweepOutcome): string {
    const tallies =
        `Checked ${sweep.Contracts} linked contract(s): ${sweep.Updated} subscription(s) updated, ` +
        `${sweep.Unchanged} already current, ${sweep.Failed.length} not updated.`;
    return sweep.Failed.length
        ? `${tallies} ${sweep.Failed.map((f) => `${f.ContractNumber} / ${f.SubscriptionNumber}: ${f.Message}`).join(' | ')}`
        : tallies;
}

export interface SweepRenewalTermsActionDependencies {
    runViewProvider?: RenewalTermsProvider & NotificationRunViewProvider;
    notificationEngine?: NotificationEngineLike;
    sweepFn?: typeof SweepContractRenewalTerms;
}

@RegisterClass(BaseAction, 'Contracts.SweepRenewalTerms')
export class SweepRenewalTermsAction extends BaseAction {
    private readonly deps: SweepRenewalTermsActionDependencies;

    constructor(deps: SweepRenewalTermsActionDependencies = {}) {
        super();
        this.deps = deps;
    }

    protected async InternalRunAction(params: RunActionParams): Promise<ActionResultSimple> {
        const provider =
            this.deps.runViewProvider ??
            (RunView.FromMetadataProvider(Metadata.Provider) as RenewalTermsProvider & NotificationRunViewProvider);
        const sweepFn = this.deps.sweepFn ?? SweepContractRenewalTerms;

        try {
            const sweep = await sweepFn(provider, params.ContextUser);
            const message = describe(sweep);
            const isCleanSuccess = sweep.Failed.length === 0;

            setOutput(params, 'Contracts', sweep.Contracts);
            setOutput(params, 'Updated', sweep.Updated);
            setOutput(params, 'Unchanged', sweep.Unchanged);
            setOutput(params, 'Failed', JSON.stringify(sweep.Failed));

            // Unified Inbox notifications are isolated so a notification error never masks sweep results.
            try {
                if (isCleanSuccess) {
                    await CompleteRenewalTermsSweepFailedNotifications(provider, params.ContextUser);
                } else {
                    await NotifyRenewalTermsSweepFailed(
                        {
                            resultCode: 'PARTIAL',
                            summary: message,
                            sweep,
                        },
                        provider,
                        params.ContextUser,
                        this.deps.notificationEngine,
                    );
                }
            } catch (notifyErr) {
                LogError(
                    `SweepRenewalTermsAction sweep-status notification failed: ` +
                        `${notifyErr instanceof Error ? notifyErr.message : String(notifyErr)}`,
                );
            }

            try {
                await NotifyContractsEnteringRenewalWindow(
                    {},
                    provider,
                    params.ContextUser,
                    this.deps.notificationEngine,
                );
            } catch (windowErr) {
                LogError(
                    `SweepRenewalTermsAction renewal-window notification scan failed: ` +
                        `${windowErr instanceof Error ? windowErr.message : String(windowErr)}`,
                );
            }

            return {
                Success: isCleanSuccess,
                ResultCode: isCleanSuccess ? 'SUCCESS' : 'PARTIAL',
                Message: message,
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            const message = `The renewal terms sweep failed: ${errorMessage}`;

            try {
                await NotifyRenewalTermsSweepFailed(
                    {
                        resultCode: 'ERROR',
                        summary: message,
                        errorMessage,
                    },
                    provider,
                    params.ContextUser,
                    this.deps.notificationEngine,
                );
            } catch (notifyErr) {
                LogError(
                    `SweepRenewalTermsAction error notification failed: ` +
                        `${notifyErr instanceof Error ? notifyErr.message : String(notifyErr)}`,
                );
            }

            return {
                Success: false,
                ResultCode: 'ERROR',
                Message: message,
            };
        }
    }
}

/** Anti-tree-shaking anchor — `@RegisterClass` is a side effect of import. */
export function LoadSweepRenewalTermsAction(): void {
    void SweepRenewalTermsAction;
}
