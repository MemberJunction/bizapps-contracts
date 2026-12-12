-- @mj-pg-provenance: split-bake v1 source=V202612170100__v7.0.x__Metadata_Sync.sql source-sha256=6ec06fb0e0e11a011616bb834990b83e8085d3dd0d7ff9537d7c5f44e32f2820 mode=baked
-- =============================================================================================
-- BizApps Contracts v7.0.x -- Metadata_Sync (MJ 6.3 / v7.0.0 release, PostgreSQL)
-- =============================================================================================
-- Ships all substantive metadata/ changes since v1.1.0 not already written by V202612170000:
--   1. Application 'Contracts' (DefaultForNewUser=FALSE, DefaultSequence=530) +
--      Components 'ContractsRenewalPipeline' and 'ContractsPendingSignatures'.
--   2. Disable schema application '__mj_BizAppsContracts' (case-insensitive).
--   3. FileCategory 'Termination Agreement' (91FF9BEE-9059-4C60-9350-F892085EDF42).
--   4. EntityField Configuration on 'MJ_BizApps_Contracts: Contracts.ParentContractID'
--      (MaintainClosure / Containment hierarchy config).
--   5. Chief of Staff AI Skill 'Contracts & Renewals', AIAgentSkill link to Chief of Staff,
--      and AISkillAction links (Get Records, Get Record).
--
-- Note: EntityAccessPolicy (4 rows), RowLevelSecurityFilter (3 rows with PG PlatformVariants),
-- and UI-role EntityPermission.ReadRLSFilterID bindings are already shipped in
-- V202612170000__v7.0.x__MJ_6_3_Consolidated_Edge.pg.sql.
--
-- All statements are idempotent and safe to re-run.
-- =============================================================================================

-- 1. Update Application 'Contracts' defaults
UPDATE "${mjSchema}"."Application"
SET "DefaultForNewUser" = FALSE,
    "DefaultSequence" = 530
WHERE "ID" = '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F';

-- Upsert Component 'ContractsRenewalPipeline'
INSERT INTO "${mjSchema}"."Component" (
    "ID", "ApplicationID", "Name", "Namespace", "Version", "Title", "Description",
    "Type", "Status", "ApprovalStatus", "ExecutionMode", "DriverClass", "Icon",
    "Category", "SupportedSurfaces", "Specification"
) VALUES (
    '846250C4-BDD5-4F1A-91E6-813F2565BE17', '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F', 'ContractsRenewalPipeline', 'Contracts/Widgets', '1.0.0', 'Renewal Pipeline', 'Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.',
    'Widget', 'Published', 'Approved', 'Compiled', 'ContractsRenewalPipelineWidget', 'fa-solid fa-file-contract',
    'Contracts', 'home,dashboard,desktop-widget', '{"name":"ContractsRenewalPipeline","namespace":"Contracts/Widgets","version":"1.0.0","title":"Renewal Pipeline","description":"Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.","type":"widget","driverClass":"ContractsRenewalPipelineWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
) ON CONFLICT ("ID") DO UPDATE SET
    "ApplicationID" = EXCLUDED."ApplicationID",
    "Name" = EXCLUDED."Name",
    "Namespace" = EXCLUDED."Namespace",
    "Version" = EXCLUDED."Version",
    "Title" = EXCLUDED."Title",
    "Description" = EXCLUDED."Description",
    "Type" = EXCLUDED."Type",
    "Status" = EXCLUDED."Status",
    "ApprovalStatus" = EXCLUDED."ApprovalStatus",
    "ExecutionMode" = EXCLUDED."ExecutionMode",
    "DriverClass" = EXCLUDED."DriverClass",
    "Icon" = EXCLUDED."Icon",
    "Category" = EXCLUDED."Category",
    "SupportedSurfaces" = EXCLUDED."SupportedSurfaces",
    "Specification" = EXCLUDED."Specification";

-- Upsert Component 'ContractsPendingSignatures'
INSERT INTO "${mjSchema}"."Component" (
    "ID", "ApplicationID", "Name", "Namespace", "Version", "Title", "Description",
    "Type", "Status", "ApprovalStatus", "ExecutionMode", "DriverClass", "Icon",
    "Category", "SupportedSurfaces", "Specification"
) VALUES (
    '0719B78E-D0D1-4AF9-9B92-2B3B821DDDAE', '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F', 'ContractsPendingSignatures', 'Contracts/Widgets', '1.0.0', 'Pending Signatures', 'Contracts awaiting counterparty or internal signature, highlighting overdue signers.',
    'Widget', 'Published', 'Approved', 'Compiled', 'ContractsPendingSignaturesWidget', 'fa-solid fa-file-signature',
    'Contracts', 'home,dashboard,mobile,tray', '{"name":"ContractsPendingSignatures","namespace":"Contracts/Widgets","version":"1.0.0","title":"Pending Signatures","description":"Contracts awaiting counterparty or internal signature, highlighting overdue signers.","type":"widget","driverClass":"ContractsPendingSignaturesWidget","defaultColSpan":4,"supportedSurfaces":["home","dashboard","mobile","tray"]}'
) ON CONFLICT ("ID") DO UPDATE SET
    "ApplicationID" = EXCLUDED."ApplicationID",
    "Name" = EXCLUDED."Name",
    "Namespace" = EXCLUDED."Namespace",
    "Version" = EXCLUDED."Version",
    "Title" = EXCLUDED."Title",
    "Description" = EXCLUDED."Description",
    "Type" = EXCLUDED."Type",
    "Status" = EXCLUDED."Status",
    "ApprovalStatus" = EXCLUDED."ApprovalStatus",
    "ExecutionMode" = EXCLUDED."ExecutionMode",
    "DriverClass" = EXCLUDED."DriverClass",
    "Icon" = EXCLUDED."Icon",
    "Category" = EXCLUDED."Category",
    "SupportedSurfaces" = EXCLUDED."SupportedSurfaces",
    "Specification" = EXCLUDED."Specification";

-- 2. Disable schema application '__mj_BizAppsContracts' (case-insensitive)
UPDATE "${mjSchema}"."Application"
SET "Status" = 'Disabled',
    "DefaultForNewUser" = FALSE
WHERE lower("Name") = '__mj_bizappscontracts';

-- 3. Upsert FileCategory 'Termination Agreement'
INSERT INTO "${mjSchema}"."FileCategory" ("ID", "Name", "ParentID", "Description")
VALUES ('91FF9BEE-9059-4C60-9350-F892085EDF42', 'Termination Agreement', NULL, 'The signed agreement that ends a contract before its term, as opposed to the executed agreement itself, an exhibit or a draft.')
ON CONFLICT ("ID") DO UPDATE SET
    "Name" = EXCLUDED."Name",
    "ParentID" = EXCLUDED."ParentID",
    "Description" = EXCLUDED."Description";

-- 4. Update EntityField Configuration for ParentContractID hierarchy closure
UPDATE "${mjSchema}"."EntityField" ef
SET "Configuration" = '{"Hierarchy":{"IsHierarchy":true,"MaintainClosure":true,"ClosureInheritanceScope":"Containment","MaxClosureDepth":32}}'
FROM "${mjSchema}"."Entity" e
WHERE e."ID" = ef."EntityID"
  AND e."Name" = 'MJ_BizApps_Contracts: Contracts'
  AND ef."Name" = 'ParentContractID';

-- 5. Upsert Chief of Staff AI Skill 'Contracts & Renewals' and links
DO $mj$
DECLARE
    v_system_user_id UUID;
    v_cos_agent_id UUID;
    v_action_id UUID;
BEGIN
    SELECT "ID" INTO v_system_user_id FROM "${mjSchema}"."User" WHERE "Name" = 'System' LIMIT 1;
    IF v_system_user_id IS NOT NULL THEN
        INSERT INTO "${mjSchema}"."AISkill" (
            "ID", "Name", "Description", "Instructions", "Status", "ActivationMode", "Category", "IconClass", "CreatedByUserID"
        ) VALUES (
            'F3F92A61-1BE2-412D-A102-7127682A39B2', 'Contracts & Renewals', 'Track executed and active customer contracts, upcoming end dates, auto-renewal notice deadlines, cancellation windows, renewal-risk scores, template clause modifications, and linked orders through BizApps Contracts. Installed by the BizApps Contracts app.', '# Contracts & Renewals (BizApps Contracts)

BizApps Contracts is installed in this environment. Use this skill whenever the user asks about customer agreements, contract status, upcoming expirations or auto-renewal notice deadlines, cancellation windows, non-renewal risk, non-standard clause modifications, parent/child contract hierarchies, or contracts linked to orders and deals.

## 1. Data Access & RLS Boundaries

- **Read through `RunView` under the calling user''s `UserInfo` — never raw SQL.** Row-level security (RLS) and entity permissions automatically scope every `RunView` call to the companies (`CompanyID`) and customer organizations (`CustomerOrganizationID`) the caller is authorized to see.
- **Fast read path for Chief of Staff briefings:** Invoke the **`Get Records`** tool (bound to this skill) directly with `EntityName`, `ExtraFilter`, and `OrderBy` against `MJ_BizApps_Contracts: Contracts`, `MJ_BizApps_Contracts: Contract Types`, `MJ_BizApps_Contracts: Contract Templates`, `MJ_BizApps_Contracts: Contract Template Provisions`, `MJ_BizApps_Contracts: Contract Template Modifications`, and `MJ_BizApps_Contracts: Contract Orders` to answer renewal-risk, cancellation-window, and clause-modification questions immediately without pausing for confirmation.
- **Never leak cross-company or cross-customer contract data.** If a requested contract or customer organization returns zero rows under the caller''s context, explain that no matching contract is visible to their account rather than speculating about records outside their scope.
- **Treat executed agreements as governed legal records.** Do not invent clause text or silently alter contract terms; surface exact stored dates, flags, and recorded modifications and confirm any follow-up action with the user.

## 2. Core Entities & Key Fields

All Contracts entities use the `MJ_BizApps_Contracts:` prefix:

- **`MJ_BizApps_Contracts: Contracts`** — Core customer agreement record (layered base view `vwContracts` exposes both stored and derived lifecycle columns).
  - Identity & links: `ContractNumber`, `ContractTypeID`, `CompanyID`, `CustomerOrganizationID`, `PrimaryContactPersonID`, `ContractTemplateID`, `CreatingEntityID`, `CreatingRecordID`, `ParentContractID`, `SupersededByContractID`, `DocumentArtifactID`, `SigningProviderURL`.
  - Dates & renewal terms: `EffectiveDate`, `ExecutedDate`, `EndDate`, `TerminatedDate`, `AutoRenew`, `RenewalNoticeDays`, `CancellationWindowDays`, `AnnualIncreasePercent`, `CarryDiscountOnRenewal`, `HasModifications`.
  - Risk & outcome: `PredictedNonRenewalRisk`, `PredictedRenewalRiskBand` (`Low` | `Medium` | `High` | `Critical`), `PredictedRenewalScoredAt`, `NonRenewalOutcome` (`0` | `1` | `null`).
  - Derived lifecycle columns (read directly via `RunView`): `State`, `IsAwaitingDocument`, `DaysToEnd`, `RenewalNoticeDeadline`, `IsInCancellationWindow`, `DaysUntilNoticeDeadline`, `TermLengthDays`, `HasModificationsFlag`, `AutoRenewFlag`.
  - Display fields: `ContractType`, `Company`, `CustomerOrganization`, `PrimaryContactPerson`, `ContractTemplate`, `ParentContract`, `SupersededByContract`.
- **`MJ_BizApps_Contracts: Contract Types`** — Agreement taxonomy and renewal defaults (`Code`, `Name`, `RequiresExecutedDocument`, `MustBeRoot`, `MustBeChild`, `TemplateRequired`, `DefaultAutoRenew`, `DefaultRenewalNoticeDays`, `DefaultCancellationWindowDays`, `DefaultAnnualIncreasePercent`, `Status`: `Active` | `Inactive`).
- **`MJ_BizApps_Contracts: Contract Templates`** & **`MJ_BizApps_Contracts: Contract Template Types`** — Standard agreement templates (`Name`, `ContractTemplateTypeID`, `VersionLabel`, `IntroducedDate`, `Status`: `Draft` | `Published`, `IsUsable`).
- **`MJ_BizApps_Contracts: Contract Template Provisions`** — Standard clauses on a template (`ContractTemplateID`, `ProvisionNumber`, `Title`, `ProvisionText`, `ProvisionSortKey` — always order provisions by `ProvisionSortKey`).
- **`MJ_BizApps_Contracts: Contract Template Modifications`** — Recorded deviations / special terms on a specific contract (`ContractID`, `ContractTemplateProvisionID`, `ModificationText`, `Notes`).
- **`MJ_BizApps_Contracts: Contract Orders`** — Join linking contracts to BizApps Orders (`ContractID`, `OrderID`).

## 3. Domain Rules & Best Practices

1. **Use the derived lifecycle columns on `MJ_BizApps_Contracts: Contracts`.** Prefer `State`, `DaysToEnd`, `RenewalNoticeDeadline`, `DaysUntilNoticeDeadline`, `IsInCancellationWindow`, and `IsAwaitingDocument` rather than recomputing notice deadlines by hand.
2. **Distinguish root vs. child agreements.** Master agreements (`ParentContractID IS NULL`) govern child addenda/SOWs (`ParentContractID` set), and renewed/replaced agreements point forward via `SupersededByContractID`.
3. **Highlight special terms clearly.** When `HasModifications = true` (or `HasModificationsFlag = 1`), load `MJ_BizApps_Contracts: Contract Template Modifications` (joined conceptually to `Contract Template Provisions`) so the user sees the exact modified clause numbers and modification text.
4. **Surface renewal economics accurately.** Report `AutoRenew`, `AnnualIncreasePercent`, and `CarryDiscountOnRenewal` alongside `RenewalNoticeDeadline` and `PredictedRenewalRiskBand`.

## 4. Common Chief of Staff Workflows

- **Renewal & Cancellation Window Radar:** Query `MJ_BizApps_Contracts: Contracts` via `RunView` for active contracts with upcoming `RenewalNoticeDeadline` (`DaysUntilNoticeDeadline <= 60`), `IsInCancellationWindow = true`, or `PredictedRenewalRiskBand IN (''High'', ''Critical'')`, sorted by `DaysUntilNoticeDeadline ASC` / `DaysToEnd ASC`.
- **Awaiting Execution Follow-Up:** Query `MJ_BizApps_Contracts: Contracts` where `IsAwaitingDocument = true` so the user can chase missing executed documents (`DocumentArtifactID` / `ExecutedDate`).
- **Customer Agreement Brief:** For a specific `CustomerOrganizationID`, pull all visible `Contracts` (root and child agreements), their `Contract Template Modifications`, and linked `Contract Orders` to brief an executive before a renewal or QBR.
- **Special-Terms Audit:** Filter `Contracts` where `HasModifications = true` and inspect `Contract Template Modifications` to summarize non-standard legal commitments across the user''s authorized companies.',
            'Active', 'Auto', 'Legal & Finance', 'fa-solid fa-file-contract', v_system_user_id
        ) ON CONFLICT ("ID") DO UPDATE SET
            "Name" = EXCLUDED."Name",
            "Description" = EXCLUDED."Description",
            "Instructions" = EXCLUDED."Instructions",
            "Status" = EXCLUDED."Status",
            "ActivationMode" = EXCLUDED."ActivationMode",
            "Category" = EXCLUDED."Category",
            "IconClass" = EXCLUDED."IconClass";

        SELECT "ID" INTO v_cos_agent_id FROM "${mjSchema}"."AIAgent" WHERE "Name" = 'Chief of Staff' LIMIT 1;
        IF v_cos_agent_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AIAgentSkill" WHERE "ID" = 'A6CF88BD-5E17-4B27-93D1-F2184C03A026' OR ("AgentID" = v_cos_agent_id AND "SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2')) THEN
                UPDATE "${mjSchema}"."AIAgentSkill"
                SET "Status" = 'Active'
                WHERE "ID" = 'A6CF88BD-5E17-4B27-93D1-F2184C03A026' OR ("AgentID" = v_cos_agent_id AND "SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2');
            ELSE
                INSERT INTO "${mjSchema}"."AIAgentSkill" ("ID", "AgentID", "SkillID", "Status")
                VALUES ('A6CF88BD-5E17-4B27-93D1-F2184C03A026', v_cos_agent_id, 'F3F92A61-1BE2-412D-A102-7127682A39B2', 'Active');
            END IF;
        END IF;

        SELECT "ID" INTO v_action_id FROM "${mjSchema}"."Action" WHERE "Name" = 'Get Records' LIMIT 1;
        IF v_action_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AISkillAction" WHERE "ID" = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0501' OR ("SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND "ActionID" = v_action_id)) THEN
                UPDATE "${mjSchema}"."AISkillAction"
                SET "Role" = 'Tool', "ExposeToModel" = TRUE
                WHERE "ID" = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0501' OR ("SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND "ActionID" = v_action_id);
            ELSE
                INSERT INTO "${mjSchema}"."AISkillAction" ("ID", "SkillID", "ActionID", "Role", "ExposeToModel")
                VALUES ('C0103E10-7D24-4B8F-91A2-4E6B8D3F0501', 'F3F92A61-1BE2-412D-A102-7127682A39B2', v_action_id, 'Tool', TRUE);
            END IF;
        END IF;

        SELECT "ID" INTO v_action_id FROM "${mjSchema}"."Action" WHERE "Name" = 'Get Record' LIMIT 1;
        IF v_action_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AISkillAction" WHERE "ID" = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0502' OR ("SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND "ActionID" = v_action_id)) THEN
                UPDATE "${mjSchema}"."AISkillAction"
                SET "Role" = 'Tool', "ExposeToModel" = TRUE
                WHERE "ID" = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0502' OR ("SkillID" = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND "ActionID" = v_action_id);
            ELSE
                INSERT INTO "${mjSchema}"."AISkillAction" ("ID", "SkillID", "ActionID", "Role", "ExposeToModel")
                VALUES ('C0103E10-7D24-4B8F-91A2-4E6B8D3F0502', 'F3F92A61-1BE2-412D-A102-7127682A39B2', v_action_id, 'Tool', TRUE);
            END IF;
        END IF;
    END IF;
END $mj$;
