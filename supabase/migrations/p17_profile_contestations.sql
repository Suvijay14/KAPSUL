-- Analytics pilot — student profile contestations (Phase 4.3)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

CREATE TABLE IF NOT EXISTS profile_contestations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  field TEXT NOT NULL,
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'closed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profile_contestations_student
  ON profile_contestations (student_user_id, created_at DESC);

ALTER TABLE profile_contestations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_profile_contestations" ON profile_contestations;
CREATE POLICY "service_role_profile_contestations"
  ON profile_contestations FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON profile_contestations TO service_role;
