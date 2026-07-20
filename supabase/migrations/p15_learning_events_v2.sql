-- Analytics pilot — LearningEvent v2 contract fields (Phase 1.1)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS event_type TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS schema_version TEXT DEFAULT '2.0';
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS task_id TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS guidance_level INT
  CHECK (guidance_level IS NULL OR (guidance_level >= 0 AND guidance_level <= 5));
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS ingested_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS self_reported_effort INT
  CHECK (self_reported_effort IS NULL OR (self_reported_effort >= 1 AND self_reported_effort <= 7));

CREATE INDEX IF NOT EXISTS idx_learning_events_event_type
  ON learning_events (event_type, created_at DESC);
