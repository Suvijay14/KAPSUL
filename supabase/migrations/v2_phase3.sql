-- ================================================================
-- Kapsul v2 Phase 3 — Port + Live Analytics + Cognitive Profile
-- Run in Supabase SQL Editor
-- ================================================================

-- 1. Add v2 columns to existing messages table
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS agent_mode       TEXT DEFAULT 'explication',
  ADD COLUMN IF NOT EXISTS quality_score    INT,
  ADD COLUMN IF NOT EXISTS response_time_ms INT,
  ADD COLUMN IF NOT EXISTS cognitive_load   FLOAT,
  ADD COLUMN IF NOT EXISTS load_zone        TEXT,
  ADD COLUMN IF NOT EXISTS zpd_zone         TEXT,
  ADD COLUMN IF NOT EXISTS engagement_score FLOAT,
  ADD COLUMN IF NOT EXISTS emotion          TEXT,
  ADD COLUMN IF NOT EXISTS decision_source  TEXT,
  ADD COLUMN IF NOT EXISTS agent_version    TEXT DEFAULT 'v1';

-- 2. Add v2 columns to existing sessions table
ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS avg_load_score      FLOAT,
  ADD COLUMN IF NOT EXISTS avg_engagement      FLOAT,
  ADD COLUMN IF NOT EXISTS dominant_emotion    TEXT,
  ADD COLUMN IF NOT EXISTS dominant_zpd_zone   TEXT,
  ADD COLUMN IF NOT EXISTS mode_distribution   JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cognitive_summary   JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS v2_enabled          BOOLEAN DEFAULT false;

-- 3. Extend Phase 1/2 tables for profile writer + analytics
ALTER TABLE agent_interactions
  ADD COLUMN IF NOT EXISTS student_id   TEXT,
  ADD COLUMN IF NOT EXISTS quality_score INT;

ALTER TABLE cognitive_load_log
  ADD COLUMN IF NOT EXISTS load_zone TEXT;

-- concept_mastery may already exist (legacy schema) — extend it for v2
CREATE TABLE IF NOT EXISTS concept_mastery (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE concept_mastery
  ADD COLUMN IF NOT EXISTS student_id    TEXT,
  ADD COLUMN IF NOT EXISTS concept_id    TEXT,
  ADD COLUMN IF NOT EXISTS mastery_score FLOAT DEFAULT 0.5,
  ADD COLUMN IF NOT EXISTS updated_at    TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_concept_mastery_session
  ON concept_mastery (session_id)
  WHERE concept_id IS NOT NULL;

-- 4. Cognitive profile writer — p_student_id maps to sessions.user_id
CREATE OR REPLACE FUNCTION update_student_cognitive_profile(
  p_student_id TEXT
)
RETURNS void AS $$
DECLARE
  v_avg_load        FLOAT;
  v_avg_engagement  FLOAT;
  v_preferred_agent TEXT;
  v_concepts_done   INT;
  v_study_hours     FLOAT;
  v_dropout_risk    FLOAT;
  v_avg_mastery     FLOAT;
BEGIN
  SELECT AVG(total_load_score)
  INTO v_avg_load
  FROM (
    SELECT total_load_score
    FROM cognitive_load_log
    WHERE session_id IN (
      SELECT id::TEXT FROM sessions WHERE user_id = p_student_id
    )
    ORDER BY created_at DESC
    LIMIT 30
  ) recent_load;

  SELECT AVG(engagement_score)
  INTO v_avg_engagement
  FROM engagement_signals
  WHERE session_id IN (
    SELECT id::TEXT FROM sessions WHERE user_id = p_student_id
  );

  SELECT agent_mode
  INTO v_preferred_agent
  FROM agent_interactions
  WHERE session_id IN (
    SELECT id::TEXT FROM sessions WHERE user_id = p_student_id
  )
  GROUP BY agent_mode
  ORDER BY COUNT(*) DESC
  LIMIT 1;

  SELECT COUNT(*)
  INTO v_concepts_done
  FROM concept_mastery
  WHERE session_id IN (
    SELECT id::TEXT FROM sessions WHERE user_id = p_student_id
  )
  AND COALESCE(mastery_score, 0.5) >= 0.75;

  SELECT COALESCE(
    SUM(EXTRACT(EPOCH FROM (updated_at - created_at)) / 3600),
    0
  )
  INTO v_study_hours
  FROM sessions
  WHERE user_id = p_student_id;

  SELECT COALESCE(AVG(mastery_score), 0.5)
  INTO v_avg_mastery
  FROM concept_mastery
  WHERE session_id IN (
    SELECT id::TEXT FROM sessions WHERE user_id = p_student_id
  )
  AND mastery_score IS NOT NULL;

  v_dropout_risk := LEAST(1.0, GREATEST(0.0,
    (1.0 - COALESCE(v_avg_engagement, 0.7)) * 0.5 +
    (1.0 - v_avg_mastery) * 0.3 +
    COALESCE(v_avg_load, 0.5) * 0.2
  ));

  INSERT INTO student_cognitive_profile (
    student_id,
    preferred_agent,
    avg_mastery_rate,
    concepts_mastered,
    total_study_hours,
    avg_engagement_score,
    dropout_risk,
    overload_threshold,
    optimal_load_range_lo,
    optimal_load_range_hi,
    updated_at
  ) VALUES (
    p_student_id,
    COALESCE(v_preferred_agent, 'explication'),
    COALESCE(v_avg_mastery, 0.5),
    COALESCE(v_concepts_done, 0),
    COALESCE(v_study_hours, 0),
    COALESCE(v_avg_engagement, 0.7),
    COALESCE(v_dropout_risk, 0.1),
    0.75,
    0.40,
    0.65,
    NOW()
  )
  ON CONFLICT (student_id) DO UPDATE SET
    preferred_agent      = EXCLUDED.preferred_agent,
    avg_mastery_rate     = EXCLUDED.avg_mastery_rate,
    concepts_mastered    = EXCLUDED.concepts_mastered,
    total_study_hours    = EXCLUDED.total_study_hours,
    avg_engagement_score = EXCLUDED.avg_engagement_score,
    dropout_risk         = EXCLUDED.dropout_risk,
    updated_at           = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Analytics aggregation view
CREATE OR REPLACE VIEW v_cognitive_analytics AS
SELECT
  (SELECT COUNT(*) FROM zpd_calibration WHERE zpd_zone = 'comfort')     AS zpd_comfort_count,
  (SELECT COUNT(*) FROM zpd_calibration WHERE zpd_zone = 'zpd')         AS zpd_optimal_count,
  (SELECT COUNT(*) FROM zpd_calibration WHERE zpd_zone = 'frustration') AS zpd_frustration_count,
  (SELECT AVG(intrinsic_load)  FROM cognitive_load_log) AS avg_intrinsic_load,
  (SELECT AVG(extraneous_load) FROM cognitive_load_log) AS avg_extraneous_load,
  (SELECT AVG(germane_load)    FROM cognitive_load_log) AS avg_germane_load,
  (SELECT AVG(total_load_score)FROM cognitive_load_log) AS avg_total_load,
  (SELECT COUNT(*) FROM engagement_signals WHERE signal_type LIKE '%deep_engagement%') AS deep_engagement_count,
  (SELECT COUNT(*) FROM engagement_signals WHERE signal_type LIKE '%abandon%')         AS abandon_count,
  (SELECT COUNT(*) FROM engagement_signals WHERE signal_type LIKE '%rage_click%')      AS rage_click_count,
  (SELECT COUNT(*) FROM engagement_signals WHERE signal_type LIKE '%rapid_fire%')      AS rapid_fire_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'explication')   AS explication_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'socratique')    AS socratique_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'entrainement')  AS entrainement_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'verification')  AS verification_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'revision')      AS revision_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'metacognition') AS metacognition_count,
  (SELECT COUNT(*) FROM agent_interactions WHERE agent_mode = 'teach_back')    AS teach_back_count,
  (SELECT COUNT(*) FROM student_cognitive_profile WHERE dropout_risk > 0.60) AS high_dropout_risk_count,
  (SELECT AVG(dropout_risk) FROM student_cognitive_profile)                  AS avg_dropout_risk,
  (SELECT AVG(engagement_score) FROM engagement_signals) AS avg_engagement,
  (SELECT AVG(quality_score)
   FROM agent_interactions
   WHERE quality_score IS NOT NULL)                      AS avg_quality_score;

GRANT SELECT ON v_cognitive_analytics TO service_role;

-- 6. RLS on messages (service role access for v2 logging)
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_messages" ON messages;
CREATE POLICY "service_role_messages"
  ON messages FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Verify
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('messages', 'sessions', 'student_cognitive_profile', 'concept_mastery');

SELECT * FROM v_cognitive_analytics;
