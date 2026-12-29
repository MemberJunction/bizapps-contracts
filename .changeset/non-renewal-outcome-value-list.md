---
"@mj-biz-apps/contracts-entities": minor
---

Seed the `0`/`1` `EntityFieldValue` rows and `ValueListType = 'List'` for `Contract.NonRenewalOutcome` via a host-independent migration (resolving `EntityFieldID` by entity and field name, with duplicate guards and a matching PostgreSQL counterpart) so clean installs no longer drift on CodeGen (#211).
