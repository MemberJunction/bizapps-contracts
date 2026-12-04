---
"@mj-biz-apps/contracts-ng": minor
---

Migrate the read-only Contract, Contract Type, Organization, and Person overview/summary/header form panels (`MJCContractHeroPanel`, `MJCContractOverviewPanel`, `MJCContractLineagePanel`, `MJCContractTypeDefaultsPanel`, `MJCOrganizationAgreementsPanel`, and `MJCPersonAgreementsPanel`) to `@memberjunction/ui-primitives-core/angular` primitives inside bare, frameless, padding-none `<mj-surface>` wrappers while preserving `BaseFormPanel` and `BaseFormComponent` registrations, label/field order, and interactive panel exclusions.
