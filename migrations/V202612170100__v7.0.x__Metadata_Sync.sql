-- =============================================================================================
-- BizApps Contracts v7.0.x -- Metadata_Sync (MJ 6.3 / v7.0.0 release)
-- =============================================================================================
-- Ships all substantive metadata/ changes since v1.1.0 not already written by V202612170000:
--   1. Application 'Contracts' (DefaultForNewUser=0, DefaultSequence=530) +
--      Components 'ContractsRenewalPipeline' and 'ContractsPendingSignatures'.
--   2. Disable schema application '__mj_BizAppsContracts'.
--   3. FileCategory 'Termination Agreement' (91FF9BEE-9059-4C60-9350-F892085EDF42).
--   4. EntityField Configuration on 'MJ_BizApps_Contracts: Contracts.ParentContractID'
--      (MaintainClosure / Containment hierarchy config).
--   5. Chief of Staff AI Skill 'Contracts & Renewals', AIAgentSkill link to Chief of Staff,
--      and AISkillAction links (Get Records, Get Record).
--
-- Note: EntityAccessPolicy (4 rows), RowLevelSecurityFilter (3 rows with PG PlatformVariants),
-- and UI-role EntityPermission.ReadRLSFilterID bindings are already shipped in
-- V202612170000__v7.0.x__MJ_6_3_Consolidated_Edge.sql.
--
-- All statements are idempotent and safe to re-run.
-- =============================================================================================

-- 1. Update Application 'Contracts' defaults
UPDATE [${mjSchema}].[Application]
SET [DefaultForNewUser] = 0,
    [DefaultSequence] = 530
WHERE [ID] = '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F';
GO

-- Upsert Component 'ContractsRenewalPipeline'
IF EXISTS (SELECT 1 FROM [${mjSchema}].[Component] WHERE [ID] = '846250C4-BDD5-4F1A-91E6-813F2565BE17')
BEGIN
    UPDATE [${mjSchema}].[Component]
    SET [ApplicationID] = '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F',
        [Name] = N'ContractsRenewalPipeline',
        [Namespace] = N'Contracts/Widgets',
        [Version] = N'1.0.0',
        [Title] = N'Renewal Pipeline',
        [Description] = N'Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.',
        [Type] = N'Widget',
        [Status] = N'Published',
        [ApprovalStatus] = N'Approved',
        [ExecutionMode] = N'Compiled',
        [DriverClass] = N'ContractsRenewalPipelineWidget',
        [Icon] = N'fa-solid fa-file-contract',
        [Category] = N'Contracts',
        [SupportedSurfaces] = N'home,dashboard,desktop-widget',
        [Specification] = N'{"name":"ContractsRenewalPipeline","namespace":"Contracts/Widgets","version":"1.0.0","title":"Renewal Pipeline","description":"Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.","type":"widget","driverClass":"ContractsRenewalPipelineWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
    WHERE [ID] = '846250C4-BDD5-4F1A-91E6-813F2565BE17';
END
ELSE
BEGIN
    INSERT INTO [${mjSchema}].[Component] (
        [ID], [ApplicationID], [Name], [Namespace], [Version], [Title], [Description],
        [Type], [Status], [ApprovalStatus], [ExecutionMode], [DriverClass], [Icon],
        [Category], [SupportedSurfaces], [Specification]
    ) VALUES (
        '846250C4-BDD5-4F1A-91E6-813F2565BE17', '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F', N'ContractsRenewalPipeline', N'Contracts/Widgets', N'1.0.0', N'Renewal Pipeline', N'Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.',
        N'Widget', N'Published', N'Approved', N'Compiled', N'ContractsRenewalPipelineWidget', N'fa-solid fa-file-contract',
        N'Contracts', N'home,dashboard,desktop-widget', N'{"name":"ContractsRenewalPipeline","namespace":"Contracts/Widgets","version":"1.0.0","title":"Renewal Pipeline","description":"Upcoming contract renewals staged by notice-deadline urgency and term-end horizon.","type":"widget","driverClass":"ContractsRenewalPipelineWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
    );
END
GO

-- Upsert Component 'ContractsPendingSignatures'
IF EXISTS (SELECT 1 FROM [${mjSchema}].[Component] WHERE [ID] = '0719B78E-D0D1-4AF9-9B92-2B3B821DDDAE')
BEGIN
    UPDATE [${mjSchema}].[Component]
    SET [ApplicationID] = '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F',
        [Name] = N'ContractsPendingSignatures',
        [Namespace] = N'Contracts/Widgets',
        [Version] = N'1.0.0',
        [Title] = N'Pending Signatures',
        [Description] = N'Contracts awaiting counterparty or internal signature, highlighting overdue signers.',
        [Type] = N'Widget',
        [Status] = N'Published',
        [ApprovalStatus] = N'Approved',
        [ExecutionMode] = N'Compiled',
        [DriverClass] = N'ContractsPendingSignaturesWidget',
        [Icon] = N'fa-solid fa-file-signature',
        [Category] = N'Contracts',
        [SupportedSurfaces] = N'home,dashboard,mobile,tray',
        [Specification] = N'{"name":"ContractsPendingSignatures","namespace":"Contracts/Widgets","version":"1.0.0","title":"Pending Signatures","description":"Contracts awaiting counterparty or internal signature, highlighting overdue signers.","type":"widget","driverClass":"ContractsPendingSignaturesWidget","defaultColSpan":4,"supportedSurfaces":["home","dashboard","mobile","tray"]}'
    WHERE [ID] = '0719B78E-D0D1-4AF9-9B92-2B3B821DDDAE';
END
ELSE
BEGIN
    INSERT INTO [${mjSchema}].[Component] (
        [ID], [ApplicationID], [Name], [Namespace], [Version], [Title], [Description],
        [Type], [Status], [ApprovalStatus], [ExecutionMode], [DriverClass], [Icon],
        [Category], [SupportedSurfaces], [Specification]
    ) VALUES (
        '0719B78E-D0D1-4AF9-9B92-2B3B821DDDAE', '7C1D2E3F-4A5B-4C6D-8E9F-0A1B2C3D4E5F', N'ContractsPendingSignatures', N'Contracts/Widgets', N'1.0.0', N'Pending Signatures', N'Contracts awaiting counterparty or internal signature, highlighting overdue signers.',
        N'Widget', N'Published', N'Approved', N'Compiled', N'ContractsPendingSignaturesWidget', N'fa-solid fa-file-signature',
        N'Contracts', N'home,dashboard,mobile,tray', N'{"name":"ContractsPendingSignatures","namespace":"Contracts/Widgets","version":"1.0.0","title":"Pending Signatures","description":"Contracts awaiting counterparty or internal signature, highlighting overdue signers.","type":"widget","driverClass":"ContractsPendingSignaturesWidget","defaultColSpan":4,"supportedSurfaces":["home","dashboard","mobile","tray"]}'
    );
END
GO

-- 2. Disable schema application '__mj_BizAppsContracts'
UPDATE [${mjSchema}].[Application]
SET [Status] = N'Disabled',
    [DefaultForNewUser] = 0
WHERE [Name] = N'__mj_BizAppsContracts';
GO

-- 3. Upsert FileCategory 'Termination Agreement'
IF EXISTS (SELECT 1 FROM [${mjSchema}].[FileCategory] WHERE [ID] = '91FF9BEE-9059-4C60-9350-F892085EDF42')
BEGIN
    UPDATE [${mjSchema}].[FileCategory]
    SET [Name] = N'Termination Agreement',
        [ParentID] = NULL,
        [Description] = N'The signed agreement that ends a contract before its term, as opposed to the executed agreement itself, an exhibit or a draft.'
    WHERE [ID] = '91FF9BEE-9059-4C60-9350-F892085EDF42';
END
ELSE
BEGIN
    INSERT INTO [${mjSchema}].[FileCategory] ([ID], [Name], [ParentID], [Description])
    VALUES ('91FF9BEE-9059-4C60-9350-F892085EDF42', N'Termination Agreement', NULL, N'The signed agreement that ends a contract before its term, as opposed to the executed agreement itself, an exhibit or a draft.');
END
GO

-- 4. Update EntityField Configuration for ParentContractID hierarchy closure
UPDATE ef
SET ef.[Configuration] = N'{"Hierarchy":{"IsHierarchy":true,"MaintainClosure":true,"ClosureInheritanceScope":"Containment","MaxClosureDepth":32}}'
FROM [${mjSchema}].[EntityField] ef
INNER JOIN [${mjSchema}].[Entity] e ON e.[ID] = ef.[EntityID]
WHERE e.[Name] = N'MJ_BizApps_Contracts: Contracts'
  AND ef.[Name] = N'ParentContractID';
GO

-- 5. Upsert Chief of Staff AI Skill 'Contracts & Renewals' and links
DECLARE @SystemUserID UNIQUEIDENTIFIER = (SELECT TOP 1 [ID] FROM [${mjSchema}].[User] WHERE [Name] = N'System');
IF @SystemUserID IS NOT NULL
BEGIN
    IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkill] WHERE [ID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2')
    BEGIN
        UPDATE [${mjSchema}].[AISkill]
        SET [Name] = N'Contracts & Renewals',
            [Description] = N'Track executed and active customer contracts, upcoming end dates, auto-renewal notice deadlines, cancellation windows, renewal-risk scores, template clause modifications, and linked orders through BizApps Contracts. Installed by the BizApps Contracts app.',
            [Instructions] = N'# Contracts & Renewals (BizApps Contracts)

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
            [Status] = N'Active',
            [ActivationMode] = N'Auto',
            [Category] = N'Legal & Finance',
            [IconClass] = N'fa-solid fa-file-contract'
        WHERE [ID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2';
    END
    ELSE
    BEGIN
        INSERT INTO [${mjSchema}].[AISkill] (
            [ID], [Name], [Description], [Instructions], [Status], [ActivationMode], [Category], [IconClass], [CreatedByUserID]
        ) VALUES (
            'F3F92A61-1BE2-412D-A102-7127682A39B2', N'Contracts & Renewals', N'Track executed and active customer contracts, upcoming end dates, auto-renewal notice deadlines, cancellation windows, renewal-risk scores, template clause modifications, and linked orders through BizApps Contracts. Installed by the BizApps Contracts app.', N'# Contracts & Renewals (BizApps Contracts)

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
            N'Active', N'Auto', N'Legal & Finance', N'fa-solid fa-file-contract', @SystemUserID
        );
    END

    DECLARE @CosAgentID UNIQUEIDENTIFIER = (SELECT TOP 1 [ID] FROM [${mjSchema}].[AIAgent] WHERE [Name] = N'Chief of Staff');
    IF @CosAgentID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AIAgentSkill] WHERE [ID] = 'A6CF88BD-5E17-4B27-93D1-F2184C03A026' OR ([AgentID] = @CosAgentID AND [SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2'))
            UPDATE [${mjSchema}].[AIAgentSkill]
            SET [Status] = N'Active'
            WHERE [ID] = 'A6CF88BD-5E17-4B27-93D1-F2184C03A026' OR ([AgentID] = @CosAgentID AND [SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2');
        ELSE
            INSERT INTO [${mjSchema}].[AIAgentSkill] ([ID], [AgentID], [SkillID], [Status])
            VALUES ('A6CF88BD-5E17-4B27-93D1-F2184C03A026', @CosAgentID, 'F3F92A61-1BE2-412D-A102-7127682A39B2', N'Active');
    END

    DECLARE @SkillActionID UNIQUEIDENTIFIER;

    SET @SkillActionID = (SELECT TOP 1 [ID] FROM [${mjSchema}].[Action] WHERE [Name] = N'Get Records');
    IF @SkillActionID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkillAction] WHERE [ID] = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0501' OR ([SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND [ActionID] = @SkillActionID))
            UPDATE [${mjSchema}].[AISkillAction]
            SET [Role] = N'Tool', [ExposeToModel] = 1
            WHERE [ID] = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0501' OR ([SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND [ActionID] = @SkillActionID);
        ELSE
            INSERT INTO [${mjSchema}].[AISkillAction] ([ID], [SkillID], [ActionID], [Role], [ExposeToModel])
            VALUES ('C0103E10-7D24-4B8F-91A2-4E6B8D3F0501', 'F3F92A61-1BE2-412D-A102-7127682A39B2', @SkillActionID, N'Tool', 1);
    END

    SET @SkillActionID = (SELECT TOP 1 [ID] FROM [${mjSchema}].[Action] WHERE [Name] = N'Get Record');
    IF @SkillActionID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkillAction] WHERE [ID] = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0502' OR ([SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND [ActionID] = @SkillActionID))
            UPDATE [${mjSchema}].[AISkillAction]
            SET [Role] = N'Tool', [ExposeToModel] = 1
            WHERE [ID] = 'C0103E10-7D24-4B8F-91A2-4E6B8D3F0502' OR ([SkillID] = 'F3F92A61-1BE2-412D-A102-7127682A39B2' AND [ActionID] = @SkillActionID);
        ELSE
            INSERT INTO [${mjSchema}].[AISkillAction] ([ID], [SkillID], [ActionID], [Role], [ExposeToModel])
            VALUES ('C0103E10-7D24-4B8F-91A2-4E6B8D3F0502', 'F3F92A61-1BE2-412D-A102-7127682A39B2', @SkillActionID, N'Tool', 1);
    END
END
GO
