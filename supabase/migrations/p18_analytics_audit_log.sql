-- Analytics pilot — audit journal (Phase 5.1)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

CREATE TABLE IF NOT EXISTS analytics_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  subject_user_id TEXT,
  object_type TEXT,
  object_id TEXT,
  rule_version TEXT,
  detail JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_audit_log_actor
  ON analytics_audit_log (actor_user_id, created_at DESC);

ALTER TABLE analytics_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_analytics_audit_log" ON analytics_audit_log;
CREATE POLICY "service_role_analytics_audit_log"
  ON analytics_audit_log FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON analytics_audit_log TO service_role;
