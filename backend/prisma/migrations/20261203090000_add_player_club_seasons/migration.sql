CREATE TABLE "player_club_seasons" (
    "player_id" INTEGER NOT NULL,
    "club_id" INTEGER NOT NULL,
    "season" VARCHAR(20) NOT NULL,
    CONSTRAINT "player_club_seasons_pkey" PRIMARY KEY ("player_id","club_id","season")
);

CREATE INDEX "player_club_seasons_club_id_season_idx" ON "player_club_seasons"("club_id","season");

ALTER TABLE "player_club_seasons" ADD CONSTRAINT "player_club_seasons_player_id_fkey"
    FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "player_club_seasons" ADD CONSTRAINT "player_club_seasons_club_id_fkey"
    FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing imports preserved the observed season clubs in each Player CREATE audit record.
-- Backfill those rows so the new filter works without reimporting player profiles.
INSERT INTO "player_club_seasons" ("player_id", "club_id", "season")
SELECT DISTINCT a."entity_id", c."id", '2025/2026'
FROM "audit_logs" a
JOIN "players" p ON p."id" = a."entity_id"
JOIN "player_stats" s ON s."player_id" = p."id" AND s."season" = '2025/2026'
CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE WHEN jsonb_typeof(a."new_value" #> '{provenance,clubsDuringSeason}') = 'array'
         THEN a."new_value" #> '{provenance,clubsDuringSeason}'
         ELSE '[]'::jsonb END
) AS membership("transfermarkt_club_id")
JOIN "clubs" c ON c."transfermarkt_id"::text = membership."transfermarkt_club_id"
WHERE a."entity_type" = 'Player' AND a."action" = 'CREATE'
ON CONFLICT DO NOTHING;
