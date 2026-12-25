-- @mj-pg-provenance: split-bake v1 source=V202612252225__v7.1.x__NonRenewalOutcome_value_list.sql source-sha256=7381b3b3aa9cbad84034ef35d5e9c4cd479141124d5719cf4d1049614ae6421e mode=baked
-- =============================================================================
-- PostgreSQL counterpart of V202612252225__v7.1.x__NonRenewalOutcome_value_list.sql
-- Contract.NonRenewalOutcome: seed the 0/1 value list derived from its CHECK
-- =============================================================================
-- Issue #211. Resolves EntityFieldID dynamically by entity name and field name
-- so every PostgreSQL host updates its own EntityField row, skipping values
-- that already exist for that field.
-- =============================================================================

INSERT INTO "__mj"."EntityFieldValue"
    ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
SELECT
    '81ec2c7e-1bda-4103-84f7-217484545214'::uuid,
    ef."ID",
    1,
    '0',
    '0',
    NOW(),
    NOW()
FROM "__mj"."EntityField" ef
INNER JOIN "__mj"."Entity" e
    ON e."ID" = ef."EntityID"
WHERE e."Name" = 'MJ_BizApps_Contracts: Contracts'
  AND ef."Name" = 'NonRenewalOutcome'
  AND NOT EXISTS (
      SELECT 1
      FROM "__mj"."EntityFieldValue" existing
      WHERE existing."EntityFieldID" = ef."ID"
        AND existing."Value" = '0'
  );

INSERT INTO "__mj"."EntityFieldValue"
    ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
SELECT
    '9a301aaf-b206-4160-a68e-005f927996b4'::uuid,
    ef."ID",
    2,
    '1',
    '1',
    NOW(),
    NOW()
FROM "__mj"."EntityField" ef
INNER JOIN "__mj"."Entity" e
    ON e."ID" = ef."EntityID"
WHERE e."Name" = 'MJ_BizApps_Contracts: Contracts'
  AND ef."Name" = 'NonRenewalOutcome'
  AND NOT EXISTS (
      SELECT 1
      FROM "__mj"."EntityFieldValue" existing
      WHERE existing."EntityFieldID" = ef."ID"
        AND existing."Value" = '1'
  );

UPDATE "__mj"."EntityField"
SET "ValueListType" = 'List'
WHERE "EntityID" = (
    SELECT "ID"
    FROM "__mj"."Entity"
    WHERE "Name" = 'MJ_BizApps_Contracts: Contracts'
)
  AND "Name" = 'NonRenewalOutcome';
