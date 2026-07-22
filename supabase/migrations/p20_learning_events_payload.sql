-- Fiche pédagogique — structured event payload column (Wave 1.2)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS
  payload jsonb DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_learning_events_payload_gin
  ON learning_events USING gin (payload);
