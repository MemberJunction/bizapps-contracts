---
"@mj-biz-apps/contracts-ng": minor
---

Expose three additional compiled Home and dashboard widgets registered under `BaseDashboardPart` and published as `MJ: Components` metadata in `metadata/applications/.contracts-application.json`:

- `ContractsPortfolioSummaryWidget` (`ContractsPortfolioSummary`) — contract lifecycle state KPIs (`Active`, `Executed`, `Draft`, `Awaiting Paper`) and obligation health indicators (`Notice Deadlines Missed`, `Notice Open`, `Cancellation Window`, `High / Critical Renewal Risk`, `Auto-Renewing`, `With Special Terms`) loaded in a single batched `RunViews` (`ResultType: 'count_only'`) call.
- `ContractsExpiringSoonWidget` (`ContractsExpiringSoon`) — live contracts reaching term end soon with interactive filtering across manual renewal, auto-renew, and cancellation window buckets.
- `ContractsRecentModificationsWidget` (`ContractsRecentModifications`) — latest negotiated deviations from standard contract provisions (narrow projection omitting `nvarchar(max)` blobs) with interactive top-modified provision filter chips.
