---
"@mj-biz-apps/contracts-entities": minor
---

Fix SQL Server `Msg 10609` in `V202612081400__v6.3.x__RecordAccess_Slice7_Contracts.sql` by filtering `IDX_Contract_CreatingEntity_RecordUUID` on the non-computed `[CreatingEntityID] IS NOT NULL` column instead of the computed `[CreatingRecordUUID]` column (with matching PostgreSQL migration parity and updated split-bake provenance SHA-256).
