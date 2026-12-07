
ALTER TABLE players ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE readings ADD COLUMN IF NOT EXISTS rarity text;
ALTER TABLE readings ADD COLUMN IF NOT EXISTS xp_awarded integer NOT NULL DEFAULT 0;
ALTER TABLE readings ADD COLUMN IF NOT EXISTS shards_awarded integer NOT NULL DEFAULT 0;
ALTER TABLE readings ADD COLUMN IF NOT EXISTS is_new boolean NOT NULL DEFAULT false;
ALTER TABLE readings ADD COLUMN IF NOT EXISTS season_id integer;

ALTER TABLE readings DROP CONSTRAINT IF EXISTS readings_source_check;
ALTER TABLE readings ADD CONSTRAINT readings_source_check
  CHECK (source IN ('scan', 'fallback', 'daily', 'camera', 'fate'));

ALTER TABLE feedback ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new';
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS admin_note text;
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS updated_at timestamptz;

ALTER TABLE achievements ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT '✦';
ALTER TABLE achievements ADD COLUMN IF NOT EXISTS metric text NOT NULL DEFAULT '';
ALTER TABLE achievements ADD COLUMN IF NOT EXISTS target integer NOT NULL DEFAULT 1;
ALTER TABLE achievements ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS player_accounts (
  player_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  email text NOT NULL,
  normalized_email text NOT NULL,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS player_accounts_normalized_email_idx
  ON player_accounts (normalized_email);

CREATE TABLE IF NOT EXISTS player_sessions (
  id uuid PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  user_agent text
);

CREATE UNIQUE INDEX IF NOT EXISTS player_sessions_token_hash_idx ON player_sessions (token_hash);
CREATE INDEX IF NOT EXISTS player_sessions_player_expiry_idx ON player_sessions (player_id, expires_at);

CREATE TABLE IF NOT EXISTS player_progress (
  player_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  xp bigint NOT NULL DEFAULT 0 CHECK (xp >= 0),
  shards integer NOT NULL DEFAULT 0 CHECK (shards >= 0),
  favor integer NOT NULL DEFAULT 50 CHECK (favor BETWEEN 0 AND 100),
  reading_streak integer NOT NULL DEFAULT 0 CHECK (reading_streak >= 0),
  last_read_date date,
  reading_count integer NOT NULL DEFAULT 0 CHECK (reading_count >= 0),
  camera_count integer NOT NULL DEFAULT 0 CHECK (camera_count >= 0),
  accept_count integer NOT NULL DEFAULT 0 CHECK (accept_count >= 0),
  argue_count integer NOT NULL DEFAULT 0 CHECK (argue_count >= 0),
  reroll_count integer NOT NULL DEFAULT 0 CHECK (reroll_count >= 0),
  golden_reroll_count integer NOT NULL DEFAULT 0 CHECK (golden_reroll_count >= 0),
  new_fortune_count integer NOT NULL DEFAULT 0 CHECK (new_fortune_count >= 0),
  daily_count integer NOT NULL DEFAULT 0 CHECK (daily_count >= 0),
  share_count integer NOT NULL DEFAULT 0 CHECK (share_count >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS player_quests (
  id bigserial PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  quest_date date NOT NULL,
  quest_key text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  target integer NOT NULL DEFAULT 1 CHECK (target > 0),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  shards integer NOT NULL DEFAULT 0 CHECK (shards >= 0),
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS player_quests_unique_idx
  ON player_quests (player_id, quest_date, quest_key);

CREATE TABLE IF NOT EXISTS player_favorites (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  fortune_id bigint NOT NULL REFERENCES fortunes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, fortune_id)
);

ALTER TABLE player_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_favorites ENABLE ROW LEVEL SECURITY;

INSERT INTO player_progress (
  player_id, xp, shards, favor, reading_streak, last_read_date,
  reading_count, camera_count, accept_count, argue_count, reroll_count,
  golden_reroll_count, new_fortune_count, daily_count, share_count, best_streak, updated_at
)
SELECT
  p.id,
  0,
  0,
  50,
  0,
  max(r.created_at)::date,
  count(r.id)::integer,
  0,
  count(*) FILTER (WHERE r.rating = 'accept')::integer,
  count(*) FILTER (WHERE r.rating = 'argue')::integer,
  count(*) FILTER (WHERE r.rating = 'reroll')::integer,
  0,
  count(DISTINCT r.fortune_id)::integer,
  count(*) FILTER (WHERE r.source = 'daily')::integer,
  0,
  p.daily_streak,
  now()
FROM players p
LEFT JOIN readings r ON r.player_id = p.id
GROUP BY p.id
ON CONFLICT (player_id) DO NOTHING;

UPDATE achievements SET icon = '✋', metric = 'readings', target = 1, sort_order = 10 WHERE id = 'first_reading';
UPDATE achievements SET icon = '⚡', metric = 'argues', target = 5, sort_order = 20 WHERE id = 'argue_five';
UPDATE achievements SET icon = '♡', metric = 'accepts', target = 5, sort_order = 30 WHERE id = 'accept_five';
UPDATE achievements SET icon = '↔', metric = 'category:wide', target = 1, sort_order = 40 WHERE id = 'collect_wide';
UPDATE achievements SET icon = '☝', metric = 'category:thumb', target = 1, sort_order = 50 WHERE id = 'collect_thumb';
UPDATE achievements SET icon = '✊', metric = 'category:fist', target = 1, sort_order = 60 WHERE id = 'collect_fist';
UPDATE achievements SET icon = '·', metric = 'category:small', target = 1, sort_order = 70 WHERE id = 'collect_small';
UPDATE achievements SET icon = '⚖', metric = 'category:balanced', target = 1, sort_order = 80 WHERE id = 'collect_balanced';
UPDATE achievements SET icon = '☀', metric = 'daily', target = 1, sort_order = 90 WHERE id = 'first_daily';
UPDATE achievements SET icon = '🔥', metric = 'dailyStreak', target = 7, sort_order = 100 WHERE id = 'streak_seven';
UPDATE achievements SET icon = '↻', metric = 'rerolls', target = 5, sort_order = 110 WHERE id = 'reroll_five';

INSERT INTO achievements (id, name, description, icon, metric, target, sort_order) VALUES
  ('golden_first', 'Gilded Grip', 'Spend fate shards on a golden reroll.', '✦', 'goldenRerolls', 1, 120),
  ('collector_ten', 'Cabinet of Curiosities', 'Collect ten distinct fortunes.', '▣', 'collected', 10, 130),
  ('collector_twentyfive', 'Archivist of Doom', 'Collect twenty-five distinct fortunes.', '▤', 'collected', 25, 140),
  ('share_first', 'Bad News Travels', 'Make your first share card.', '↗', 'shares', 1, 150),
  ('level_ten', 'Double Digits', 'Reach level ten.', '✧', 'level', 10, 160)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  metric = EXCLUDED.metric,
  target = EXCLUDED.target,
  sort_order = EXCLUDED.sort_order;

CREATE INDEX IF NOT EXISTS readings_player_rarity_idx ON readings (player_id, rarity);
CREATE INDEX IF NOT EXISTS feedback_status_created_idx ON feedback (status, created_at DESC);
