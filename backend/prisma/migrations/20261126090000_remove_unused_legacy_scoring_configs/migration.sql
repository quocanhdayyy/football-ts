-- Retired configurations are removable only when inactive and unused.
-- Preserve every configuration referenced by a historical MatchResult.
DELETE FROM "scoring_configs" AS config
WHERE NOT config."is_active"
  AND (config."parameters"->>'engineVersion') IS DISTINCT FROM 'matching-v3.0.0'
  AND NOT EXISTS (
    SELECT 1 FROM "match_results" AS result
    WHERE result."config_id" = config."id"
  );
