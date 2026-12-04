# GENERAL RULE
Don't say "You're absolutely right" each time I correct you. Mix it up, that's so boring!

# BizApps Contracts Development Guide

This is an **open app** built on top of the [MemberJunction](https://github.com/MemberJunction/MJ) platform.

**MemberJunction's own `CLAUDE.md` is the authoritative guide — read it first.** The `@`-imports
below inline it into context; only the path matching this repo's topology resolves, the other is
inert. Prefer either over [GitHub](https://github.com/MemberJunction/MJ/blob/next/CLAUDE.md) — the
local copy is version-matched to the MJ this repo actually runs against.

@../mj/CLAUDE.md
@../../../CLAUDE.md

*(`../mj/` = MJ 6.x parent-workspace, where this repo is a flat sibling of `mj/`. `../../../` =
legacy nested 5.x, `<instance>/mj/packages/dev-apps/<app>/`.)*

MJ's guide is MJ-repo-centric — "the repo root" always means *MJ's* root. How **this** app plugs into
MJ's extension points is documented here. Notably, integration-check bundles load through a config
seam MJ's CLAUDE.md never mentions: [`packages/IntegrationTests/README.md`](packages/IntegrationTests/README.md).

## UI architecture — READ BEFORE TOUCHING ANGULAR

**[`docs/ui-architecture.md`](docs/ui-architecture.md) is binding for this repo.**

The short version: **there is no data-access service layer.** Components bind directly to
`BaseEntity` subclasses and call Remote Operation classes. Those are already strongly typed from the
schema and already network-transparent — the same object works in the browser and on the server — so
a service wrapping them replaces generated types with hand-written DTOs and loses the compiler.

Angular services remain legitimate for Angular-shaped, non-persistent state — wizard step, selection,
filter panels, router coordination. If a method on one loads, saves, validates or maps entity data,
it is in the wrong place.

The review test: *could a non-Angular host do this same work with the same objects?* If yes, the
logic belongs on the entity, its shared or server subclass, or a Remote Operation.

## Performance & caching — 5-Rule BizApps Standard

**[`docs/claude/04-performance.md`](docs/claude/04-performance.md) is binding for this repo.**

1. **`BaseEngine` taxonomy & config caching:** Bounded lookup/registry tables (`Contract Types`, `Contract Template Types`, `Contract Templates`) are cached once per session in `ContractsEngineBase` (`BaseSingleton` + `@RegisterForStartup()`, `AutoRefresh: true`) in `packages/Entities`. Always call `await ContractsEngineBase.Instance.Config(false, contextUser, provider)` before reading — never re-query taxonomy tables per component mount.
2. **Multi-provider, impersonation & RLS `CacheLocal` safety:** Override `ProviderToUse` to follow the active provider (`this._activeProvider ?? Metadata.Provider`), auto-evict caches and force-refresh on user/provider switch, expose `InvalidateCache()`, gate every entity load on `CanRead`, and set `CacheLocal: false` on any RLS-scoped entity or view with cross-entity virtual columns (`CacheLocal: true` ONLY on shared non-RLS lookup tables).
3. **`rv.RunViews([...])` batching:** Collapse `Promise.all([new RunView().RunView(...), ...])` and sequential independent `await rv.RunView(...)` waterfalls into a single `RunView.FromMetadataProvider(provider).RunViews([...])` call. Use `ResultType: 'simple'` + narrow `Fields` for read-only projections and `ResultType: 'count_only'` for counts.
4. **`ConversationEngine`-style bounded container caching (NO arbitrary filtered list caching):** Cache bounded per-container bundles (e.g., `ContractsEngineBase.GetTemplateProvisions(templateID)` with LRU cap + `BaseEntity` event invalidation + `InvalidateTemplateProvisionsCache()` + user/provider-switch eviction). Never cache unbounded transactional tables (`Contracts`, `Contract Orders`, `Contract Template Modifications`) or arbitrary `ExtraFilter` search queries in global singletons.
5. **RLS-safe two-step entity reads:** Never write raw SQL subqueries against RLS-filtered `vw*` base views inside `ExtraFilter`. Read the RLS-scoped entity via `RunView` first (checking `CanRead`), then pass `ID IN (...)` to the dependent read.

## MJ Docs (`MJ: Artifacts`) vs. `MJ: Comments` vs. Quick Notes

**[`docs/architecture/mj-docs-rubric.md`](docs/architecture/mj-docs-rubric.md) and [`.mj/specs/mj-docs-contract-draft-integration.md`](.mj/specs/mj-docs-contract-draft-integration.md) are binding for this repo.**

Choose the persistence surface by document structure and queryability — never collapse structured clause data into opaque document blobs, and never duplicate MJ's artifact versioning inside ad-hoc `NVARCHAR(MAX)` columns:

- **MJ Docs (`MJ: Artifacts`):** Use for versioned, rich long-form documents — **Assembled Contract Drafts**, **AI Contract Review Memos**, and **Executive Summaries** — linked from `Contract` via optional nullable `Contract.DocumentArtifactID` (`UNIQUEIDENTIFIER NULL`, `FK -> [__mj].[Artifact]([ID])`) and previewed optionally via `@memberjunction/ng-artifacts`. Keep executed signed PDFs in MJ's standard attachments (`__mj.File` + `__mj.FileEntityRecordLink` with file category `'Executed Agreement'`), which drives `vwContracts.IsAwaitingDocument`.
- **`MJ: Comments`:** Use for threaded human and agent discussion, review feedback, and negotiation commentary anchored to entities.
- **Quick Notes & Relational Columns:** Keep atomic `ContractTemplateProvision` and `ContractTemplateModification` clause rows and `Contract.Notes` strictly relational so clause-assembly rules, obligation reporting, renewal-risk features, and approval routing remain SQL-queryable.
- **`PUBLISH_NO_BREAK_POLICY.md` & `@memberjunction/*@6.3.0-edge.1` Guardrails:** All schema evolution within a published era is strictly additive (nullable FK column, zero column drops, renames, type narrowings, or required non-defaulted additions; see `MJ/packages/OpenApp/PUBLISH_NO_BREAK_POLICY.md`). Keep `@memberjunction/ng-artifacts` declared as a `^6.3.0-edge.1` peer dependency (plus `devDependencies` entry, never `dependencies`) so hosts retain a single copy of `@memberjunction/core`. Preserve Dual Form Registration Parity (`@RegisterClass(BaseFormComponent, 'MJ_BizApps_Contracts: Contracts')` remains active; contribute preview UX via `@RegisterClassEx(BaseFormPanel, ...)` with `ChangeDetectionStrategy.OnPush`, `--mj-*` CSS design tokens, `UserInfoEngine.Instance`, and zero `window.print()`).
- **Deterministic PostgreSQL Parity:** Every T-SQL schema migration under `migrations/` must have a deterministic PostgreSQL counterpart in `migrations-pg/` generated strictly via workspace MJCLI `mj migrate convert --split --bake-codegen` (never freehand `.pg.sql` authoring or legacy regex `mj sql-convert`; use bounded `.pg.sql.needs-hand` + `mj migrate rebake --capture-only` only when hand-written routines require it) and stamped on line 1 with `-- @mj-pg-provenance: split-bake v1`.

## Database changes — INCREMENTAL MIGRATIONS ONLY

**[`docs/database-migrations.md`](docs/database-migrations.md) is binding for this repo.**

Schema changes are **new `V` migrations**. Do **not** edit the baseline, and do not rebuild the
database as part of ordinary development.

Editing the baseline was correct while the schema changed constantly and nothing depended on it.
That phase is over: an edit to the baseline is invisible to any database that already ran it — the
column never appears and nothing reports a problem — and flyway checksums the script, so every
existing database refuses to migrate until someone repairs it by hand.

**The one sanctioned exception has already been used, and it is closed.** On 2026-08-23,
immediately before the first publish, the 23-file train was flattened back into the baseline —
collapsing DDL that had been added and then reverted, and fixing three columns a fresh install
left invisible to MJ. That was legitimate only because nothing had shipped. Standing up a clean
database is a from-zero `pnpm run mj:migrate` against an empty database carrying MJ core +
`bizapps-common` 5.43.0 or later (`V202609211200` reads its `fnBusinessToday()`); there is no
`rebuild-db.sh` in this repo.

**The first V migrations stay separate from the baseline for a reason, not style**: the layered-view flags live on
`__mj.Entity` rows the baseline's own capture creates, a wrapper view cannot be created before the
view it selects `FROM`, and seed data follows both. **An install runs migrations and NOTHING ELSE**
— never CodeGen, never `mj sync push` — so both of their outputs ship as migrations. Omitting
either produces a database that looks installed and isn't. **A filename must sort after everything
the target branch has already shipped** (`changes.yml` enforces it). **Fifty blank lines and the
CodeGen banner** separate hand-written SQL from the CodeGen output appended below it. **Verify from
zero, not by inspection** — the flatten's one real error was invisible on a read and caught
immediately by a from-zero diff.

**Migrations run in order, exactly once.** No idempotency guards: no `IF NOT EXISTS`, no
`IF COL_LENGTH(...) IS NULL`, no guarded `sp_addextendedproperty`. New columns on a table go in one
`ALTER TABLE … ADD`, with their constraints declared inline in that statement. A bad migration in
your dev database is fixed by rebuilding that database, not by making the script re-runnable.
Guards add noise and make the PostgreSQL conversion (`mj migrate convert`) harder.
These rules and the others MJ and every BizApps repo share (CHECK values written for people, a
`primaryKey` on every metadata record) are in MJ's [Schema and Code Authoring Guide](https://github.com/MemberJunction/MJ/blob/next/guides/SCHEMA_AND_CODE_AUTHORING_GUIDE.md),
each with its reason.

**MJ metadata rows are never hand-written into a migration.** Anything you would INSERT or UPDATE into an `__mj.*`
configuration table (`EntitySetting`, `EntityField` settings, `FileCategory`, …) is declarative
JSON in `metadata/`, applied by `mj sync push`. Dev order: `mj migrate` → `mj sync push` →
`mj codegen`. A PR contributes only the JSON (and a `minor` changeset); the `V…__Metadata_Sync.sql`
that delivers it to hosts is generated at release time.

The reasoning behind each of those, the install-order dependency, and the verification procedure are
in [`docs/database-migrations.md`](docs/database-migrations.md) (start with
[§ Writing a migration](docs/database-migrations.md#writing-a-migration) and
[§ The authoring loop](docs/database-migrations.md#the-authoring-loop)).

**But a push does not ship.** `mj sync push` seeds *your* database; MJ treats `mj-app.json`'s
`metadata.directory` as a dev-time pointer and `mj app install` applies migrations and nothing else.
`metadata/` reaches a host exactly one way — inside `V…__Metadata_Sync.sql`, regenerated at release
— which is what `docs/database-migrations.md` means by calling `metadata/` the **install seed**.
Read [§ What `metadata/` may contain](docs/database-migrations.md#what-metadata-may-contain--vocabulary-never-one-organisations-content)
before adding anything there.

The consequence: a `metadata/` edit that a host needs is not "done" when it merges — it is done
only when a release carries it. A feature PR may still merge metadata before its Metadata_Sync is
written; `rr: metadata shipped` (`ci/check-metadata-shipped.sh`, in `release-readiness.yml`) then
fails the release PR while any substantive `metadata/` change since the last tag has no
Metadata_Sync migration behind it.

The model, and the Open App steps that differ from core (`--schema`, the `${mjSchema}` substitution): [Release Metadata Migrations Guide](https://github.com/MemberJunction/MJ/blob/next/guides/RELEASE_METADATA_MIGRATIONS_GUIDE.md).

The review test: *if a colleague pulls this branch onto a database that already has last week's
schema and runs `pnpm run mj:migrate`, do they get exactly the schema this branch describes?*

## Release lines

`next` is built on MJ Edge and never publishes. Production releases come from release lines (`lts/<MJ major.minor>`), listed in `release-lines.json`. Land every change on `next` first, then add a `backport lts/X.Y` label; a PR that adds a migration needs a label for every open line, or its files listed as edge-only in `release-lines.json`. Never open a PR straight into a line or into `main`. Full rules, publishing and the line cut: [guides/RELEASE_LINES.md](guides/RELEASE_LINES.md).

## Publishing — what must be true before a release

**`.github/scripts/validate-package-files.sh` enforces this in CI** (wired into both `build.yml`
and `publish.yml`). The rules are here so the reason survives, not just the check.

**Every publishable package declares `files` and `publishConfig`:**

```json
"files": ["/dist"],
"publishConfig": { "access": "public" }
```

npm ships **everything not excluded** when a package declares neither a `files` field nor an
`.npmignore`. This repo declared neither, so `pnpm publish -r --dry-run` packed 71 `src/`,
`*.test.*` and `tsconfig` entries — the full TypeScript source, shipped to consumers next to
`dist`. Nothing fails: the publish succeeds and no consumer complains about source it will never
compile, so the only way to catch it is to look, which is why it is a gate. It is also the family
convention — `bizapps-accounting`, `bizapps-common` and `bizapps-tasks` all carry both fields on
every publishable package; this repo was the outlier. `publishConfig.access` matters
separately: a scoped package defaults to **restricted**, so its absence turns the first publish
into a 402 that reads like a billing problem.

`private: true` packages are exempt and need neither field — `pnpm publish -r` and
`changeset publish` both skip them (`@changesets/cli` filters on `!pkg.packageJson.private`), so
`packages/IntegrationTests` leaves the publish set with no configuration at all. That is the
integration tier working as designed: a published framework plus private content, the same split
MJ uses between `@memberjunction/testing-integration` and `@memberjunction/integration-test-suite`,
with the bundles reaching the CLI through `mj.config.cjs` → `testing.checkModules`.

**One copy of `@memberjunction/core`**: `pnpm.overrides` holds `core` and `global` at the caret
floor every package declares, for the reason under
[MemberJunction versions](#memberjunction-versions--the-lts-line-aidp-next-runs); the review test
below counts the copies.

**One version for every package**: the changesets `fixed` group in `.changeset/config.json` keeps
every `@mj-biz-apps/contracts-*` package at one version, and `version:ci` (`ci/sync-mj-app-version.mjs`)
writes that version, and an `mjVersionRange` derived from the `@memberjunction/core` range, into
`mj-app.json` in the Version Packages PR. Release and branch flow:
[`guides/RELEASE_LINES.md`](guides/RELEASE_LINES.md) (which branch publishes what),
[`docs/template-docs/publishing.md`](docs/template-docs/publishing.md),
[`docs/template-docs/branching.md`](docs/template-docs/branching.md).

**The review test:** run the publish path the way CI and a consumer will — from a **standalone
clone**, no mjdev instance, every dependency resolved from the registry. Inside an instance the
parent workspace links MJ from source and hides the exact packaging state you are checking:

```sh
pnpm install --frozen-lockfile
pnpm run build                                  # all tasks green
ls node_modules/.pnpm/@memberjunction+core@*    # expect exactly ONE
pnpm publish -r --dry-run --no-git-checks       # publishable packages only, no src/
```

## MemberJunction versions — `next` follows MJ `next`; release lines pin what hosts run

AIDP Next runs MemberJunction's 6.2 LTS line (6.2.1), pinned exactly in `aidp-next/package.json`. This repo releases from the matching release line, `lts/6.2`, and builds, tests and runs CodeGen against that same version, so what passes here is what runs there (bc-aidp-next-golive#298). On a release line every MJ range, override and `mj-app.json`'s `mjVersionRange` is capped at the line's MJ minor (`>=6.2.1 <6.3.0`); the cut sets them and `lines: mj pin` keeps them there. The caret ranges below describe the release lines. On `next` every MJ floor is MJ 6.3 (`^6.3.0-edge.1`, the newest 6.3 build), the same as every other BizApps Open App: a prerelease floor is fine there, because hosts install from a release line, never from `next`. The floor below, `^6.2.N`, is currently `^6.2.1`. `next` itself is not held to a published MJ: its CI builds and tests against MJ `next` and the sibling apps' `next`, from source, in the same workspace `mj dev workspace` makes (`.github/actions/ci-install`), so work that needs an unreleased MJ change merges without waiting for an MJ build. Release PRs and the release lines install the committed lockfile, i.e. the published MJ their ranges claim.

- **Declared ranges.** In a published package, `@memberjunction/*` (and any other app's `@mj-biz-apps/*`) is a **peer** with a caret range, `^6.2.N`, and never appears in `dependencies`: the host installs one copy, and a `~6.2.N` or exact peer makes every 6.3 host install a second 6.2 tree, which splits the ClassFactory. Each peer also has a `devDependencies` entry in the same package: the same caret floor for MJ, `^6.2.N`, where 6.2.N is the version AIDP Next runs, and an exact version for another app's package. The lockfile resolves MJ to that LTS release, so builds, tests and CodeGen run against what AIDP Next runs. On a release line, never an edge or prerelease range (`6.2.0-edge.x` sorts *before* 6.2.0 and has none of the LTS fixes). `.github/scripts/check-dependency-model.mjs` enforces this in CI. Packages MJ versions separately (`@memberjunction/connector-*`, `@memberjunction/skyway-*`) keep their own ranges.
- **`pnpm.overrides`.** `@memberjunction/core` and `@memberjunction/global` carry the same caret floor as every other MJ range, `^6.2.N` (currently `"^6.2.1"`), so every request in the graph resolves to one copy. Two copies of `core` split the ClassFactory: registrations land in one factory while the resolver reads the other, and nothing errors. Overrides are workspace-local and never published. Do not exact-pin sibling `@mj-biz-apps/*` packages here; how the apps declare each other is bc-aidp-next-golive#265.
- **One copy of each.** After any install, `pnpm why @memberjunction/core` must show a single version. A sibling app package that exact-pins an old MJ build brings a second copy in (for example `@mj-biz-apps/common-ng@5.37.0` pinned edge.3 packages); fix it by raising that package's floor, not with more overrides.
- **Bumping to a new 6.2.N**, when AIDP Next moves: raise every `^6.2.N` floor, in peers, devDependencies and both overrides; `pnpm install`; confirm one copy; `mjVersionRange` in `mj-app.json` follows in the Version Packages PR (`ci/sync-mj-app-version.mjs`); rebuild the database from migrations on MJ core `v6.2.N` and regenerate (below); run the full test suite; add a `patch` changeset; commit the lockfile. If CI then fails on the lockfile although a clean local install works, GitHub is testing the merge with `next`: merge `next` in, run `pnpm install --no-frozen-lockfile`, and commit the lockfile.
- **Never patch MemberJunction.** No `pnpm patch`, `patchedDependencies`, patch-package or `sed` against `@memberjunction/*` `dist/`. That is AIDP Next's hard rule (`.github/workflows/MJ_PATCH_REGISTER.md` in aidp-next). Fix MJ on its `next` branch and bring the fix to the line with the `backport lts/6.2` label, or with a hand-port PR against `lts/6.2` when the fix can't be isolated; then wait for the patch release.

### CodeGen output must be reproducible from this repo

Generated files are committed, and AIDP Next ships them as they are: it excludes every `__mj_BizApps*` schema from its own CodeGen and installs the published packages. So the committed output has to be what this repo's toolchain produces from its migrations.

- Run CodeGen only with this repo's pinned MJ version, against a database built from migrations (MJ core `v6.2.N`, then the apps this one depends on, then this repo), after `mj sync push` of `metadata/`.
- Set an AI key in your gitignored `.env`: `AI_VENDOR_API_KEY__GeminiLLM` (every CodeGen prompt ranks Gemini first), or `AI_VENDOR_API_KEY__OpenRouterLLM`. Without one, CodeGen silently drops AI-written output: check-constraint `Validate*()` methods, display names, descriptions and form layouts.
- Never hand-edit generated files, and never paste in generated output from another toolchain or another database. That is how OrderLine lost `OrderHeader`'s `@Field` (bc-aidp-next-golive#295).
- Review what AI wrote. Validators, names and descriptions are not deterministic between runs.
- If CodeGen has to create metadata in the database that the generated code depends on (fields, value lists, relationships, validator code), ship it in a migration in the same PR. Otherwise every host installed from migrations drifts from the code.

## Filing issues (pilot of the BizApps issue system)
- **Never work around a bug in this repo or in MJ silently.** File it with the `/report-issue` skill
  (`.claude/skills/report-issue/`), which picks the repo where the fix lives, captures the
  environment, searches for duplicates, and writes the same headings as the web form
  (`.github/ISSUE_TEMPLATE/bug.yml`). If the bug already exists, it posts an occurrence comment on
  the original instead of a new issue.
- Filing from the web: **New issue → Bug report**. Every bug lands as `needs-triage`; a second
  person reproduces it before it is `confirmed`. Confidence is a field, not a gate — say what you
  actually did.
- Not filed during the pilot: nits (cosmetic, no user impact) go in a local `BUGS.md`, not GitHub.
  An agent files only with a minimal repro or after seeing the same failure twice, at most five
  per session, and never closes, relabels, transfers or assigns anything.
- MJ-core bugs go to `MemberJunction/MJ` (always pass `--repo`); mjdev-tool bugs to
  `MemberJunction/MJDev`. Say which repo you chose and why under "Duplicate search".

## Reusable Skills

- **Refresh README Screenshots** (`.claude/skills/refresh-readme-screenshots/SKILL.md`, mirrored in `.agents/skills/refresh-readme-screenshots/SKILL.md`): Idempotently re-seeds the public More Cheese (ICF) showcase world (`pnpm run seed:showcase`), runs live GraphQL/AI verification (`pnpm run test:integration:live`), and captures all 7 HiDPI marketing screenshots (`pnpm run screenshots:refresh`) documented in `docs/README_SCREENSHOTS_PLAYBOOK.md`.

