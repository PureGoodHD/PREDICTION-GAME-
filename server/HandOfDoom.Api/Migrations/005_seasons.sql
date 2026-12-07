
CREATE TABLE IF NOT EXISTS seasons (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

INSERT INTO seasons (key, name, starts_at, ends_at, is_active)
VALUES ('2026-q4', 'Season of the Long Night', '2026-10-01T00:00:00Z', '2027-01-01T00:00:00Z', true)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS player_season_stats (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  season_id integer NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  points bigint NOT NULL DEFAULT 0 CHECK (points >= 0),
  readings integer NOT NULL DEFAULT 0 CHECK (readings >= 0),
  discoveries integer NOT NULL DEFAULT 0 CHECK (discoveries >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  rare_plus_count integer NOT NULL DEFAULT 0 CHECK (rare_plus_count >= 0),
  mythic_count integer NOT NULL DEFAULT 0 CHECK (mythic_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, season_id)
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'readings_season_fk') THEN
    ALTER TABLE readings
      ADD CONSTRAINT readings_season_fk FOREIGN KEY (season_id) REFERENCES seasons(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS readings_season_idx ON readings (season_id);
CREATE INDEX IF NOT EXISTS player_season_stats_leaderboard_idx ON player_season_stats (season_id, points DESC);

ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_season_stats ENABLE ROW LEVEL SECURITY;

INSERT INTO player_season_stats (
  player_id, season_id, points, readings, discoveries, best_streak, rare_plus_count, mythic_count, updated_at
)
SELECT
  r.player_id,
  s.id,
  coalesce(sum(r.xp_awarded), 0),
  count(*)::integer,
  count(*) FILTER (WHERE r.is_new)::integer,
  0,
  count(*) FILTER (WHERE r.rarity IN ('rare', 'epic', 'mythic'))::integer,
  count(*) FILTER (WHERE r.rarity = 'mythic')::integer,
  now()
FROM readings r
JOIN seasons s ON r.created_at >= s.starts_at AND r.created_at < s.ends_at
GROUP BY r.player_id, s.id
ON CONFLICT (player_id, season_id) DO NOTHING;
