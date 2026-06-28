-- P1 — LearningEvent contract (Graph 3 foundation)
-- Apply in Supabase SQL Editor after v2_learning_signals.sql
-- Field names are final — P3–P5 depend on this schema.

ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS course_id TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS target_type TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS target_id TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS score DOUBLE PRECISION;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS time_spent_sec INT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS attempts INT DEFAULT 1;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS hints_requested INT DEFAULT 0;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS self_reported_difficulty TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS self_reported_confidence TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS free_text_answer TEXT;

-- Backfill target_id from legacy concept_id where present
UPDATE learning_events
SET target_id = concept_id,
    target_type = COALESCE(target_type, 'concept')
WHERE target_id IS NULL AND concept_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_learning_events_user_course_created
  ON learning_events (user_id, course_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_learning_events_target_id
  ON learning_events (target_id);
