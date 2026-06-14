-- Kapsul v2 Phase 1 — agent interactions + SM-2 concept reviews
-- Run in Supabase SQL Editor (or: psql $DATABASE_URL -f supabase/migrations/v2_phase1.sql)

CREATE TABLE IF NOT EXISTS agent_interactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      TEXT,
  agent_mode      TEXT,
  concept_id      TEXT,
  input_text      TEXT,
  output_text     TEXT,
  socratic_depth  INT DEFAULT 0,
  metacog_phase   TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_interactions_session
  ON agent_interactions(session_id);

CREATE TABLE IF NOT EXISTS concept_reviews (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      TEXT NOT NULL,
  concept_id      TEXT NOT NULL,
  quality         INT,
  easiness        FLOAT DEFAULT 2.5,
  interval_days   INT DEFAULT 1,
  repetitions     INT DEFAULT 0,
  next_review_at  TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (session_id, concept_id)
);

CREATE INDEX IF NOT EXISTS idx_concept_reviews_next
  ON concept_reviews(session_id, next_review_at);

ALTER TABLE agent_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE concept_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_agent_interactions" ON agent_interactions;
CREATE POLICY "service_role_all_agent_interactions"
  ON agent_interactions FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_concept_reviews" ON concept_reviews;
CREATE POLICY "service_role_all_concept_reviews"
  ON concept_reviews FOR ALL TO service_role
  USING (true) WITH CHECK (true);

GRANT ALL ON public.agent_interactions TO service_role;
GRANT ALL ON public.concept_reviews TO service_role;
