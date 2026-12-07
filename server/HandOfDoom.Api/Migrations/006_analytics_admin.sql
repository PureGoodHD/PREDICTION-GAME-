
CREATE TABLE IF NOT EXISTS analytics_events (
  id bigserial PRIMARY KEY,
  player_id uuid REFERENCES players(id) ON DELETE SET NULL,
  name text NOT NULL,
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  properties jsonb NOT NULL DEFAULT '{}',
  session_id text
);

CREATE INDEX IF NOT EXISTS analytics_events_name_time_idx ON analytics_events (name, occurred_at DESC);
CREATE INDEX IF NOT EXISTS analytics_events_player_time_idx ON analytics_events (player_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS global_omens (
  id bigserial PRIMARY KEY,
  title text NOT NULL,
  message text NOT NULL,
  kind text NOT NULL DEFAULT 'omen' CHECK (kind IN ('omen', 'season', 'event', 'maintenance')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS global_omens_active_idx ON global_omens (active, starts_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id bigserial PRIMARY KEY,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx ON admin_audit_log (created_at DESC);

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_omens ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

INSERT INTO global_omens (title, message, kind, starts_at, ends_at, active)
VALUES (
  'The oracle has noticed you',
  'Every palm leaves a mark. Read a fortune today and the ledger will remember it.',
  'omen',
  now(),
  now() + interval '30 days',
  true
)
ON CONFLICT DO NOTHING;
