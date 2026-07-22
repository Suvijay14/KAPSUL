-- Fiche pédagogique — student signal UI feature flag (Wave 1.1)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE kapsul_users ADD COLUMN IF NOT EXISTS
  fiche_signals_enabled boolean DEFAULT false;

-- Admin + professor accounts: enabled by default
UPDATE kapsul_users
SET fiche_signals_enabled = true
WHERE role IN ('admin', 'professor')
  AND (fiche_signals_enabled IS NULL OR fiche_signals_enabled = false);

-- Pretest decline / completion tracking per user × course (Wave 1.13)
CREATE TABLE IF NOT EXISTS course_pretest_state (
  user_id uuid NOT NULL,
  course_id text NOT NULL,
  declined boolean DEFAULT false,
  completed boolean DEFAULT false,
  updated_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

ALTER TABLE course_pretest_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_course_pretest_state" ON course_pretest_state;
CREATE POLICY "service_role_course_pretest_state"
  ON course_pretest_state FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON course_pretest_state TO service_role;
