-- Oracle questions and player answers feed the future-prediction game.

CREATE TABLE IF NOT EXISTS oracle_questions (
  id bigserial PRIMARY KEY,
  text text NOT NULL,
  category text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS oracle_questions_active_idx ON oracle_questions (active);

CREATE TABLE IF NOT EXISTS player_oracle_answers (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  question_id bigint NOT NULL REFERENCES oracle_questions(id) ON DELETE CASCADE,
  answer text NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, question_id)
);

CREATE INDEX IF NOT EXISTS player_oracle_answers_player_idx ON player_oracle_answers (player_id, question_id);

ALTER TABLE oracle_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_oracle_answers ENABLE ROW LEVEL SECURITY;
