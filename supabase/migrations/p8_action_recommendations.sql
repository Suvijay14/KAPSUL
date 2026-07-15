-- P8 — Guided Learning Actions: action_recommendations log
-- Apply after p7_weakness_phase2.sql
-- learning_events already exists; this table logs per-turn recommendations only.
-- Mastery writes remain gated in application code (require learning_events id).

CREATE TABLE IF NOT EXISTS action_recommendations (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 TEXT NOT NULL,
  concept_id              TEXT,
  turn_id                 TEXT,
  recommended_action      TEXT NOT NULL
    CHECK (recommended_action IN ('understand', 'apply', 'test', 'memorize', 'continue')),
  rationale_text          TEXT,
  estimated_time_minutes  INT,
  prompt_text             TEXT,
  generated_by            TEXT NOT NULL DEFAULT 'rule_engine'
    CHECK (generated_by IN ('rule_engine', 'llm', 'default_fallback')),
  shown_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  selected_at             TIMESTAMPTZ,
  resulting_prompt_text   TEXT,
  reason_code             TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_action_recommendations_user
  ON action_recommendations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_action_recommendations_turn
  ON action_recommendations (turn_id)
  WHERE turn_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_action_recommendations_concept
  ON action_recommendations (user_id, concept_id, created_at DESC)
  WHERE concept_id IS NOT NULL;

ALTER TABLE action_recommendations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_action_recommendations" ON action_recommendations;
CREATE POLICY "service_role_action_recommendations"
  ON action_recommendations FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON action_recommendations TO service_role;
