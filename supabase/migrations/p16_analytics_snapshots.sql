-- Analytics pilot — P0 snapshot tables (Phase 2.1)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

CREATE TABLE IF NOT EXISTS retention_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  source_episode_id UUID,
  delay_days INT NOT NULL,
  score DOUBLE PRECISION NOT NULL,
  assistance INT,
  item_equivalent BOOLEAN DEFAULT FALSE,
  metric_version TEXT DEFAULT 'retention-1.0',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recommendation_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id UUID NOT NULL,
  accepted BOOLEAN,
  completed BOOLEAN,
  immediate_gain DOUBLE PRECISION,
  retained_gain DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_explanations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_type TEXT NOT NULL,
  target_id TEXT,
  user_id TEXT,
  conclusion_code TEXT NOT NULL,
  supporting_event_ids UUID[] DEFAULT '{}',
  contradicting_event_ids UUID[] DEFAULT '{}',
  metric_version TEXT NOT NULL,
  confidence TEXT CHECK (confidence IN ('low', 'moderate', 'high')),
  missing_data TEXT[] DEFAULT '{}',
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  next_review_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_retention_snapshots_user_target
  ON retention_snapshots (user_id, target_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_explanations_target
  ON analytics_explanations (target_id, metric_type, generated_at DESC);

ALTER TABLE retention_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendation_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_explanations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_retention_snapshots" ON retention_snapshots;
CREATE POLICY "service_role_retention_snapshots"
  ON retention_snapshots FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_recommendation_outcomes" ON recommendation_outcomes;
CREATE POLICY "service_role_recommendation_outcomes"
  ON recommendation_outcomes FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_analytics_explanations" ON analytics_explanations;
CREATE POLICY "service_role_analytics_explanations"
  ON analytics_explanations FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON retention_snapshots TO service_role;
GRANT ALL ON recommendation_outcomes TO service_role;
GRANT ALL ON analytics_explanations TO service_role;
