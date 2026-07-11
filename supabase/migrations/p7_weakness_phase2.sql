-- P7 — Phase 2 LLM-judged weakness turn signals (guarded, per-turn ledger)
-- Apply after p6_weakness_phase1.sql

CREATE TABLE IF NOT EXISTS weakness_turn_signals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           TEXT NOT NULL,
  student_id        TEXT NOT NULL,
  concept_id        TEXT NOT NULL,
  course_id         TEXT,
  session_id        TEXT,
  turn_id           TEXT,
  event_id          TEXT,
  signal_type       TEXT NOT NULL,
  weight            DOUBLE PRECISION NOT NULL,
  trigger_phrase    TEXT NOT NULL,
  classifier_reason TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weakness_turn_signals_concept
  ON weakness_turn_signals (student_id, concept_id, course_id, created_at);

CREATE INDEX IF NOT EXISTS idx_weakness_turn_signals_turn
  ON weakness_turn_signals (turn_id)
  WHERE turn_id IS NOT NULL;

ALTER TABLE weakness_turn_signals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_weakness_turn_signals" ON weakness_turn_signals;
CREATE POLICY "service_role_weakness_turn_signals"
  ON weakness_turn_signals FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON weakness_turn_signals TO service_role;
