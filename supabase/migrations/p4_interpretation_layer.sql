-- P4 — Interpretation layer + per-student mastery uncertainty
-- Apply in Supabase SQL Editor after p1_learning_events_contract.sql

ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS classification TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS graph_source TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS tutor_mode TEXT;
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS seconds_since_last_touch INT;

ALTER TABLE concept_mastery ADD COLUMN IF NOT EXISTS uncertainty FLOAT DEFAULT 1.0;
ALTER TABLE concept_mastery ADD COLUMN IF NOT EXISTS event_count INT DEFAULT 0;
ALTER TABLE concept_mastery ADD COLUMN IF NOT EXISTS course_id TEXT;

CREATE INDEX IF NOT EXISTS idx_concept_mastery_student_concept
  ON concept_mastery (student_id, concept_id)
  WHERE student_id IS NOT NULL AND concept_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_learning_events_classification
  ON learning_events (user_id, classification, created_at DESC);
