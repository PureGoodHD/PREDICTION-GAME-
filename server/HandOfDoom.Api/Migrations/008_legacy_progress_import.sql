ALTER TABLE players
  ADD COLUMN IF NOT EXISTS legacy_progress_imported boolean NOT NULL DEFAULT false;
