CREATE TABLE players (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  mature_confirmed boolean NOT NULL DEFAULT false,
  mature_confirmed_at timestamptz,
  mature_enabled boolean NOT NULL DEFAULT false,
  daily_streak integer NOT NULL DEFAULT 0 CHECK (daily_streak >= 0),
  last_daily_date date
);

CREATE TABLE fortunes (
  id bigserial PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('wide', 'thumb', 'fist', 'small', 'balanced')),
  tags text[] NOT NULL DEFAULT '{}',
  pack text NOT NULL,
  weight integer NOT NULL DEFAULT 1 CHECK (weight > 0),
  active boolean NOT NULL DEFAULT true,
  opening text NOT NULL,
  finger_lines jsonb NOT NULL,
  closing text NOT NULL,
  mature boolean NOT NULL DEFAULT false,
  CHECK ((mature = false AND pack = 'default') OR (mature = true AND pack = 'after_dark'))
);

CREATE TABLE readings (
  id bigserial PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  fortune_id bigint NOT NULL REFERENCES fortunes(id) ON DELETE CASCADE,
  features jsonb NOT NULL,
  source text NOT NULL DEFAULT 'scan' CHECK (source IN ('scan', 'fallback', 'daily')),
  rating text CHECK (rating IN ('accept', 'argue', 'reroll')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fortune_stats (
  fortune_id bigint PRIMARY KEY REFERENCES fortunes(id) ON DELETE CASCADE,
  accept_count bigint NOT NULL DEFAULT 0 CHECK (accept_count >= 0),
  argue_count bigint NOT NULL DEFAULT 0 CHECK (argue_count >= 0),
  reroll_count bigint NOT NULL DEFAULT 0 CHECK (reroll_count >= 0)
);

CREATE TABLE achievements (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL
);

CREATE TABLE player_achievements (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, achievement_id)
);

CREATE TABLE daily_readings (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  reading_date date NOT NULL,
  reading_id bigint NOT NULL REFERENCES readings(id) ON DELETE CASCADE,
  PRIMARY KEY (player_id, reading_date)
);

CREATE TABLE feedback (
  id bigserial PRIMARY KEY,
  player_id uuid REFERENCES players(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bug', 'fortune', 'other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 1200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fortunes_mature_idx ON fortunes (mature);
CREATE INDEX fortunes_active_category_mature_idx ON fortunes (active, category, mature);
CREATE INDEX readings_player_fortune_idx ON readings (player_id, fortune_id);
CREATE INDEX readings_player_created_idx ON readings (player_id, created_at DESC);
CREATE INDEX readings_fortune_idx ON readings (fortune_id);
CREATE INDEX daily_readings_date_idx ON daily_readings (reading_date DESC);
CREATE INDEX feedback_created_idx ON feedback (created_at DESC);

ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE fortunes ENABLE ROW LEVEL SECURITY;
ALTER TABLE readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE fortune_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
