# BizApps Contracts — Unified Inbox Notifications

BizApps Contracts integrates with MemberJunction's **Unified Inbox** exclusively through `NotificationEngine.Instance.SendNotification(...)` (`@memberjunction/notifications`). Production code never writes directly to `MJ: User Notifications` via `GetEntityObject` or `NewEntity`.

All notification calls pass Edge-10-compatible Unified Inbox metadata (`priority`, `needsAction`, `resourceRecordId`, `resourceEntityName`, `sourceApplicationId: '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F'`) while remaining fully compatible with published `@memberjunction/notifications` (`6.3.0-edge.4`–`edge.8`) and auto-stamping `ActionCompletedAt` when actionable items resolve.

---

## Notification Types (`MJ: User Notification Types`)

Metadata source: [`metadata/notification-types/.contracts-notification-types.json`](../metadata/notification-types/.contracts-notification-types.json) (registered in [`metadata/.mj-sync.json`](../metadata/.mj-sync.json) `directoryOrder`).

| Type Name | Metadata ID | Trigger Event | Recipients | Default Priority | NeedsAction | Default Channels | Icon & Color | Card Driver |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Contracts: Renewal Window Opening` | `3D7E91A4-6B2C-4F81-9E3A-C41B82D50F11` | Daily renewal sweep detects a live (`State = 'Active'`, `NonRenewalOutcome IS NULL`) contract entering its renewal notice window (`DaysUntilNoticeDeadline BETWEEN 0 AND 30`) or customer cancellation window (`IsInCancellationWindow = 1`) | Contract owner (direct record grants / `Contract Owner` role) & Account Manager (`Account Manager` / `Contracts Manager` roles; fallback to Contracts/RevOps Admin) | `High` (`Priority: 5`) | `true` | In-App: `true`<br>Email: `true`<br>SMS: `false` | `fa-file-contract` / `#B45309` | Standard (`null`) |
| `Contracts: Renewal Terms Sweep Failed` | `7A4C2E89-1F53-4D62-B80E-59E3A1C74B22` | `Contracts.SweepRenewalTerms` returns `PARTIAL` (one or more linked subscriptions refused updated terms) or `ERROR` (unhandled sweep exception) | Contracts / RevOps Administrators (`Contracts Admin`, `RevOps Admin`, `Administrator` roles) | `High` (`Priority: 5`) | `true` | In-App: `true`<br>Email: `true`<br>SMS: `false` | `fa-triangle-exclamation` / `#D32F2F` | Standard (`null`) |
| `Contracts: Non-Renewal Recorded` | `B61F80D3-9C47-4A25-8D1E-27F6C3E91A33` | `Contracts.RecordNonRenewalOutcomes` records `NonRenewalOutcome = 1` on an expired/terminated contract, or `ContractEntityServer.Save()` persists an immediately effective `TerminatedDate` | Contract owner & Finance Lead (`Contract Owner`, `Finance Lead`, `Finance Manager`, `Finance` roles; fallback to Contracts Admin) | `Normal` (`Priority: 10`) | `false` | In-App: `true`<br>Email: `false`<br>SMS: `false` | `fa-file-circle-xmark` / `#546E7A` | Standard (`null`) |

All three types set `AllowUserPreference: true`, `AutoExpireDays: 30`, and `WrapInBrandKit: true`.

---

## `ActionCompletedAt` Auto-Completion Hooks

Every actionable notification (`DefaultNeedsAction: true`) is automatically resolved via `StampNotificationsActionCompleted(...)`, which queries open (`ActionCompletedAt IS NULL`) `MJ: User Notifications` rows via `RunView` (`ResultType: 'entity_object'`), calls `row.Set('ActionCompletedAt', now)`, and persists via `row.Save()`. Failures are logged and never interrupt the primary domain transaction, and pre-Edge-10 schemas lacking `ActionCompletedAt` degrade gracefully.

| Notification Type Resolved | `ResourceRecordID` Key | Resolution Trigger | Implementation |
| --- | --- | --- | --- |
| `Contracts: Renewal Window Opening` | `Contract.ID` | Contract is **renewed** via re-papering (`SupersededByContractID` set on save or via `Contracts.Supersede`) or in-place term renewal (`EndDate` extended on save) | [`ContractEntityServer.ts`](../packages/CoreEntitiesServer/src/ContractEntityServer.ts) → `CompleteRenewalWindowNotificationsForContract` |
| `Contracts: Renewal Window Opening` | `Contract.ID` | Contract records **non-renewal** (`NonRenewalOutcome = 1`) or **renewal** (`NonRenewalOutcome = 0`) in `Contracts.RecordNonRenewalOutcomes`, or is terminated on save | [`record-nonrenewal-outcomes.action.ts`](../packages/Actions/src/record-nonrenewal-outcomes.action.ts) & [`ContractEntityServer.ts`](../packages/CoreEntitiesServer/src/ContractEntityServer.ts) → `NotifyNonRenewalRecorded` / `CompleteRenewalWindowNotificationsForContract` |
| `Contracts: Renewal Terms Sweep Failed` | `B8818305-AB67-4BDC-BDA3-7539F009DB1C` (`Contracts.SweepRenewalTerms` Action ID) | A subsequent run of `Contracts.SweepRenewalTerms` succeeds cleanly (`Failed.length === 0`, `ResultCode: 'SUCCESS'`) | [`renewal-terms-sweep.action.ts`](../packages/Server/src/custom/renewal-terms-sweep.action.ts) → `CompleteRenewalTermsSweepFailedNotifications` |

---

## Deduplication & Boundary Rules

1. **Repeated Daily Sweep Deduplication (`Contracts: Renewal Window Opening`):** Before dispatching, `HasExistingNotification` checks `MJ: User Notifications` (`ResultType: 'count_only'`) for an existing open (`ActionCompletedAt IS NULL`; pre-Edge-10 fallback `Unread = 1`) notification matching `(UserID, Contract.ID, NotificationTypeID)`. Repeated daily sweep runs skip already-notified recipients until the contract renews or concludes.
2. **Repeated Sweep Failure Deduplication (`Contracts: Renewal Terms Sweep Failed`):** Open (`ActionCompletedAt IS NULL`) failure alerts for `Contracts.SweepRenewalTerms` are deduplicated per admin user until a clean sweep stamps `ActionCompletedAt`; a regression after recovery raises a fresh alert.
3. **Non-Renewal Deduplication (`Contracts: Non-Renewal Recorded`):** Because `trgContract_RecordNonRenewalOutcome` fires on save and `Contracts.RecordNonRenewalOutcomes` runs hourly for expiries, `HasExistingNotification` checks `(UserID, Contract.ID, NotificationTypeID)` so a contract never emits duplicate non-renewal notices across save + hourly sweep paths.
4. **Zero Duplicate Finance Task Notifications (`bizapps-tasks` Boundary):** Optional finance contract-processing tasks (`CONTRACT_PROCESSING`, created by `bizapps-sales` on Close-Won and surfaced via [`task-filters.ts`](../packages/Angular/src/lib/data/task-filters.ts)) remain exclusively owned by `bizapps-tasks`. BizApps Contracts emits zero task assignment/due/overdue notifications.
5. **External Communication & Agent Request Boundaries:** Outbound email rendering and delivery preferences are delegated entirely to `NotificationEngine` (which integrates with `CommunicationEngine` and Brand Kit). AI copilot/agent approval requests continue flowing through MemberJunction's Wave 1 Agent Requests notifications.

---

## Source Map

- **Metadata:**
  - [`metadata/notification-types/.mj-sync.json`](../metadata/notification-types/.mj-sync.json)
  - [`metadata/notification-types/.contracts-notification-types.json`](../metadata/notification-types/.contracts-notification-types.json)
  - [`metadata/.mj-sync.json`](../metadata/.mj-sync.json)
- **Server Notification Service & `ActionCompletedAt` Hooks:**
  - [`packages/CoreEntitiesServer/src/contracts-notifications.ts`](../packages/CoreEntitiesServer/src/contracts-notifications.ts)
  - [`packages/CoreEntitiesServer/src/ContractEntityServer.ts`](../packages/CoreEntitiesServer/src/ContractEntityServer.ts)
  - [`packages/Server/src/custom/renewal-terms-sweep.action.ts`](../packages/Server/src/custom/renewal-terms-sweep.action.ts)
  - [`packages/Actions/src/record-nonrenewal-outcomes.action.ts`](../packages/Actions/src/record-nonrenewal-outcomes.action.ts)
- **Unit Tests:**
  - [`packages/CoreEntitiesServer/src/__tests__/contracts-notifications.test.ts`](../packages/CoreEntitiesServer/src/__tests__/contracts-notifications.test.ts)
  - [`packages/Server/src/__tests__/renewal-terms-sweep.action.test.ts`](../packages/Server/src/__tests__/renewal-terms-sweep.action.test.ts)
  - [`packages/Actions/src/__tests__/record-nonrenewal-outcomes.action.test.ts`](../packages/Actions/src/__tests__/record-nonrenewal-outcomes.action.test.ts)
