-- =============================================================================
-- Contract.NonRenewalOutcome: seed the 0/1 value list derived from its CHECK
-- =============================================================================
-- Issue #211. V202611031700 turned Contract.NonRenewalOutcome into a stored
-- column with CK_Contract_NonRenewalOutcome CHECK ([NonRenewalOutcome] IN (0, 1)),
-- and its CodeGen tail refreshed EntityField via spUpdateExistingEntityFieldsFromSchema
-- without emitting the EntityFieldValue rows or setting ValueListType = 'List'.
-- Because EntityField.ID is minted per host during that refresh, any later
-- CodeGen run captures these rows keyed by a host-specific EntityFieldID that
-- fails its foreign key on clean replays.
--
-- Resolve EntityFieldID dynamically by entity name and field name so every host
-- updates its own EntityField row, and skip values that already exist for that
-- field (for dev databases where CodeGen already created them under other IDs).
-- =============================================================================

INSERT INTO [${mjSchema}].[EntityFieldValue]
    ([ID], [EntityFieldID], [Sequence], [Value], [Code], [__mj_CreatedAt], [__mj_UpdatedAt])
SELECT
    '81ec2c7e-1bda-4103-84f7-217484545214',
    ef.[ID],
    1,
    N'0',
    N'0',
    GETUTCDATE(),
    GETUTCDATE()
FROM [${mjSchema}].[EntityField] ef
INNER JOIN [${mjSchema}].[Entity] e
    ON e.[ID] = ef.[EntityID]
WHERE e.[Name] = N'MJ_BizApps_Contracts: Contracts'
  AND ef.[Name] = N'NonRenewalOutcome'
  AND NOT EXISTS (
      SELECT 1
      FROM [${mjSchema}].[EntityFieldValue] existing
      WHERE existing.[EntityFieldID] = ef.[ID]
        AND existing.[Value] = N'0'
  );

INSERT INTO [${mjSchema}].[EntityFieldValue]
    ([ID], [EntityFieldID], [Sequence], [Value], [Code], [__mj_CreatedAt], [__mj_UpdatedAt])
SELECT
    '9a301aaf-b206-4160-a68e-005f927996b4',
    ef.[ID],
    2,
    N'1',
    N'1',
    GETUTCDATE(),
    GETUTCDATE()
FROM [${mjSchema}].[EntityField] ef
INNER JOIN [${mjSchema}].[Entity] e
    ON e.[ID] = ef.[EntityID]
WHERE e.[Name] = N'MJ_BizApps_Contracts: Contracts'
  AND ef.[Name] = N'NonRenewalOutcome'
  AND NOT EXISTS (
      SELECT 1
      FROM [${mjSchema}].[EntityFieldValue] existing
      WHERE existing.[EntityFieldID] = ef.[ID]
        AND existing.[Value] = N'1'
  );

UPDATE [${mjSchema}].[EntityField]
SET [ValueListType] = N'List'
WHERE [EntityID] = (
    SELECT [ID]
    FROM [${mjSchema}].[Entity]
    WHERE [Name] = N'MJ_BizApps_Contracts: Contracts'
)
  AND [Name] = N'NonRenewalOutcome';
