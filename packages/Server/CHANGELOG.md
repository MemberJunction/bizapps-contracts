# @mj-biz-apps/contracts-server

## 7.1.0

### Minor Changes

- 7f30a04: Add Wave 4B Unified Inbox notification integration for BizApps Contracts:

  - Ship 3 `MJ: User Notification Types` metadata records (`Contracts: Renewal Window Opening`, `Contracts: Renewal Terms Sweep Failed`, and `Contracts: Non-Renewal Recorded`) in `metadata/notification-types/` and register `notification-types` in `metadata/.mj-sync.json` `directoryOrder`.
  - Wire `NotificationEngine`-backed server helpers, deduplication probes, and `ActionCompletedAt` auto-completion stamping across `ContractEntityServer`, `Contracts.SweepRenewalTerms`, and `Contracts.RecordNonRenewalOutcomes`.
  - Document all notification types, triggers, recipients, channels, `ActionCompletedAt` hooks, and deduplication rules in `docs/NOTIFICATIONS.md`.

- 8277f34: Add BizApps Contracts Record Digest declarative source metadata (`contracts.org.active` for `common.organization.profile` and `contracts.person.signatory` for `common.person.professional`) and server source providers (`ContractsOrgActiveDigestProvider`, `ContractsPersonSignatoryDigestProvider`) with RLS/FLS enforcement, cumulative examined-record budgets, centralized deadline enforcement, and startup-order-independent registry wiring via `LoadMjBizappsContractsServer()`.

### Patch Changes

- Updated dependencies [203ce79]
- Updated dependencies [7f30a04]
  - @mj-biz-apps/contracts-entities@7.1.0
  - @mj-biz-apps/contracts-core-entities-server@7.1.0
  - @mj-biz-apps/contracts-actions@7.1.0

## 7.0.0

### Major Changes

- 38cd9d4: Release `v7.0.0` for the MemberJunction `6.3` release line (`>=6.3.0-edge.4 <6.4.0`) and BizApps `7.0.0` (`common`, `tasks`, `orders`), including consolidated MJ 6.3 edge migrations and metadata sync.

### Minor Changes

- ab0f578: Add nullable `Contract.DocumentArtifactID` (`UNIQUEIDENTIFIER NULL`, `FK -> [__mj].[Artifact]([ID])`) additive 4-part T-SQL migration, deterministic `split-bake v1` PostgreSQL counterpart, regenerated entity/GraphQL/form classes, lowercase PostgreSQL schema-casing fixes in server/action PlatformSQL, optional `@memberjunction/ng-artifacts` `ContractDocumentPreviewComponent` / `MJCContractDocumentPreviewPanel` Angular preview panel, `<mj-page-layout>` + `UserInfoEngine.Instance` OpenApp v3 section hygiene, multi-domain MJ Docs seed script, and dual-DBMS integration & unit test suites.

### Patch Changes

- a2e4d92: Expose persisted computed `CreatingRecordUUID` read-only GraphQL field on `mjBizAppsContractsContract_` matching the `EntityField` metadata added in PR #243.
- Updated dependencies [912a42d]
- Updated dependencies [ab0f578]
- Updated dependencies [0ffcdb9]
- Updated dependencies [c94a5f0]
- Updated dependencies [d391b78]
- Updated dependencies [1341cd6]
- Updated dependencies [6440740]
- Updated dependencies [b52ac04]
- Updated dependencies [38cd9d4]
- Updated dependencies [e13d135]
- Updated dependencies [6a57258]
- Updated dependencies [6e4b14f]
- Updated dependencies [d62e335]
  - @mj-biz-apps/contracts-core-entities-server@7.0.0
  - @mj-biz-apps/contracts-entities@7.0.0
  - @mj-biz-apps/contracts-actions@7.0.0

## 1.1.0

### Patch Changes

- Updated dependencies [46a9b9b]
  - @mj-biz-apps/contracts-entities@1.1.0
  - @mj-biz-apps/contracts-actions@1.1.0
  - @mj-biz-apps/contracts-core-entities-server@1.1.0

## 1.0.0

### Major Changes

- 71dd812: Contracts leaves 0.x with its first release-line release: the `lts/6.2` line publishes 1.0.0. Dependents must accept 1.x (for example `>=0.13.0 <2.0.0`); a `^0.13.0` range does not match 1.0.0.

### Patch Changes

- Updated dependencies [71dd812]
- Updated dependencies [47f4e84]
  - @mj-biz-apps/contracts-actions@1.0.0
  - @mj-biz-apps/contracts-core-entities-server@1.0.0
  - @mj-biz-apps/contracts-entities@1.0.0

## 0.13.0

### Minor Changes

- ea8e85a: Copy a contract's renewal terms to the Orders subscriptions it governs (issue #77). New `ContractOrder` table links a contract to the orders it governs, and `Contract.CarryDiscountOnRenewal` records whether a first-term discount continues at renewal. Saving a contract whose annual increase or carry-discount flag changed, or linking an order to a contract, writes `RenewalIncreasePercent` (only when the contract states an increase) and `CarryDiscountOnRenewal` to every subscription the linked orders created. A daily `Contracts.SweepRenewalTerms` scheduled job re-applies every linked contract's terms, so subscriptions created after the link receive them. The renewal terms panel gains a "Discount continues at renewal" field. A contract with linked orders can't be deleted until the links are removed. The app now requires bizapps-orders 5.28.0 or later, installed before Contracts.

### Patch Changes

- Updated dependencies [47c1140]
- Updated dependencies [ea8e85a]
  - @mj-biz-apps/contracts-entities@0.13.0
  - @mj-biz-apps/contracts-core-entities-server@0.13.0
  - @mj-biz-apps/contracts-actions@0.13.0

## 0.12.3

### Patch Changes

- Updated dependencies [7adb764]
  - @mj-biz-apps/contracts-core-entities-server@0.12.3
  - @mj-biz-apps/contracts-actions@0.12.3
  - @mj-biz-apps/contracts-entities@0.12.3

## 0.12.2

### Patch Changes

- @mj-biz-apps/contracts-actions@0.12.2
- @mj-biz-apps/contracts-core-entities-server@0.12.2
- @mj-biz-apps/contracts-entities@0.12.2

## 0.12.1

### Patch Changes

- @mj-biz-apps/contracts-actions@0.12.1
- @mj-biz-apps/contracts-core-entities-server@0.12.1
- @mj-biz-apps/contracts-entities@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [aacad4e]
- Updated dependencies [2e69097]
  - @mj-biz-apps/contracts-entities@0.12.0
  - @mj-biz-apps/contracts-actions@0.12.0
  - @mj-biz-apps/contracts-core-entities-server@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [21860cd]
  - @mj-biz-apps/contracts-entities@0.11.0
  - @mj-biz-apps/contracts-core-entities-server@0.11.0
  - @mj-biz-apps/contracts-actions@0.11.0

## 0.10.0

### Minor Changes

- e27c5d3: Consolidate repo hygiene, contract-type template & renewal-default UX, DB-backed CI checks, PostgreSQL query variant, and dashboard/grid agent wiring (#113, #114, #124, #132, #133, #135, #137, #144, #149, #150, #154, #155, #157, #167).

### Patch Changes

- Updated dependencies [e27c5d3]
  - @mj-biz-apps/contracts-entities@0.10.0
  - @mj-biz-apps/contracts-core-entities-server@0.10.0
  - @mj-biz-apps/contracts-actions@0.10.0

## 0.9.1

### Patch Changes

- Updated dependencies [73c7564]
  - @mj-biz-apps/contracts-core-entities-server@0.9.1
  - @mj-biz-apps/contracts-actions@0.9.1
  - @mj-biz-apps/contracts-entities@0.9.1

## 0.9.0

### Patch Changes

- Updated dependencies [6b08085]
- Updated dependencies [687d93b]
- Updated dependencies [9519c4a]
  - @mj-biz-apps/contracts-entities@0.9.0
  - @mj-biz-apps/contracts-core-entities-server@0.9.0
  - @mj-biz-apps/contracts-actions@0.9.0

## 0.8.0

### Minor Changes

- 9b55b2c: Contract types get a required, unique `Code` (for example `ORDER_FORM`) that other apps use to find
  a type instead of its display name, so renaming a type no longer breaks callers. The migration sets
  codes for the four shipped types by ID and derives the rest from each type's name.
- 2b3665c: Requires MemberJunction 6.1.6 or a later 6.x release: every `@memberjunction/*` range, the `@memberjunction/core` and `@memberjunction/global` overrides, and `mj-app.json`'s `mjVersionRange` (`>=6.1.6 <7.0.0`) move from 6.1.5 to 6.1.6.
- 847e292: The provision guard trigger refuses an edit or delete of a clause on a published template with its own message (50102, 50101) instead of SQL Server error 3915, "Cannot use the ROLLBACK statement within an INSERT-EXEC statement". Migration only; no schema or metadata change.

### Patch Changes

- Updated dependencies [e7ea038]
- Updated dependencies [f924d46]
- Updated dependencies [9b55b2c]
- Updated dependencies [258633f]
- Updated dependencies [7112e5f]
- Updated dependencies [2183a14]
- Updated dependencies [2b3665c]
- Updated dependencies [85be635]
- Updated dependencies [161cffc]
- Updated dependencies [63373c5]
- Updated dependencies [3412dd9]
- Updated dependencies [48cc26e]
- Updated dependencies [847e292]
  - @mj-biz-apps/contracts-core-entities-server@0.8.0
  - @mj-biz-apps/contracts-entities@0.8.0
  - @mj-biz-apps/contracts-actions@0.8.0

## 0.7.3

### Patch Changes

- c699079: MemberJunction and other BizApps packages are peer dependencies with caret ranges (`^6.1.5` for
  MemberJunction; `common-entities` and `common-ng` move from `dependencies` to `^5.x` peers), so a
  6.2 host keeps one copy of each instead of installing a second tree. MemberJunction
  devDependencies and the root `pnpm.overrides` use the same `^6.1.5` floor. Adds `check-dependency-model` to CI.
- Updated dependencies [c699079]
  - @mj-biz-apps/contracts-actions@0.7.3
  - @mj-biz-apps/contracts-core-entities-server@0.7.3
  - @mj-biz-apps/contracts-entities@0.7.3

## 0.7.2

### Patch Changes

- 9906d08: Builds against MemberJunction 6.1.5, the 6.1 LTS line AIDP Next runs, and regenerates from a database built from migrations. Contract Type gets back its four renewal defaults (`DefaultAutoRenew`, `DefaultRenewalNoticeDays`, `DefaultCancellationWindowDays`, `DefaultAnnualIncreasePercent`) in the entity class, GraphQL types and form, and `PrimaryContactPerson` widens to 201 characters to match the view.
- Updated dependencies [9906d08]
  - @mj-biz-apps/contracts-actions@0.7.2
  - @mj-biz-apps/contracts-core-entities-server@0.7.2
  - @mj-biz-apps/contracts-entities@0.7.2

## 0.7.1

### Patch Changes

- Updated dependencies [b561a29]
  - @mj-biz-apps/contracts-core-entities-server@0.7.1
  - @mj-biz-apps/contracts-actions@0.7.1
  - @mj-biz-apps/contracts-entities@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [b74653c]
  - @mj-biz-apps/contracts-entities@0.7.0
  - @mj-biz-apps/contracts-core-entities-server@0.7.0
  - @mj-biz-apps/contracts-actions@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [19038df]
  - @mj-biz-apps/contracts-entities@0.6.0
  - @mj-biz-apps/contracts-core-entities-server@0.6.0
  - @mj-biz-apps/contracts-actions@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [19f851d]
- Updated dependencies [e0d98c4]
  - @mj-biz-apps/contracts-entities@0.5.0
  - @mj-biz-apps/contracts-core-entities-server@0.5.0
  - @mj-biz-apps/contracts-actions@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies [3f0d3b1]
  - @mj-biz-apps/contracts-entities@0.4.2
  - @mj-biz-apps/contracts-actions@0.4.2
  - @mj-biz-apps/contracts-core-entities-server@0.4.2

## 0.4.1

### Patch Changes

- Updated dependencies [45dccaa]
  - @mj-biz-apps/contracts-entities@0.4.1
  - @mj-biz-apps/contracts-actions@0.4.1
  - @mj-biz-apps/contracts-core-entities-server@0.4.1

## 0.4.0

### Patch Changes

- Updated dependencies [0c6981a]
- Updated dependencies [b314a39]
  - @mj-biz-apps/contracts-entities@0.4.0
  - @mj-biz-apps/contracts-core-entities-server@0.4.0
  - @mj-biz-apps/contracts-actions@0.4.0

## 0.3.0

### Patch Changes

- 84fc58c: License declarations now agree on BUSL-1.1 everywhere.

  Every machine-readable declaration was already correct. The README footer was not: it linked
  the text "ISC" to `LICENSE`, a file whose first line reads "Business Source License 1.1", so
  the one place a human is told the license contradicted the file it pointed at. The link text
  now names the license the file actually grants.

- Updated dependencies [84fc58c]
- Updated dependencies [f6452c4]
  - @mj-biz-apps/contracts-actions@0.3.0
  - @mj-biz-apps/contracts-core-entities-server@0.3.0
  - @mj-biz-apps/contracts-entities@0.3.0

## 0.2.0

### Minor Changes

- 4e8c1ce: Raise the platform floor to MJ 6.1.0-edge.4 and the bizapps-common dependency
  floor to 5.36.0 — the versions actually exercised together. All
  @memberjunction/\* dependencies pin ^6.1.0-edge.4 (caret, never exact).

### Patch Changes

- Updated dependencies [4e8c1ce]
  - @mj-biz-apps/contracts-entities@0.2.0
  - @mj-biz-apps/contracts-core-entities-server@0.2.0
  - @mj-biz-apps/contracts-actions@0.2.0

## 0.1.1

### Patch Changes

- @mj-biz-apps/contracts-actions@0.1.1
- @mj-biz-apps/contracts-core-entities-server@0.1.1
- @mj-biz-apps/contracts-entities@0.1.1

## 0.1.0

### Patch Changes

- 00e11b3: MJ 6 and pnpm, matching the family baseline.

  Contracts was the last app in the estate still on **npm** and **MJ 5.44** — common, tasks,
  accounting and orders had all moved. That gap is not cosmetic: an npm-locked member cannot join a
  pnpm cross-repo workspace on equal terms, and 5.44 peer pins against a 6.1 host are a resolution
  accident waiting to happen rather than a declared contract.

  **The manifest now says what it needs.** `mjVersionRange` is `>=6.1.0-edge.2 <7.0.0` — a
  **same-tuple prerelease bound**, because standard semver excludes a prerelease from any comparator
  that does not share its `major.minor.patch`, so `>=6.0.0 <7.0.0` would reject `6.1.0-edge.2` under
  every tool except MJ's own gate (which coerces to the base tuple first). Every sub-package's
  `@memberjunction/*` peer moved `^5.44.0` → `^6.1.0-edge.2`, and `ng-ui-components` `^5.50.0` → the
  same.

  **pnpm, configured like its siblings.** `packageManager` is `pnpm@10.33.0`; `pnpm-workspace.yaml`
  carries `linkWorkspacePackages: true` (without it, internally-pinned exact versions resolve from the
  registry instead of linking locally) and the 16-name build-scripts allowlist; the npm `overrides`
  block became `pnpm.overrides` with the family's Angular 21.1.3 set plus `@memberjunction/core` and
  `global`. `package-lock.json` is gone and `pnpm-lock.yaml` replaces it.

  **One deliberate divergence from common/accounting**, and the same one orders carries: `.npmrc` sets
  `auto-install-peers=false`. With it on, every unsatisfied peer becomes an install instruction — and
  `contracts-ng` declares the **unpublished** `@mj-biz-apps/accounting-ng` as a mandatory peer, so the
  install would 404 and no lockfile could exist. It flips to the family default when accounting
  publishes. That peer's range also tightened from `*` to `>=0.1.0`, matching how the converted apps
  declare each other.

  `.npmrc` is no longer git-ignored. It was, via a scaffold-template rule that grouped it with the
  `.mjrc.*` files — which would have left CI installing on pnpm defaults while local ran on these
  settings. Both sibling repos track theirs.

  CI moved with it: `pnpm/action-setup` before `setup-node` (the `cache: 'pnpm'` option needs pnpm on
  PATH first), `pnpm install --frozen-lockfile` in place of `npm ci`, lockfile paths and cache keys
  repointed, `pnpm exec changeset publish`, and the case-sensitivity validator replaced with the pnpm
  version already proven in accounting.

  **The tab strip no longer asks for a disabled state, because MJ has none.** `ToTabConfigs` used to
  set `disabled` and `disabledReason` on every `not-yet` tab. MJ's `TabConfig` is
  `key | label | icon | badge | badgeVariant`, and `mj-tab-nav` renders every tab as a plain clickable
  button — so **those two fields were already being discarded**. A blocked tab has always rendered
  enabled and unexplained at runtime; type erasure was the only reason nobody saw it, and MJ 6 turned
  it into three `TS2339` that finally said so.

  Nothing regressed by removing them. The gating still lives in `ContractTabDef.State` / `.Reason`,
  `ResolveActiveTab` still refuses to land on an unreachable tab, and `SelectTab` still rejects a click
  on one — that rejection is now correctly documented as the ONLY guard rather than "the second of
  two". What is missing is the visual affordance: a user can click a blocked tab and nothing happens,
  with no explanation. Restoring it is two lines once MJ's disabled state lands (`2acd4dc7cb`,
  unmerged) — `plans/BACKLOG.md` B-2. Contracts is moving to custom forms and the MJ record system, so
  the treatment gets revisited there rather than rebuilt against this component.

  The two tests that asserted on `TabConfig.disabled` now assert the same invariants against
  `ContractTabDef`, the layer that still carries them — left pointed at `TabConfig` they would have
  filtered on a property nothing sets and passed while testing nothing. A new test pins the emitted
  key set to what MJ actually supports, so the next silently-ignored field fails instead of shipping.

  All six packages build clean on MJ 6; the Angular suite is 56/56. The other five packages' `test`
  scripts are still `echo "No tests configured yet"` stubs — that green is vacuous and is not coverage.

- 3b2edc7: Contracts is rebuilt from a clean sheet: a record of agreements, not a billing engine.

  **What changed, and why it is a rebuild rather than a refactor.** v1 modelled contracts as the
  thing that decides what to charge — ten tables carrying terms, lines, billing schedules,
  commitments, billing events and amendments, plus a billing engine, seven remote operations and a
  client-side draft object to compose it all. That was the wrong job. Orders bills; sales sells;
  contracts is the **source of truth for what we agreed and where the paper is**. Nothing in the v1
  schema survived except the words on a few columns, so the baseline was rewritten in place (this
  repo's pre-production practice) rather than migrated forward.

  **The schema is seven tables.** `Contract` is the agreement — its counterparty organisation, which
  of our companies is party to it, the dates, the renewal terms _as the paper states them_, and
  lineage to the contract it changes or supersedes. `ContractType` and `ContractTemplateType` are
  lookups. `ContractTemplate` is one dated version of a standard-terms document (a Master Agreement)
  and `ContractTemplateProvision` is one numbered clause of it, text included.
  `ContractTemplateModification` is the point of the app: _this contract deviates from that
  provision, and here is the negotiated language_. `ContractSequence` mints contract numbers.

  Both texts are stored and read as a pair — the standard clause on the template, the negotiated one
  on the modification — so a reader sees what was agreed against what was offered without opening two
  records.

  **There is no `Status` column.** Four of its five values were projections of the dates and the two
  self-FKs, and a stored copy of a derivable fact can only agree or lie. Lifecycle is a derived
  `State` on an app-owned layered base view, alongside `IsAwaitingDocument` (the contract _type_
  expects paper and none is linked) and `IsChangeOrder`. `State` has six values: the sixth,
  `Executed`, is signed-but-not-yet-effective, which the first cut of the derivation dropped into
  `Draft` — hiding every contract signed weeks before its term starts, the ordinary case in renewal
  season, behind the word for "unfinished".

  **Composition is MJ's, not ours.** `Contract.Modifications` and `ContractTemplate.Provisions` are
  declared as related-record collections in metadata, so CodeGen emits typed accessors on the
  generated entity classes and one `contract.Save()` writes the header and its modifications in one
  transaction, validated whole, in the browser and on the server alike. That is what let this release
  delete `Contracts.SaveContract`, `ContractDraft` (688 lines), `ChildCollection` and the hydration
  layer whose only job was carrying child rows over the wire. **The app now ships zero remote
  operations.**

  **Documents are assembly, not construction.** MJ already has seven storage drivers including
  SharePoint, an in-app PDF viewer, and a PandaDoc eSignature driver. The one missing piece is a
  record-scoped "documents on this record" panel — nothing in MJ queries `FileEntityRecordLink` at
  runtime — so that panel is the only file-handling code here, and it is written entity-agnostic to
  be offered upstream. Executed PDFs arrive in SharePoint by a route MJ knows nothing about, so the
  flow registers an existing object rather than uploading one, with the signing provider's URL as the
  always-works fallback.

  **Also in this release:** contract types are now Order Form / Statement of Work / Payment Link /
  Change Order, describing what the document is rather than a commercial shape; the Explorer nav is
  three sections (Contracts, Templates, Configuration); and `pnpm-lock.yaml` is refreshed so
  `--frozen-lockfile` resolves `vitest`, which had been declared without being locked and was failing
  CI for every branch off `next`.

- Updated dependencies [80ac891]
- Updated dependencies [2aa3ace]
- Updated dependencies [b373233]
- Updated dependencies [00e11b3]
- Updated dependencies [6315add]
- Updated dependencies [dc55dd0]
- Updated dependencies [668fa6d]
- Updated dependencies [4d190f5]
- Updated dependencies [bab2cc5]
- Updated dependencies [3b2edc7]
- Updated dependencies [94e73d3]
- Updated dependencies [1aa3c88]
  - @mj-biz-apps/contracts-entities@0.1.0
  - @mj-biz-apps/contracts-core-entities-server@0.1.0
  - @mj-biz-apps/contracts-actions@0.1.0
