-- ================================================================
-- Kapsul v2 Phase 2 — Cognitive Intelligence Schema
-- Run in Supabase SQL Editor
-- ================================================================

CREATE TABLE IF NOT EXISTS cognitive_load_log (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          TEXT NOT NULL,
  student_id          TEXT,
  concept_id          TEXT,
  response_time_ms    INT,
  message_length      INT,
  error_count         INT DEFAULT 0,
  retry_count         INT DEFAULT 0,
  abandoned           BOOLEAN DEFAULT false,
  intrinsic_load      FLOAT,
  extraneous_load     FLOAT,
  germane_load        FLOAT,
  total_load_score    FLOAT,
  agent_mode          TEXT,
  session_duration_s  INT,
  messages_in_session INT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zpd_calibration (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          TEXT NOT NULL,
  student_id          TEXT,
  concept_id          TEXT NOT NULL,
  session_1_score     FLOAT,
  session_2_score     FLOAT,
  session_3_score     FLOAT,
  rolling_avg         FLOAT,
  zpd_zone            TEXT,
  recommended_agent   TEXT,
  difficulty_delta    FLOAT,
  total_attempts      INT DEFAULT 0,
  total_successes     INT DEFAULT 0,
  last_updated        TIMESTAMPTZ DEFAULT NOW(),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(session_id, concept_id)
);

CREATE TABLE IF NOT EXISTS engagement_signals (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          TEXT NOT NULL,
  student_id          TEXT,
  signal_type         TEXT NOT NULL,
  signal_strength     FLOAT,
  context_data        JSONB DEFAULT '{}',
  engagement_score    FLOAT,
  frustration_score   FLOAT,
  intervention        TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_cognitive_profile (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id            TEXT UNIQUE NOT NULL,
  preferred_agent       TEXT DEFAULT 'explication',
  avg_response_time_ms  INT DEFAULT 5000,
  typical_session_min   INT DEFAULT 20,
  overload_threshold    FLOAT DEFAULT 0.75,
  optimal_load_range_lo FLOAT DEFAULT 0.40,
  optimal_load_range_hi FLOAT DEFAULT 0.65,
  best_time_of_day      TEXT,
  avg_mastery_rate      FLOAT DEFAULT 0.5,
  concepts_mastered     INT DEFAULT 0,
  total_study_hours     FLOAT DEFAULT 0,
  avg_engagement_score  FLOAT DEFAULT 0.7,
  dropout_risk          FLOAT DEFAULT 0.1,
  updated_at            TIMESTAMPTZ DEFAULT NOW(),
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cognitive_load_session
  ON cognitive_load_log (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_zpd_session_concept
  ON zpd_calibration (session_id, concept_id);

CREATE INDEX IF NOT EXISTS idx_engagement_session
  ON engagement_signals (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cognitive_profile_student
  ON student_cognitive_profile (student_id);

ALTER TABLE cognitive_load_log        ENABLE ROW LEVEL SECURITY;
ALTER TABLE zpd_calibration           ENABLE ROW LEVEL SECURITY;
ALTER TABLE engagement_signals        ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_cognitive_profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_cognitive_load_log" ON cognitive_load_log;
CREATE POLICY "service_role_cognitive_load_log"
  ON cognitive_load_log FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_zpd" ON zpd_calibration;
CREATE POLICY "service_role_zpd"
  ON zpd_calibration FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_engagement" ON engagement_signals;
CREATE POLICY "service_role_engagement"
  ON engagement_signals FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_cognitive_profile" ON student_cognitive_profile;
CREATE POLICY "service_role_cognitive_profile"
  ON student_cognitive_profile FOR ALL TO service_role
  USING (true) WITH CHECK (true);

GRANT ALL ON cognitive_load_log        TO service_role;
GRANT ALL ON zpd_calibration           TO service_role;
GRANT ALL ON engagement_signals        TO service_role;
GRANT ALL ON student_cognitive_profile TO service_role;

-- Verify
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN (
  'cognitive_load_log', 'zpd_calibration',
  'engagement_signals', 'student_cognitive_profile'
);
