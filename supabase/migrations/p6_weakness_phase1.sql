-- P6 — Phase 1 chat weakness detection (deterministic signals only)
-- Apply in Supabase SQL Editor after p4_interpretation_layer.sql

-- turn_id links learning_events ↔ student_messages for the same chat turn
ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS turn_id TEXT;

ALTER TABLE student_messages ADD COLUMN IF NOT EXISTS turn_id TEXT;

CREATE INDEX IF NOT EXISTS idx_learning_events_turn_id
  ON learning_events (turn_id)
  WHERE turn_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_messages_turn_id
  ON student_messages (turn_id)
  WHERE turn_id IS NOT NULL;

-- Materialized weakness evidence — parallel to concept_mastery (not merged)
CREATE TABLE IF NOT EXISTS concept_weakness_evidence (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      TEXT NOT NULL,
  concept_id      TEXT NOT NULL,
  course_id       TEXT,
  weakness_score  DOUBLE PRECISION NOT NULL DEFAULT 0,
  evidence        JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, concept_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_weakness_evidence_student
  ON concept_weakness_evidence (student_id, course_id);

CREATE INDEX IF NOT EXISTS idx_weakness_evidence_concept
  ON concept_weakness_evidence (student_id, concept_id);

ALTER TABLE concept_weakness_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_concept_weakness_evidence" ON concept_weakness_evidence;
CREATE POLICY "service_role_concept_weakness_evidence"
  ON concept_weakness_evidence FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON concept_weakness_evidence TO service_role;
