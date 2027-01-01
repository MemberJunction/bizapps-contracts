---
"@mj-biz-apps/contracts-core-entities-server": minor
"@mj-biz-apps/contracts-actions": minor
"@mj-biz-apps/contracts-server": minor
---

Add Wave 4B Unified Inbox notification integration for BizApps Contracts:

- Ship 3 `MJ: User Notification Types` metadata records (`Contracts: Renewal Window Opening`, `Contracts: Renewal Terms Sweep Failed`, and `Contracts: Non-Renewal Recorded`) in `metadata/notification-types/` and register `notification-types` in `metadata/.mj-sync.json` `directoryOrder`.
- Wire `NotificationEngine`-backed server helpers, deduplication probes, and `ActionCompletedAt` auto-completion stamping across `ContractEntityServer`, `Contracts.SweepRenewalTerms`, and `Contracts.RecordNonRenewalOutcomes`.
- Document all notification types, triggers, recipients, channels, `ActionCompletedAt` hooks, and deduplication rules in `docs/NOTIFICATIONS.md`.
