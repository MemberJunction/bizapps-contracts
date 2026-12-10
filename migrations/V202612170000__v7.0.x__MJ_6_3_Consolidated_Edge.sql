-- =============================================================================
-- Migration: V202612170000__v7.0.x__MJ_6_3_Consolidated_Edge.sql
-- Consolidated MJ 6.3 (v7.0.x) edge-only migrations for bizapps-contracts
-- =============================================================================
-- Distilled from unreleased `next` edge-only migrations:
--   1. V202611261520__v1.2.x__Contract_DocumentArtifactID.sql
--   2. V202612081400__v6.3.x__RecordAccess_Slice7_Contracts.sql
--
-- Stamped +1 week past the latest `lts/6.2` migration so shared `lts/6.2`
-- migrations retain an open timestamp band before the MJ 6.3 edge band.
-- =============================================================================

-- =============================================================================
-- V202611261520 — Contract.DocumentArtifactID (optional MJ Docs / MJ: Artifacts link)
-- =============================================================================
-- Links a Contract to an optional versioned MJ Doc ([__mj].[Artifact]) holding
-- long-form documents such as an Assembled Contract Draft, AI Contract Review
-- Memo, or Executive Summary.
--
-- Strictly additive (PUBLISH_NO_BREAK_POLICY.md):
--   * Nullable UNIQUEIDENTIFIER column — all existing rows remain NULL and all
--     existing callers continue working unchanged.
--   * Hard FK to [${mjSchema}].[Artifact]([ID]) with no cascade delete.
--   * Distinct from executed signed PDFs (MJ: Files + 'Executed Agreement'
--     category) and from strictly relational clause tables
--     (ContractTemplateProvision, ContractTemplateModification) and Contract.Notes.
--
-- Plain DDL: no existence guards. Migrations run once, in order.
-- CodeGen emits the FK index, EntityField metadata, updated vwContractsGenerated
-- (+ vwContracts refresh), spCreateContract, and spUpdateContract below the
-- 50-blank-line separator.
-- =============================================================================

ALTER TABLE [${flyway:defaultSchema}].[Contract] ADD
    [DocumentArtifactID] UNIQUEIDENTIFIER NULL
        CONSTRAINT [FK_Contract_DocumentArtifact]
            FOREIGN KEY ([DocumentArtifactID]) REFERENCES [${mjSchema}].[Artifact] ([ID]);
GO

EXEC sp_addextendedproperty @name=N'MS_Description',
    @value=N'Optional link to an MJ Doc ([__mj].[Artifact]) holding a versioned long-form document such as an Assembled Contract Draft, AI Contract Review Memo, or Executive Summary. Distinct from signed final PDFs attached via MJ: Files (Executed Agreement category) and from relational ContractTemplateProvision / ContractTemplateModification clause rows.',
    @level0type=N'SCHEMA', @level0name=N'${flyway:defaultSchema}',
    @level1type=N'TABLE',  @level1name=N'Contract',
    @level2type=N'COLUMN', @level2name=N'DocumentArtifactID';
GO


















































-- =============================================================================
-- CodeGen capture — everything below this line is GENERATED. Replace it wholesale
-- on regeneration; see docs/database-migrations.md § the 50-blank-line rule.
-- =============================================================================
/* SQL text to insert 1 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'db297c5d-0d36-409b-828a-f92d276cf8b9' OR (EntityID = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND Name = 'DocumentArtifactID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'db297c5d-0d36-409b-828a-f92d276cf8b9',
            '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', -- Entity: MJ_BizApps_Contracts: Contracts
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'),
            'DocumentArtifactID',
            'Document Artifact ID',
            'Optional link to an MJ Doc ([${mjSchema}].[Artifact]) holding a versioned long-form document such as an Assembled Contract Draft, AI Contract Review Memo, or Executive Summary. Distinct from signed final PDFs attached via MJ: Files (Executed Agreement category) and from relational ContractTemplateProvision / ContractTemplateModification clause rows.',
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            'F48D2341-8667-40BB-BCA8-87D7F80E16CD',
            'ID',
            0,
            0,
            1,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

/* Create Entity Relationship: MJ: Artifacts -> MJ_BizApps_Contracts: Contracts (One To Many via DocumentArtifactID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = 'cea42cdc-66ff-4ca6-b502-0bf78615ff5e' OR ([EntityID] = 'F48D2341-8667-40BB-BCA8-87D7F80E16CD' AND [RelatedEntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [RelatedEntityJoinField] = 'DocumentArtifactID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('cea42cdc-66ff-4ca6-b502-0bf78615ff5e', 'F48D2341-8667-40BB-BCA8-87D7F80E16CD', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', 'DocumentArtifactID', 'One To Many', 1, 1, 8, GETUTCDATE(), GETUTCDATE())
   END;

/* SQL text to update entity field related entity name field map for entity field ID DB297C5D-0D36-409B-828A-F92D276CF8B9 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='DB297C5D-0D36-409B-828A-F92D276CF8B9', @RelatedEntityNameFieldMap='DocumentArtifact';

-- Index for foreign key DocumentArtifactID in table Contract
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Contract_DocumentArtifactID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Contract]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Contract]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'DocumentArtifactID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Contract_DocumentArtifactID ON [${flyway:defaultSchema}].[Contract] ([DocumentArtifactID]);
GO

/* Base View SQL for MJ_BizApps_Contracts: Contracts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Contracts: Contracts
-- Item: vwContractsGenerated
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Contracts: Contracts
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  Contract
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwContractsGenerated]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwContractsGenerated];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwContractsGenerated]
AS
SELECT
    c.*,
    mjBizAppsContractsContractType_ContractTypeID.[Name] AS [ContractType],
    MJCompany_CompanyID.[Name] AS [Company],
    mjBizAppsCommonOrganization_CustomerOrganizationID.[Name] AS [CustomerOrganization],
    mjBizAppsCommonPerson_PrimaryContactPersonID.[DisplayName] AS [PrimaryContactPerson],
    mjBizAppsContractsContractTemplate_ContractTemplateID.[Name] AS [ContractTemplate],
    MJEntity_CreatingEntityID.[Name] AS [CreatingEntity],
    mjBizAppsContractsContract_ParentContractID.[ContractNumber] AS [ParentContract],
    mjBizAppsContractsContract_SupersededByContractID.[ContractNumber] AS [SupersededByContract],
    MJArtifact_DocumentArtifactID.[Name] AS [DocumentArtifact]
FROM
    [${flyway:defaultSchema}].[Contract] AS c
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[ContractType] AS mjBizAppsContractsContractType_ContractTypeID
  ON
    [c].[ContractTypeID] = mjBizAppsContractsContractType_ContractTypeID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Company] AS MJCompany_CompanyID
  ON
    [c].[CompanyID] = MJCompany_CompanyID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Organization] AS mjBizAppsCommonOrganization_CustomerOrganizationID
  ON
    [c].[CustomerOrganizationID] = mjBizAppsCommonOrganization_CustomerOrganizationID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Person] AS mjBizAppsCommonPerson_PrimaryContactPersonID
  ON
    [c].[PrimaryContactPersonID] = mjBizAppsCommonPerson_PrimaryContactPersonID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[ContractTemplate] AS mjBizAppsContractsContractTemplate_ContractTemplateID
  ON
    [c].[ContractTemplateID] = mjBizAppsContractsContractTemplate_ContractTemplateID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_CreatingEntityID
  ON
    [c].[CreatingEntityID] = MJEntity_CreatingEntityID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Contract] AS mjBizAppsContractsContract_ParentContractID
  ON
    [c].[ParentContractID] = mjBizAppsContractsContract_ParentContractID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Contract] AS mjBizAppsContractsContract_SupersededByContractID
  ON
    [c].[SupersededByContractID] = mjBizAppsContractsContract_SupersededByContractID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Artifact] AS MJArtifact_DocumentArtifactID
  ON
    [c].[DocumentArtifactID] = MJArtifact_DocumentArtifactID.[ID]
GO
IF OBJECT_ID('[${flyway:defaultSchema}].[vwContracts]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwContracts] TO [cdp_UI], [cdp_Developer], [cdp_Integration]';
END;

/* Refresh layered base view for MJ_BizApps_Contracts: Contracts after its inner view changed */
EXEC sp_refreshview '${flyway:defaultSchema}.vwContractsGenerated';
IF OBJECT_ID('[${flyway:defaultSchema}].[vwContracts]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'EXEC sp_refreshview ''${flyway:defaultSchema}.vwContracts'';';
END

GO

/* Base View Permissions SQL for MJ_BizApps_Contracts: Contracts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Contracts: Contracts
-- Item: Permissions for vwContracts
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

IF OBJECT_ID('[${flyway:defaultSchema}].[vwContracts]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwContracts] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwContracts] TO [cdp_UI], [cdp_Developer], [cdp_Integration]';
END;

/* spCreate SQL for MJ_BizApps_Contracts: Contracts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Contracts: Contracts
-- Item: spCreateContract
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR Contract
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateContract]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateContract];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateContract]
    @ID uniqueidentifier = NULL,
    @ContractNumber_Clear bit = 0,
    @ContractNumber nvarchar(50) = NULL,
    @ContractTypeID uniqueidentifier,
    @CompanyID uniqueidentifier,
    @CustomerOrganizationID uniqueidentifier,
    @PrimaryContactPersonID_Clear bit = 0,
    @PrimaryContactPersonID uniqueidentifier = NULL,
    @ContractTemplateID_Clear bit = 0,
    @ContractTemplateID uniqueidentifier = NULL,
    @CreatingEntityID_Clear bit = 0,
    @CreatingEntityID uniqueidentifier = NULL,
    @CreatingRecordID_Clear bit = 0,
    @CreatingRecordID nvarchar(450) = NULL,
    @ParentContractID_Clear bit = 0,
    @ParentContractID uniqueidentifier = NULL,
    @SupersededByContractID_Clear bit = 0,
    @SupersededByContractID uniqueidentifier = NULL,
    @SigningProviderURL_Clear bit = 0,
    @SigningProviderURL nvarchar(1000) = NULL,
    @EffectiveDate_Clear bit = 0,
    @EffectiveDate date = NULL,
    @ExecutedDate_Clear bit = 0,
    @ExecutedDate date = NULL,
    @EndDate_Clear bit = 0,
    @EndDate date = NULL,
    @TerminatedDate_Clear bit = 0,
    @TerminatedDate date = NULL,
    @AutoRenew bit = NULL,
    @RenewalNoticeDays_Clear bit = 0,
    @RenewalNoticeDays int = NULL,
    @CancellationWindowDays_Clear bit = 0,
    @CancellationWindowDays int = NULL,
    @AnnualIncreasePercent_Clear bit = 0,
    @AnnualIncreasePercent decimal(7, 4) = NULL,
    @HasModifications bit = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Notes_Clear bit = 0,
    @Notes nvarchar(MAX) = NULL,
    @PredictedNonRenewalRisk_Clear bit = 0,
    @PredictedNonRenewalRisk decimal(5, 4) = NULL,
    @PredictedRenewalRiskBand_Clear bit = 0,
    @PredictedRenewalRiskBand nvarchar(20) = NULL,
    @PredictedRenewalScoredAt_Clear bit = 0,
    @PredictedRenewalScoredAt datetimeoffset = NULL,
    @CarryDiscountOnRenewal bit = NULL,
    @DocumentArtifactID_Clear bit = 0,
    @DocumentArtifactID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[Contract]
            (
                [ID],
                [ContractNumber],
                [ContractTypeID],
                [CompanyID],
                [CustomerOrganizationID],
                [PrimaryContactPersonID],
                [ContractTemplateID],
                [CreatingEntityID],
                [CreatingRecordID],
                [ParentContractID],
                [SupersededByContractID],
                [SigningProviderURL],
                [EffectiveDate],
                [ExecutedDate],
                [EndDate],
                [TerminatedDate],
                [AutoRenew],
                [RenewalNoticeDays],
                [CancellationWindowDays],
                [AnnualIncreasePercent],
                [HasModifications],
                [Description],
                [Notes],
                [PredictedNonRenewalRisk],
                [PredictedRenewalRiskBand],
                [PredictedRenewalScoredAt],
                [CarryDiscountOnRenewal],
                [DocumentArtifactID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                CASE WHEN @ContractNumber_Clear = 1 THEN NULL ELSE ISNULL(@ContractNumber, NULL) END,
                @ContractTypeID,
                @CompanyID,
                @CustomerOrganizationID,
                CASE WHEN @PrimaryContactPersonID_Clear = 1 THEN NULL ELSE ISNULL(@PrimaryContactPersonID, NULL) END,
                CASE WHEN @ContractTemplateID_Clear = 1 THEN NULL ELSE ISNULL(@ContractTemplateID, NULL) END,
                CASE WHEN @CreatingEntityID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingEntityID, NULL) END,
                CASE WHEN @CreatingRecordID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingRecordID, NULL) END,
                CASE WHEN @ParentContractID_Clear = 1 THEN NULL ELSE ISNULL(@ParentContractID, NULL) END,
                CASE WHEN @SupersededByContractID_Clear = 1 THEN NULL ELSE ISNULL(@SupersededByContractID, NULL) END,
                CASE WHEN @SigningProviderURL_Clear = 1 THEN NULL ELSE ISNULL(@SigningProviderURL, NULL) END,
                CASE WHEN @EffectiveDate_Clear = 1 THEN NULL ELSE ISNULL(@EffectiveDate, NULL) END,
                CASE WHEN @ExecutedDate_Clear = 1 THEN NULL ELSE ISNULL(@ExecutedDate, NULL) END,
                CASE WHEN @EndDate_Clear = 1 THEN NULL ELSE ISNULL(@EndDate, NULL) END,
                CASE WHEN @TerminatedDate_Clear = 1 THEN NULL ELSE ISNULL(@TerminatedDate, NULL) END,
                ISNULL(@AutoRenew, 0),
                CASE WHEN @RenewalNoticeDays_Clear = 1 THEN NULL ELSE ISNULL(@RenewalNoticeDays, NULL) END,
                CASE WHEN @CancellationWindowDays_Clear = 1 THEN NULL ELSE ISNULL(@CancellationWindowDays, NULL) END,
                CASE WHEN @AnnualIncreasePercent_Clear = 1 THEN NULL ELSE ISNULL(@AnnualIncreasePercent, NULL) END,
                ISNULL(@HasModifications, 0),
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                CASE WHEN @Notes_Clear = 1 THEN NULL ELSE ISNULL(@Notes, NULL) END,
                CASE WHEN @PredictedNonRenewalRisk_Clear = 1 THEN NULL ELSE ISNULL(@PredictedNonRenewalRisk, NULL) END,
                CASE WHEN @PredictedRenewalRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalRiskBand, NULL) END,
                CASE WHEN @PredictedRenewalScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalScoredAt, NULL) END,
                ISNULL(@CarryDiscountOnRenewal, 0),
                CASE WHEN @DocumentArtifactID_Clear = 1 THEN NULL ELSE ISNULL(@DocumentArtifactID, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[Contract]
            (
                [ContractNumber],
                [ContractTypeID],
                [CompanyID],
                [CustomerOrganizationID],
                [PrimaryContactPersonID],
                [ContractTemplateID],
                [CreatingEntityID],
                [CreatingRecordID],
                [ParentContractID],
                [SupersededByContractID],
                [SigningProviderURL],
                [EffectiveDate],
                [ExecutedDate],
                [EndDate],
                [TerminatedDate],
                [AutoRenew],
                [RenewalNoticeDays],
                [CancellationWindowDays],
                [AnnualIncreasePercent],
                [HasModifications],
                [Description],
                [Notes],
                [PredictedNonRenewalRisk],
                [PredictedRenewalRiskBand],
                [PredictedRenewalScoredAt],
                [CarryDiscountOnRenewal],
                [DocumentArtifactID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                CASE WHEN @ContractNumber_Clear = 1 THEN NULL ELSE ISNULL(@ContractNumber, NULL) END,
                @ContractTypeID,
                @CompanyID,
                @CustomerOrganizationID,
                CASE WHEN @PrimaryContactPersonID_Clear = 1 THEN NULL ELSE ISNULL(@PrimaryContactPersonID, NULL) END,
                CASE WHEN @ContractTemplateID_Clear = 1 THEN NULL ELSE ISNULL(@ContractTemplateID, NULL) END,
                CASE WHEN @CreatingEntityID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingEntityID, NULL) END,
                CASE WHEN @CreatingRecordID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingRecordID, NULL) END,
                CASE WHEN @ParentContractID_Clear = 1 THEN NULL ELSE ISNULL(@ParentContractID, NULL) END,
                CASE WHEN @SupersededByContractID_Clear = 1 THEN NULL ELSE ISNULL(@SupersededByContractID, NULL) END,
                CASE WHEN @SigningProviderURL_Clear = 1 THEN NULL ELSE ISNULL(@SigningProviderURL, NULL) END,
                CASE WHEN @EffectiveDate_Clear = 1 THEN NULL ELSE ISNULL(@EffectiveDate, NULL) END,
                CASE WHEN @ExecutedDate_Clear = 1 THEN NULL ELSE ISNULL(@ExecutedDate, NULL) END,
                CASE WHEN @EndDate_Clear = 1 THEN NULL ELSE ISNULL(@EndDate, NULL) END,
                CASE WHEN @TerminatedDate_Clear = 1 THEN NULL ELSE ISNULL(@TerminatedDate, NULL) END,
                ISNULL(@AutoRenew, 0),
                CASE WHEN @RenewalNoticeDays_Clear = 1 THEN NULL ELSE ISNULL(@RenewalNoticeDays, NULL) END,
                CASE WHEN @CancellationWindowDays_Clear = 1 THEN NULL ELSE ISNULL(@CancellationWindowDays, NULL) END,
                CASE WHEN @AnnualIncreasePercent_Clear = 1 THEN NULL ELSE ISNULL(@AnnualIncreasePercent, NULL) END,
                ISNULL(@HasModifications, 0),
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                CASE WHEN @Notes_Clear = 1 THEN NULL ELSE ISNULL(@Notes, NULL) END,
                CASE WHEN @PredictedNonRenewalRisk_Clear = 1 THEN NULL ELSE ISNULL(@PredictedNonRenewalRisk, NULL) END,
                CASE WHEN @PredictedRenewalRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalRiskBand, NULL) END,
                CASE WHEN @PredictedRenewalScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalScoredAt, NULL) END,
                ISNULL(@CarryDiscountOnRenewal, 0),
                CASE WHEN @DocumentArtifactID_Clear = 1 THEN NULL ELSE ISNULL(@DocumentArtifactID, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    SELECT * FROM [${flyway:defaultSchema}].[vwContracts] WHERE [ID] = (SELECT [ID] FROM @InsertedRow)
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Contracts: Contracts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateContract] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Contracts: Contracts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Contracts: Contracts
-- Item: spUpdateContract
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR Contract
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateContract]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateContract];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateContract]
    @ID uniqueidentifier,
    @ContractNumber_Clear bit = 0,
    @ContractNumber nvarchar(50) = NULL,
    @ContractTypeID uniqueidentifier = NULL,
    @CompanyID uniqueidentifier = NULL,
    @CustomerOrganizationID uniqueidentifier = NULL,
    @PrimaryContactPersonID_Clear bit = 0,
    @PrimaryContactPersonID uniqueidentifier = NULL,
    @ContractTemplateID_Clear bit = 0,
    @ContractTemplateID uniqueidentifier = NULL,
    @CreatingEntityID_Clear bit = 0,
    @CreatingEntityID uniqueidentifier = NULL,
    @CreatingRecordID_Clear bit = 0,
    @CreatingRecordID nvarchar(450) = NULL,
    @ParentContractID_Clear bit = 0,
    @ParentContractID uniqueidentifier = NULL,
    @SupersededByContractID_Clear bit = 0,
    @SupersededByContractID uniqueidentifier = NULL,
    @SigningProviderURL_Clear bit = 0,
    @SigningProviderURL nvarchar(1000) = NULL,
    @EffectiveDate_Clear bit = 0,
    @EffectiveDate date = NULL,
    @ExecutedDate_Clear bit = 0,
    @ExecutedDate date = NULL,
    @EndDate_Clear bit = 0,
    @EndDate date = NULL,
    @TerminatedDate_Clear bit = 0,
    @TerminatedDate date = NULL,
    @AutoRenew bit = NULL,
    @RenewalNoticeDays_Clear bit = 0,
    @RenewalNoticeDays int = NULL,
    @CancellationWindowDays_Clear bit = 0,
    @CancellationWindowDays int = NULL,
    @AnnualIncreasePercent_Clear bit = 0,
    @AnnualIncreasePercent decimal(7, 4) = NULL,
    @HasModifications bit = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Notes_Clear bit = 0,
    @Notes nvarchar(MAX) = NULL,
    @PredictedNonRenewalRisk_Clear bit = 0,
    @PredictedNonRenewalRisk decimal(5, 4) = NULL,
    @PredictedRenewalRiskBand_Clear bit = 0,
    @PredictedRenewalRiskBand nvarchar(20) = NULL,
    @PredictedRenewalScoredAt_Clear bit = 0,
    @PredictedRenewalScoredAt datetimeoffset = NULL,
    @CarryDiscountOnRenewal bit = NULL,
    @DocumentArtifactID_Clear bit = 0,
    @DocumentArtifactID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[Contract]
    SET
        [ContractNumber] = CASE WHEN @ContractNumber_Clear = 1 THEN NULL ELSE ISNULL(@ContractNumber, [ContractNumber]) END,
        [ContractTypeID] = ISNULL(@ContractTypeID, [ContractTypeID]),
        [CompanyID] = ISNULL(@CompanyID, [CompanyID]),
        [CustomerOrganizationID] = ISNULL(@CustomerOrganizationID, [CustomerOrganizationID]),
        [PrimaryContactPersonID] = CASE WHEN @PrimaryContactPersonID_Clear = 1 THEN NULL ELSE ISNULL(@PrimaryContactPersonID, [PrimaryContactPersonID]) END,
        [ContractTemplateID] = CASE WHEN @ContractTemplateID_Clear = 1 THEN NULL ELSE ISNULL(@ContractTemplateID, [ContractTemplateID]) END,
        [CreatingEntityID] = CASE WHEN @CreatingEntityID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingEntityID, [CreatingEntityID]) END,
        [CreatingRecordID] = CASE WHEN @CreatingRecordID_Clear = 1 THEN NULL ELSE ISNULL(@CreatingRecordID, [CreatingRecordID]) END,
        [ParentContractID] = CASE WHEN @ParentContractID_Clear = 1 THEN NULL ELSE ISNULL(@ParentContractID, [ParentContractID]) END,
        [SupersededByContractID] = CASE WHEN @SupersededByContractID_Clear = 1 THEN NULL ELSE ISNULL(@SupersededByContractID, [SupersededByContractID]) END,
        [SigningProviderURL] = CASE WHEN @SigningProviderURL_Clear = 1 THEN NULL ELSE ISNULL(@SigningProviderURL, [SigningProviderURL]) END,
        [EffectiveDate] = CASE WHEN @EffectiveDate_Clear = 1 THEN NULL ELSE ISNULL(@EffectiveDate, [EffectiveDate]) END,
        [ExecutedDate] = CASE WHEN @ExecutedDate_Clear = 1 THEN NULL ELSE ISNULL(@ExecutedDate, [ExecutedDate]) END,
        [EndDate] = CASE WHEN @EndDate_Clear = 1 THEN NULL ELSE ISNULL(@EndDate, [EndDate]) END,
        [TerminatedDate] = CASE WHEN @TerminatedDate_Clear = 1 THEN NULL ELSE ISNULL(@TerminatedDate, [TerminatedDate]) END,
        [AutoRenew] = ISNULL(@AutoRenew, [AutoRenew]),
        [RenewalNoticeDays] = CASE WHEN @RenewalNoticeDays_Clear = 1 THEN NULL ELSE ISNULL(@RenewalNoticeDays, [RenewalNoticeDays]) END,
        [CancellationWindowDays] = CASE WHEN @CancellationWindowDays_Clear = 1 THEN NULL ELSE ISNULL(@CancellationWindowDays, [CancellationWindowDays]) END,
        [AnnualIncreasePercent] = CASE WHEN @AnnualIncreasePercent_Clear = 1 THEN NULL ELSE ISNULL(@AnnualIncreasePercent, [AnnualIncreasePercent]) END,
        [HasModifications] = ISNULL(@HasModifications, [HasModifications]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [Notes] = CASE WHEN @Notes_Clear = 1 THEN NULL ELSE ISNULL(@Notes, [Notes]) END,
        [PredictedNonRenewalRisk] = CASE WHEN @PredictedNonRenewalRisk_Clear = 1 THEN NULL ELSE ISNULL(@PredictedNonRenewalRisk, [PredictedNonRenewalRisk]) END,
        [PredictedRenewalRiskBand] = CASE WHEN @PredictedRenewalRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalRiskBand, [PredictedRenewalRiskBand]) END,
        [PredictedRenewalScoredAt] = CASE WHEN @PredictedRenewalScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedRenewalScoredAt, [PredictedRenewalScoredAt]) END,
        [CarryDiscountOnRenewal] = ISNULL(@CarryDiscountOnRenewal, [CarryDiscountOnRenewal]),
        [DocumentArtifactID] = CASE WHEN @DocumentArtifactID_Clear = 1 THEN NULL ELSE ISNULL(@DocumentArtifactID, [DocumentArtifactID]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwContracts] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwContracts]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Contract table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateContract]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateContract];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateContract
ON [${flyway:defaultSchema}].[Contract]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[Contract]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[Contract] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Contracts: Contracts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateContract] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Contracts: Contracts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Contracts: Contracts
-- Item: spDeleteContract
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR Contract
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteContract]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteContract];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteContract]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[Contract]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Contracts: Contracts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteContract] TO [cdp_Developer], [cdp_Integration];
GO

/* SQL text to insert 1 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '47b1e39e-673e-41de-9759-7fd2d87953f8' OR (EntityID = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND Name = 'DocumentArtifact')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '47b1e39e-673e-41de-9759-7fd2d87953f8',
            '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', -- Entity: MJ_BizApps_Contracts: Contracts
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'),
            'DocumentArtifact',
            'Document Artifact',
            NULL,
            'nvarchar',
            510,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;
GO

/* Refresh custom base views for modified entities so schema changes are picked up */
EXEC sp_refreshview '${flyway:defaultSchema}.vwContractsGenerated';
IF OBJECT_ID('[${flyway:defaultSchema}].[vwContracts]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'EXEC sp_refreshview ''${flyway:defaultSchema}.vwContracts'';';
END;
GO

GO

-- =============================================================================
-- Record Access & Hierarchy RLS Framework — Slice 7A: Contracts (__mj_BizAppsContracts)
-- =============================================================================
-- Scoped RecordGrant entities (3):
--   - MJ_BizApps_Contracts: Contracts (Contract)
--   - MJ_BizApps_Contracts: Contract Template Modifications (ContractTemplateModification)
--   - MJ_BizApps_Contracts: Contract Orders (ContractOrder)
-- Catalog entities (4, remain 'Catalog'):
--   ContractTemplateType, ContractTemplate, ContractTemplateProvision, ContractType
-- Zero entities remain in 'LegacyRowFilter'.
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- Persisted computed UUID column for polymorphic (CreatingEntityID, CreatingRecordID) seek parity
IF COL_LENGTH(N'[${flyway:defaultSchema}].[Contract]', N'CreatingRecordUUID') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Contract]
        ADD [CreatingRecordUUID] AS TRY_CONVERT(
            UNIQUEIDENTIFIER,
            CASE
                WHEN [CreatingRecordID] LIKE N'ID|%' THEN SUBSTRING([CreatingRecordID], 4, 36)
                ELSE [CreatingRecordID]
            END
        ) PERSISTED;
END;
GO
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes AS ix
    INNER JOIN sys.objects AS o ON o.object_id = ix.object_id
    INNER JOIN sys.schemas AS s ON s.schema_id = o.schema_id
    WHERE s.name = N'${flyway:defaultSchema}'
      AND o.name = N'Contract'
      AND ix.name = N'IDX_Contract_CreatingEntity_RecordUUID'
)
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Contract_CreatingEntity_RecordUUID]
        ON [${flyway:defaultSchema}].[Contract] ([CreatingEntityID], [CreatingRecordUUID])
        WHERE [CreatingEntityID] IS NOT NULL;
END;
GO

-- Register Contract.CreatingRecordUUID in __mj.EntityField (apply-time MAX(Sequence)+1) and refresh views
IF NOT EXISTS (
    SELECT 1
    FROM [${mjSchema}].[EntityField]
    WHERE [ID] = 'D8F5A120-9C41-4A72-B3E6-7189C4E2F101'
       OR ([EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [Name] = N'CreatingRecordUUID')
)
BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID],
        [EntityID],
        [Sequence],
        [Name],
        [DisplayName],
        [Description],
        [Type],
        [Length],
        [Precision],
        [Scale],
        [AllowsNull],
        [DefaultValue],
        [AutoIncrement],
        [AllowUpdateAPI],
        [IsVirtual],
        [IsComputed],
        [RelatedEntityID],
        [RelatedEntityFieldName],
        [IsNameField],
        [IncludeInUserSearchAPI],
        [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView],
        [IsPrimaryKey],
        [IsUnique],
        [RelatedEntityDisplayType],
        [__mj_CreatedAt],
        [__mj_UpdatedAt]
    )
    VALUES
    (
        'D8F5A120-9C41-4A72-B3E6-7189C4E2F101',
        '5DEB0B11-ED6C-48B3-9200-F4441396C5E2',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'),
        N'CreatingRecordUUID',
        N'Creating Record UUID',
        N'Persisted computed UUID extracted from CreatingRecordID (raw UUID or ID|<uuid>) for indexed native RLS polymorphic inheritance.',
        N'uniqueidentifier',
        16,
        0,
        0,
        1,
        NULL,
        0,
        0,
        0,
        1,
        NULL,
        NULL,
        0,
        0,
        0,
        0,
        0,
        0,
        N'Search',
        GETUTCDATE(),
        GETUTCDATE()
    );
END;
GO

IF OBJECT_ID(N'[${flyway:defaultSchema}].[vwContractsGenerated]', N'V') IS NOT NULL
    EXEC sp_refreshview N'[${flyway:defaultSchema}].[vwContractsGenerated]';
GO

IF OBJECT_ID(N'[${flyway:defaultSchema}].[vwContracts]', N'V') IS NOT NULL
    EXEC sp_refreshview N'[${flyway:defaultSchema}].[vwContracts]';
GO

-- -----------------------------------------------------------------------------
-- Hierarchy Closure Triggers (MaintainClosure / Containment)
-- -----------------------------------------------------------------------------
GRANT SELECT ON [${flyway:defaultSchema}].[Contract] TO [mj_rls_trigger_exec];
GO
DROP TRIGGER IF EXISTS [${flyway:defaultSchema}].[trgContract_MaintainHierarchyClosure];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgContract_ParentContractID_HierarchyClosure]
ON [${flyway:defaultSchema}].[Contract]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
-- @mj-rls-closure-hash: 98529b71374fe2cee2c520817eb28feda58d63c3e37a6254e8aea02903fdc375
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted AS i WHERE i.[ID] = i.[ParentContractID])
        THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Contracts: Contracts (ParentContractID): a record cannot be its own ancestor.', 1;

    DECLARE @IsUpdate BIT = CASE WHEN EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted) THEN 1 ELSE 0 END;

    IF @IsUpdate = 1
    BEGIN
        IF NOT (UPDATE([ParentContractID]))
            RETURN;
    END;

    DECLARE @LockRes INT;
    EXEC @LockRes = sp_getapplock
        @Resource = N'MJ_RHC:5DEB0B11-ED6C-48B3-9200-F4441396C5E2:Containment',
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction',
        @LockTimeout = 30000;
    IF @LockRes < 0
        THROW 50002, N'Failed to acquire hierarchy closure lock for MJ_BizApps_Contracts: Contracts (ParentContractID).', 1;

    IF @IsUpdate = 1
    BEGIN
        IF NOT EXISTS (
            SELECT 1
            FROM inserted AS i
            INNER JOIN deleted AS d ON i.[ID] = d.[ID]
            CROSS APPLY (SELECT (i.[ParentContractID]) AS NewEff, (d.[ParentContractID]) AS OldEff) AS eff
            WHERE eff.NewEff <> eff.OldEff
               OR (eff.NewEff IS NULL AND eff.OldEff IS NOT NULL)
               OR (eff.NewEff IS NOT NULL AND eff.OldEff IS NULL)
        )
            RETURN;
    END;

    DECLARE @DeletedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    DECLARE @InsertedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NULL);
    DECLARE @MovedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NULL);
    DECLARE @Reattach TABLE (ChildID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NOT NULL);

    INSERT INTO @DeletedIds (ID)
    SELECT d.[ID]
    FROM deleted AS d
    WHERE NOT EXISTS (SELECT 1 FROM inserted AS i WHERE i.[ID] = d.[ID]);

    INSERT INTO @InsertedIds (ID, NewParentID)
    SELECT i.[ID], i.[ParentContractID]
    FROM inserted AS i
    WHERE NOT EXISTS (SELECT 1 FROM deleted AS d WHERE d.[ID] = i.[ID]);

    INSERT INTO @MovedIds (ID, NewParentID)
    SELECT i.[ID], eff.NewEff
    FROM inserted AS i
    INNER JOIN deleted AS d ON i.[ID] = d.[ID]
    CROSS APPLY (SELECT (i.[ParentContractID]) AS NewEff, (d.[ParentContractID]) AS OldEff) AS eff
    WHERE eff.NewEff <> eff.OldEff
       OR (eff.NewEff IS NULL AND eff.OldEff IS NOT NULL)
       OR (eff.NewEff IS NOT NULL AND eff.OldEff IS NULL);

    INSERT INTO @Reattach (ChildID, NewParentID)
    SELECT [ID], [NewParentID] FROM @InsertedIds WHERE [NewParentID] IS NOT NULL
    UNION ALL
    SELECT [ID], [NewParentID] FROM @MovedIds WHERE [NewParentID] IS NOT NULL;

    IF EXISTS (SELECT 1 FROM @Reattach WHERE ChildID = NewParentID)
        THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Contracts: Contracts (ParentContractID): a record cannot be its own ancestor.', 1;

    IF EXISTS (SELECT 1 FROM @DeletedIds)
    BEGIN
        DELETE rhc
        FROM [${mjSchema}].[RecordHierarchyClosure] AS rhc
        WHERE rhc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
          AND rhc.[InheritanceScope] = N'Containment'
          AND (
              EXISTS (SELECT 1 FROM @DeletedIds AS del WHERE del.ID = rhc.[AncestorUUID])
              OR EXISTS (SELECT 1 FROM @DeletedIds AS del WHERE del.ID = rhc.[DescendantUUID])
          );
    END;

    IF EXISTS (SELECT 1 FROM @MovedIds)
    BEGIN
        DELETE rhc
        FROM [${mjSchema}].[RecordHierarchyClosure] AS rhc
        WHERE rhc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
          AND rhc.[InheritanceScope] = N'Containment'
          AND rhc.[Depth] > 0
          AND EXISTS (
              SELECT 1
              FROM @MovedIds AS m
              INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS up
                  ON up.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
                 AND up.[InheritanceScope] = N'Containment'
                 AND up.[DescendantUUID] = m.ID
                 AND up.[AncestorUUID] = rhc.[AncestorUUID]
                 AND up.[Depth] > 0
              INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dn
                  ON dn.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
                 AND dn.[InheritanceScope] = N'Containment'
                 AND dn.[AncestorUUID] = m.ID
                 AND dn.[DescendantUUID] = rhc.[DescendantUUID]
          );
    END;

    IF EXISTS (SELECT 1 FROM @InsertedIds)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
            ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
        SELECT
            '5DEB0B11-ED6C-48B3-9200-F4441396C5E2',
            ins.ID,
            ins.ID,
            LOWER(CONVERT(NVARCHAR(36), ins.ID)),
            LOWER(CONVERT(NVARCHAR(36), ins.ID)),
            0,
            N'Containment'
        FROM @InsertedIds AS ins
        WHERE NOT EXISTS (
            SELECT 1 FROM [${mjSchema}].[RecordHierarchyClosure] AS ex
            WHERE ex.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
              AND ex.[InheritanceScope] = N'Containment'
              AND ex.[AncestorKey] = LOWER(CONVERT(NVARCHAR(36), ins.ID))
              AND ex.[DescendantKey] = LOWER(CONVERT(NVARCHAR(36), ins.ID))
        );
    END;

    DECLARE @Wave TABLE (ChildID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NOT NULL);

    WHILE EXISTS (SELECT 1 FROM @Reattach)
    BEGIN
        DELETE FROM @Wave;

        INSERT INTO @Wave (ChildID, NewParentID)
        SELECT r.ChildID, r.NewParentID
        FROM @Reattach AS r
        WHERE NOT EXISTS (
            SELECT 1 FROM @Reattach AS r2 WHERE r2.ChildID = r.NewParentID
        );

        IF NOT EXISTS (SELECT 1 FROM @Wave)
            THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Contracts: Contracts (ParentContractID): cyclic parent chain.', 1;

        IF EXISTS (
            SELECT 1
            FROM @Wave AS w
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS ex
                ON ex.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
               AND ex.[InheritanceScope] = N'Containment'
               AND ex.[AncestorUUID] = w.ChildID
               AND ex.[DescendantUUID] = w.NewParentID
        )
            THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Contracts: Contracts (ParentContractID): target parent is within subtree.', 1;

        IF EXISTS (
            SELECT 1
            FROM @Wave AS w
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS anc
                ON anc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
               AND anc.[InheritanceScope] = N'Containment'
               AND anc.[DescendantUUID] = w.NewParentID
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dsc
                ON dsc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
               AND dsc.[InheritanceScope] = N'Containment'
               AND dsc.[AncestorUUID] = w.ChildID
            WHERE anc.[Depth] + 1 + dsc.[Depth] > 32
        )
            THROW 50001, N'Hierarchy maximum depth (32) exceeded in MJ_BizApps_Contracts: Contracts (ParentContractID).', 1;

        INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
            ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
        SELECT
            '5DEB0B11-ED6C-48B3-9200-F4441396C5E2',
            anc.[AncestorUUID],
            dsc.[DescendantUUID],
            anc.[AncestorKey],
            dsc.[DescendantKey],
            MIN(anc.[Depth] + 1 + dsc.[Depth]),
            N'Containment'
        FROM @Wave AS w
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS anc
            ON anc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
           AND anc.[InheritanceScope] = N'Containment'
           AND anc.[DescendantUUID] = w.NewParentID
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dsc
            ON dsc.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
           AND dsc.[InheritanceScope] = N'Containment'
           AND dsc.[AncestorUUID] = w.ChildID
        WHERE NOT EXISTS (
            SELECT 1 FROM [${mjSchema}].[RecordHierarchyClosure] AS ex
            WHERE ex.[EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
              AND ex.[InheritanceScope] = N'Containment'
              AND ex.[AncestorKey] = anc.[AncestorKey]
              AND ex.[DescendantKey] = dsc.[DescendantKey]
        )
        GROUP BY anc.[AncestorUUID], dsc.[DescendantUUID], anc.[AncestorKey], dsc.[DescendantKey];

        DELETE r
        FROM @Reattach AS r
        INNER JOIN @Wave AS w ON w.ChildID = r.ChildID;
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- Tier-1 EntityAccessPolicy Projection Triggers
-- -----------------------------------------------------------------------------
GRANT SELECT ON [${flyway:defaultSchema}].[Contract] TO [mj_rls_trigger_exec];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgContract_ProjectEntityAccessPolicy]
ON [${flyway:defaultSchema}].[Contract]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
-- @mj-rls-policy-hash: 66350f7dbee1ca570f7fa947c8aeb9c317fe2579974266086f1ec0ab5fd0b40c
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([CompanyID]) OR UPDATE([ID]))
            RETURN;
    END;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedKeys AS ak
        ON rag.[SourceRecordKey] = ak.SourceKey
    WHERE rag.[SourceEntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
      AND rag.[SourceKind] IN (N'Company');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            u.[EntityID],
            u.[RecordUUID],
            u.[RecordKey],
            u.[PrincipalType],
            u.[PrincipalID],
            CAST(MAX(CAST(u.[CanRead] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanUpdate] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanDelete] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanShare] AS TINYINT)) AS BIT),
            CAST(MAX(u.[MaxVisibilityTier]) AS TINYINT),
            CAST(MAX(CAST(u.[InheritUpHierarchy] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[PropagatesToLinked] AS TINYINT)) AS BIT),
            u.[SourceKind],
            u.[SourceEntityID],
            u.[SourceRecordKey],
            MAX(u.[ExpiresAt])
        FROM (
            SELECT
                CAST('5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Company' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, i.[CompanyID]) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(0 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Company' AS NVARCHAR(30)) AS [SourceKind],
                CAST('5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, i.[CompanyID]) IS NOT NULL
        ) AS u
        GROUP BY u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID], u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey];
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- Atomic Backfill-Before-Flip Transaction
-- -----------------------------------------------------------------------------
SET XACT_ABORT ON;
BEGIN TRANSACTION;


-- Backfill RecordHierarchyClosure (Containment) for MJ_BizApps_Contracts: Contracts (ParentContractID)
DELETE FROM [${mjSchema}].[RecordHierarchyClosure]
WHERE [EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [InheritanceScope] = N'Containment';

;WITH _hier AS (
    SELECT
        t.[ID] AS AncestorUUID,
        t.[ID] AS DescendantUUID,
        0 AS Depth,
        CAST(N',' + LOWER(CONVERT(NVARCHAR(36), t.[ID])) + N',' AS NVARCHAR(MAX)) AS VisitedPath
    FROM [${flyway:defaultSchema}].[Contract] AS t
    UNION ALL
    SELECT
        p.AncestorUUID,
        c.[ID] AS DescendantUUID,
        p.Depth + 1 AS Depth,
        p.VisitedPath + LOWER(CONVERT(NVARCHAR(36), c.[ID])) + N','
    FROM _hier AS p
    INNER JOIN [${flyway:defaultSchema}].[Contract] AS c
        ON c.[ParentContractID] = p.DescendantUUID
    WHERE p.Depth < 32
      AND CHARINDEX(N',' + LOWER(CONVERT(NVARCHAR(36), c.[ID])) + N',', p.VisitedPath) = 0
)
INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
    ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
SELECT
    '5DEB0B11-ED6C-48B3-9200-F4441396C5E2',
    AncestorUUID,
    DescendantUUID,
    LOWER(CONVERT(NVARCHAR(36), AncestorUUID)),
    LOWER(CONVERT(NVARCHAR(36), DescendantUUID)),
    MIN(Depth),
    N'Containment'
FROM _hier
GROUP BY AncestorUUID, DescendantUUID
OPTION (MAXRECURSION 33);

-- Backfill RecordAccessGrant from MJ_BizApps_Contracts: Contracts
DELETE FROM [${mjSchema}].[RecordAccessGrant]
WHERE [SourceEntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [SourceKind] IN (N'Company');

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID],
    CAST(MAX(CAST(u.[CanRead] AS TINYINT)) AS BIT),
    CAST(MAX(CAST(u.[CanUpdate] AS TINYINT)) AS BIT),
    CAST(MAX(CAST(u.[CanDelete] AS TINYINT)) AS BIT),
    CAST(MAX(CAST(u.[CanShare] AS TINYINT)) AS BIT),
    CAST(MAX(u.[MaxVisibilityTier]) AS TINYINT),
    CAST(MAX(CAST(u.[InheritUpHierarchy] AS TINYINT)) AS BIT),
    CAST(MAX(CAST(u.[PropagatesToLinked] AS TINYINT)) AS BIT),
    u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey], MAX(u.[ExpiresAt])
FROM (
    SELECT
        CAST('5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AS UNIQUEIDENTIFIER) AS [EntityID],
        src.[ID] AS [RecordUUID],
        LOWER(CONVERT(NVARCHAR(36), src.[ID])) AS [RecordKey],
        CAST(N'Company' AS NVARCHAR(50)) AS [PrincipalType],
        src.[CompanyID] AS [PrincipalID],
        CAST(1 AS BIT) AS [CanRead],
        CAST(1 AS BIT) AS [CanUpdate],
        CAST(0 AS BIT) AS [CanDelete],
        CAST(0 AS BIT) AS [CanShare],
        CAST(1 AS TINYINT) AS [MaxVisibilityTier],
        CAST(0 AS BIT) AS [InheritUpHierarchy],
        CAST(1 AS BIT) AS [PropagatesToLinked],
        CAST(N'Company' AS NVARCHAR(30)) AS [SourceKind],
        CAST('5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
        LOWER(CONVERT(NVARCHAR(36), src.[ID])) AS [SourceRecordKey],
        CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
    FROM [${flyway:defaultSchema}].[Contract] AS src
    WHERE src.[ID] IS NOT NULL AND src.[CompanyID] IS NOT NULL
) AS u
GROUP BY u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID], u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey];

-- Upsert declarative EntityAccessPolicy metadata
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [ID] = '369E0916-F9FE-5677-91AB-E97CEB34F5AE' OR ([EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [Name] = N'Contracts - Company Isolation'))
    INSERT INTO [${mjSchema}].[EntityAccessPolicy]
        ([ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID], [TargetRecordField],
         [PrincipalSourceType], [PrincipalIDField], [DefaultMaxVisibilityTier], [InheritUpHierarchy],
         [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence])
    VALUES ('369E0916-F9FE-5677-91AB-E97CEB34F5AE', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'Contracts - Company Isolation', N'Grants active members of Contract.CompanyID read/update access and propagates grants to linked records.', N'Company', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'ID',
            N'Company', N'CompanyID', 1, 0,
            1, 1, 1, 0, 0,
            NULL, NULL, 1, 10);
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [ID] = '2483650E-E6A6-5F38-8853-24D8B94399F6' OR ([EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2' AND [Name] = N'Contracts - Parent Contract Containment'))
    INSERT INTO [${mjSchema}].[EntityAccessPolicy]
        ([ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID], [TargetRecordField],
         [PrincipalSourceType], [PrincipalIDField], [DefaultMaxVisibilityTier], [InheritUpHierarchy],
         [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence])
    VALUES ('2483650E-E6A6-5F38-8853-24D8B94399F6', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'Contracts - Parent Contract Containment', N'Inherits parent Contract grants down ParentContractID containment hierarchy via RecordHierarchyClosure.', N'ParentInherit', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'ID',
            NULL, NULL, 1, 0,
            1, 1, 0, 0, 0,
            N'ParentContractID', NULL, 1, 20);
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [ID] = '05ACFAE4-AA42-54F8-81B9-96F769A8ABCC' OR ([EntityID] = 'B05A480F-F7C5-4D45-8EA3-C90E9A14F225' AND [Name] = N'Contract Template Modifications - Inherit From Contract'))
    INSERT INTO [${mjSchema}].[EntityAccessPolicy]
        ([ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID], [TargetRecordField],
         [PrincipalSourceType], [PrincipalIDField], [DefaultMaxVisibilityTier], [InheritUpHierarchy],
         [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence])
    VALUES ('05ACFAE4-AA42-54F8-81B9-96F769A8ABCC', 'B05A480F-F7C5-4D45-8EA3-C90E9A14F225', N'Contract Template Modifications - Inherit From Contract', N'Inherits record access from parent Contract via ContractID.', N'ParentInherit', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'ID',
            NULL, NULL, 1, 0,
            0, 1, 1, 1, 0,
            N'ContractID', NULL, 1, 10);
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [ID] = '7F9A755C-4717-50CD-9EE2-CF38C85EDD70' OR ([EntityID] = '5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D' AND [Name] = N'Contract Orders - Inherit From Contract'))
    INSERT INTO [${mjSchema}].[EntityAccessPolicy]
        ([ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID], [TargetRecordField],
         [PrincipalSourceType], [PrincipalIDField], [DefaultMaxVisibilityTier], [InheritUpHierarchy],
         [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
         [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence])
    VALUES ('7F9A755C-4717-50CD-9EE2-CF38C85EDD70', '5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D', N'Contract Orders - Inherit From Contract', N'Inherits record access from parent Contract via ContractID.', N'ParentInherit', '5DEB0B11-ED6C-48B3-9200-F4441396C5E2', N'ID',
            NULL, NULL, 1, 0,
            0, 1, 1, 1, 0,
            N'ContractID', NULL, 1, 10);

-- Upsert Native RowLevelSecurityFilter records and bind EntityPermission.ReadRLSFilterID
IF EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '390E31BD-3D91-5892-9D9F-545AE088A40D')
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Record Access: Contracts - Readable Rows', [Description] = N'Native RecordAccessGrant + Containment closure + polymorphic CreatingEntityID/CreatingRecordUUID inheritance for Contracts.',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rhc_p].[DescendantUUID]
        FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
        INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
            ON [rag].[EntityID] = [rhc_p].[EntityID]
           AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rhc_p].[InheritanceScope] = N''Containment''
          AND [rhc_p].[Depth] > 0
          AND [rag].[CanRead] = 1
          AND [uep].[UserID] = ''{{UserID}}''
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [Contract].[CreatingEntityID] IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM [__mj].[Entity] AS [te]
            WHERE [te].[ID] = [Contract].[CreatingEntityID]
              AND (
                  (
                      [te].[RecordAccessModel] = N''RecordGrant''
                      AND (
                          EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag]
                              INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                  ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                 AND [uep].[PrincipalID] = [rag].[PrincipalID]
                              WHERE [rag].[EntityID] = [te].[ID]
                                AND (
                                    ([Contract].[CreatingRecordUUID] IS NOT NULL AND [rag].[RecordUUID] = [Contract].[CreatingRecordUUID])
                                    OR ([Contract].[CreatingRecordUUID] IS NULL AND [rag].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) END))
                                )
                                AND [rag].[PropagatesToLinked] = 1
                                AND [rag].[CanRead] = 1
                                AND [uep].[UserID] = ''{{UserID}}''
                                AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Contract].[CreatingRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                                      ON [rag].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                      ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                     AND [uep].[PrincipalID] = [rag].[PrincipalID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Contract].[CreatingRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag].[PropagatesToLinked] = 1
                                    AND [rag].[CanRead] = 1
                                    AND [uep].[UserID] = ''{{UserID}}''
                                    AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                    AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                    AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                              )
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Contract].[CreatingRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                                      ON [rag_b].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Contract].[CreatingRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag_b].[PropagatesToLinked] = 1
                                    AND [rag_b].[CanRead] = 1
                                    AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                    AND (
                                        [rag_b].[PrincipalType] = N''Public''
                                        OR (
                                            [rag_b].[PrincipalType] = N''Everyone''
                                            AND EXISTS (
                                                SELECT 1
                                                FROM [__mj].[User] AS [eu]
                                                WHERE [eu].[ID] = ''{{UserID}}''
                                                  AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                                  AND ''{{IsAnonymous}}'' <> ''1''
                                            )
                                        )
                                    )
                              )
                          )
                          OR EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag_b]
                              WHERE [rag_b].[EntityID] = [te].[ID]
                                AND (
                                    ([Contract].[CreatingRecordUUID] IS NOT NULL AND [rag_b].[RecordUUID] = [Contract].[CreatingRecordUUID])
                                    OR ([Contract].[CreatingRecordUUID] IS NULL AND [rag_b].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) END))
                                )
                                AND [rag_b].[PropagatesToLinked] = 1
                                AND [rag_b].[CanRead] = 1
                                AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                AND (
                                    [rag_b].[PrincipalType] = N''Public''
                                    OR (
                                        [rag_b].[PrincipalType] = N''Everyone''
                                        AND EXISTS (
                                            SELECT 1
                                            FROM [__mj].[User] AS [eu]
                                            WHERE [eu].[ID] = ''{{UserID}}''
                                              AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                              AND ''{{IsAnonymous}}'' <> ''1''
                                        )
                                    )
                                )
                          )
                      )
                  )
                  OR     (
                      [te].[RecordAccessModel] = N''Catalog''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [ep]
                          INNER JOIN [__mj].[UserRole] AS [ur]
                              ON [ur].[RoleID] = [ep].[RoleID]
                          WHERE [ep].[EntityID] = [te].[ID]
                            AND [ur].[UserID] = ''{{UserID}}''
                            AND [ep].[CanRead] = 1
                            AND ([ep].[Type] IS NULL OR [ep].[Type] <> N''Deny'')
                      )
                      AND NOT EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [epd]
                          INNER JOIN [__mj].[UserRole] AS [urd]
                              ON [urd].[RoleID] = [epd].[RoleID]
                          WHERE [epd].[EntityID] = [te].[ID]
                            AND [urd].[UserID] = ''{{UserID}}''
                            AND [epd].[CanRead] = 1
                            AND [epd].[Type] = N''Deny''
                      )
                  )
              )
        )
    )
)', [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rhc_p.\"DescendantUUID\"\n        FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n        INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n            ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n           AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rhc_p.\"InheritanceScope\" = ''Containment''\n          AND rhc_p.\"Depth\" > 0\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Contract\".\"CreatingEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Contract\".\"CreatingEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Contract\".\"CreatingRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Contract\".\"CreatingRecordUUID\")\n                                    OR (\"Contract\".\"CreatingRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Contract\".\"CreatingRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Contract\".\"CreatingRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Contract\".\"CreatingRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Contract\".\"CreatingRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Contract\".\"CreatingRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Contract\".\"CreatingRecordUUID\")\n                                    OR (\"Contract\".\"CreatingRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"e93f5055fa017a296d358a07b2b764d1a278b0e3c71fd636857f63d0f160afdb","templateMarker":"-- @mj-rls-template-hash: e93f5055fa017a296d358a07b2b764d1a278b0e3c71fd636857f63d0f160afdb","templateSpec":{"AnchorEntityID":"5DEB0B11-ED6C-48B3-9200-F4441396C5E2","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsContracts","LinkTableName":"Contract","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"CreatingEntityID","TargetRecordIDColumn":"CreatingRecordID","TargetRecordUUIDColumn":"CreatingRecordUUID","UseContainmentOnAnchor":true,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}'
    WHERE [ID] = '390E31BD-3D91-5892-9D9F-545AE088A40D';
ELSE
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('390E31BD-3D91-5892-9D9F-545AE088A40D', N'Record Access: Contracts - Readable Rows', N'Native RecordAccessGrant + Containment closure + polymorphic CreatingEntityID/CreatingRecordUUID inheritance for Contracts.', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rhc_p].[DescendantUUID]
        FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
        INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
            ON [rag].[EntityID] = [rhc_p].[EntityID]
           AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rhc_p].[InheritanceScope] = N''Containment''
          AND [rhc_p].[Depth] > 0
          AND [rag].[CanRead] = 1
          AND [uep].[UserID] = ''{{UserID}}''
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [Contract].[CreatingEntityID] IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM [__mj].[Entity] AS [te]
            WHERE [te].[ID] = [Contract].[CreatingEntityID]
              AND (
                  (
                      [te].[RecordAccessModel] = N''RecordGrant''
                      AND (
                          EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag]
                              INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                  ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                 AND [uep].[PrincipalID] = [rag].[PrincipalID]
                              WHERE [rag].[EntityID] = [te].[ID]
                                AND (
                                    ([Contract].[CreatingRecordUUID] IS NOT NULL AND [rag].[RecordUUID] = [Contract].[CreatingRecordUUID])
                                    OR ([Contract].[CreatingRecordUUID] IS NULL AND [rag].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) END))
                                )
                                AND [rag].[PropagatesToLinked] = 1
                                AND [rag].[CanRead] = 1
                                AND [uep].[UserID] = ''{{UserID}}''
                                AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Contract].[CreatingRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                                      ON [rag].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                      ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                     AND [uep].[PrincipalID] = [rag].[PrincipalID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Contract].[CreatingRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag].[PropagatesToLinked] = 1
                                    AND [rag].[CanRead] = 1
                                    AND [uep].[UserID] = ''{{UserID}}''
                                    AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                    AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                    AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                              )
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Contract].[CreatingRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                                      ON [rag_b].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Contract].[CreatingRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag_b].[PropagatesToLinked] = 1
                                    AND [rag_b].[CanRead] = 1
                                    AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                    AND (
                                        [rag_b].[PrincipalType] = N''Public''
                                        OR (
                                            [rag_b].[PrincipalType] = N''Everyone''
                                            AND EXISTS (
                                                SELECT 1
                                                FROM [__mj].[User] AS [eu]
                                                WHERE [eu].[ID] = ''{{UserID}}''
                                                  AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                                  AND ''{{IsAnonymous}}'' <> ''1''
                                            )
                                        )
                                    )
                              )
                          )
                          OR EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag_b]
                              WHERE [rag_b].[EntityID] = [te].[ID]
                                AND (
                                    ([Contract].[CreatingRecordUUID] IS NOT NULL AND [rag_b].[RecordUUID] = [Contract].[CreatingRecordUUID])
                                    OR ([Contract].[CreatingRecordUUID] IS NULL AND [rag_b].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Contract].[CreatingRecordID])))) END))
                                )
                                AND [rag_b].[PropagatesToLinked] = 1
                                AND [rag_b].[CanRead] = 1
                                AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                AND (
                                    [rag_b].[PrincipalType] = N''Public''
                                    OR (
                                        [rag_b].[PrincipalType] = N''Everyone''
                                        AND EXISTS (
                                            SELECT 1
                                            FROM [__mj].[User] AS [eu]
                                            WHERE [eu].[ID] = ''{{UserID}}''
                                              AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                              AND ''{{IsAnonymous}}'' <> ''1''
                                        )
                                    )
                                )
                          )
                      )
                  )
                  OR     (
                      [te].[RecordAccessModel] = N''Catalog''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [ep]
                          INNER JOIN [__mj].[UserRole] AS [ur]
                              ON [ur].[RoleID] = [ep].[RoleID]
                          WHERE [ep].[EntityID] = [te].[ID]
                            AND [ur].[UserID] = ''{{UserID}}''
                            AND [ep].[CanRead] = 1
                            AND ([ep].[Type] IS NULL OR [ep].[Type] <> N''Deny'')
                      )
                      AND NOT EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [epd]
                          INNER JOIN [__mj].[UserRole] AS [urd]
                              ON [urd].[RoleID] = [epd].[RoleID]
                          WHERE [epd].[EntityID] = [te].[ID]
                            AND [urd].[UserID] = ''{{UserID}}''
                            AND [epd].[CanRead] = 1
                            AND [epd].[Type] = N''Deny''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rhc_p.\"DescendantUUID\"\n        FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n        INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n            ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n           AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rhc_p.\"InheritanceScope\" = ''Containment''\n          AND rhc_p.\"Depth\" > 0\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Contract\".\"CreatingEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Contract\".\"CreatingEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Contract\".\"CreatingRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Contract\".\"CreatingRecordUUID\")\n                                    OR (\"Contract\".\"CreatingRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Contract\".\"CreatingRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Contract\".\"CreatingRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Contract\".\"CreatingRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Contract\".\"CreatingRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Contract\".\"CreatingRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Contract\".\"CreatingRecordUUID\")\n                                    OR (\"Contract\".\"CreatingRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Contract\".\"CreatingRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"e93f5055fa017a296d358a07b2b764d1a278b0e3c71fd636857f63d0f160afdb","templateMarker":"-- @mj-rls-template-hash: e93f5055fa017a296d358a07b2b764d1a278b0e3c71fd636857f63d0f160afdb","templateSpec":{"AnchorEntityID":"5DEB0B11-ED6C-48B3-9200-F4441396C5E2","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsContracts","LinkTableName":"Contract","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"CreatingEntityID","TargetRecordIDColumn":"CreatingRecordID","TargetRecordUUIDColumn":"CreatingRecordUUID","UseContainmentOnAnchor":true,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}');
UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '390E31BD-3D91-5892-9D9F-545AE088A40D'
WHERE [EntityID] = '5DEB0B11-ED6C-48B3-9200-F4441396C5E2'
  AND [RoleID] NOT IN (
      SELECT [ID] FROM [${mjSchema}].[Role]
      WHERE [Name] IN (N'Developer', N'Integration', N'System', N'Administrator')
  )
  AND ([Type] IS NULL OR [Type] = N'Allow');

IF EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '02505540-99AA-5B6B-9CAD-C6D7BC4E8680')
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Record Access: Contract Template Modifications - Readable Rows', [Description] = N'Native RecordAccessGrant read filter for MJ_BizApps_Contracts: Contract Template Modifications.',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                ON [rag].[EntityID] = [rhc_p].[EntityID]
               AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag].[CanRead] = 1
              AND [uep].[UserID] = ''{{UserID}}''
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                ON [rag_b].[EntityID] = [rhc_p].[EntityID]
               AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '02505540-99AA-5B6B-9CAD-C6D7BC4E8680';
ELSE
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('02505540-99AA-5B6B-9CAD-C6D7BC4E8680', N'Record Access: Contract Template Modifications - Readable Rows', N'Native RecordAccessGrant read filter for MJ_BizApps_Contracts: Contract Template Modifications.', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                ON [rag].[EntityID] = [rhc_p].[EntityID]
               AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag].[CanRead] = 1
              AND [uep].[UserID] = ''{{UserID}}''
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                ON [rag_b].[EntityID] = [rhc_p].[EntityID]
               AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''B05A480F-F7C5-4D45-8EA3-C90E9A14F225''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '02505540-99AA-5B6B-9CAD-C6D7BC4E8680'
WHERE [EntityID] = 'B05A480F-F7C5-4D45-8EA3-C90E9A14F225'
  AND [RoleID] NOT IN (
      SELECT [ID] FROM [${mjSchema}].[Role]
      WHERE [Name] IN (N'Developer', N'Integration', N'System', N'Administrator')
  )
  AND ([Type] IS NULL OR [Type] = N'Allow');

IF EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '35BBF3D4-AC01-5580-B7CF-4B5A7685CB0D')
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'Record Access: Contract Orders - Readable Rows', [Description] = N'Native RecordAccessGrant read filter for MJ_BizApps_Contracts: Contract Orders.',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                ON [rag].[EntityID] = [rhc_p].[EntityID]
               AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag].[CanRead] = 1
              AND [uep].[UserID] = ''{{UserID}}''
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                ON [rag_b].[EntityID] = [rhc_p].[EntityID]
               AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '35BBF3D4-AC01-5580-B7CF-4B5A7685CB0D';
ELSE
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('35BBF3D4-AC01-5580-B7CF-4B5A7685CB0D', N'Record Access: Contract Orders - Readable Rows', N'Native RecordAccessGrant read filter for MJ_BizApps_Contracts: Contract Orders.', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                ON [rag].[EntityID] = [rhc_p].[EntityID]
               AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag].[CanRead] = 1
              AND [uep].[UserID] = ''{{UserID}}''
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [ContractID] IS NOT NULL
        AND     [ContractID] IN (
            SELECT [rhc_p].[DescendantUUID]
            FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
            INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                ON [rag_b].[EntityID] = [rhc_p].[EntityID]
               AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
            WHERE [rhc_p].[EntityID] = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''
              AND [rhc_p].[InheritanceScope] = N''Containment''
              AND [rhc_p].[Depth] > 0
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"ContractID\" IS NOT NULL\n        AND     \"ContractID\" IN (\n            SELECT rhc_p.\"DescendantUUID\"\n            FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n            INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n               AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n            WHERE rhc_p.\"EntityID\" = ''5DEB0B11-ED6C-48B3-9200-F4441396C5E2''\n              AND rhc_p.\"InheritanceScope\" = ''Containment''\n              AND rhc_p.\"Depth\" > 0\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = '35BBF3D4-AC01-5580-B7CF-4B5A7685CB0D'
WHERE [EntityID] = '5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D'
  AND [RoleID] NOT IN (
      SELECT [ID] FROM [${mjSchema}].[Role]
      WHERE [Name] IN (N'Developer', N'Integration', N'System', N'Administrator')
  )
  AND ([Type] IS NULL OR [Type] = N'Allow');

-- Atomic Flip: RecordAccessModel = 'RecordGrant' (strictly after backfill in same transaction)
UPDATE [${mjSchema}].[Entity]
SET [RecordAccessModel] = N'RecordGrant'
WHERE [ID] IN (
    '5DEB0B11-ED6C-48B3-9200-F4441396C5E2',
    'B05A480F-F7C5-4D45-8EA3-C90E9A14F225',
    '5CABAE2B-DDFA-4678-A147-CBD8D4B77A1D'
);

UPDATE [${mjSchema}].[Entity]
SET [HasContainmentClosure] = 1
WHERE [ID] IN ('5DEB0B11-ED6C-48B3-9200-F4441396C5E2');

COMMIT TRANSACTION;
GO
