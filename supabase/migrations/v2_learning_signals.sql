-- Kapsul v2 — learning signals (events, reviews, relation mastery)
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS learning_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  session_id      TEXT,
  concept_id      TEXT,
  concept_name    TEXT,
  activity_type   TEXT NOT NULL DEFAULT 'mini_check',
  difficulty      TEXT,
  correct         BOOLEAN,
  misconception   TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scheduled_reviews (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  session_id      TEXT,
  concept_id      TEXT NOT NULL,
  concept_name    TEXT,
  review_type     TEXT DEFAULT 'recall',
  scheduled_for   DATE NOT NULL,
  interval_days   INT DEFAULT 1,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS relation_mastery (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  session_id      TEXT,
  from_concept_id TEXT NOT NULL,
  to_concept_id   TEXT NOT NULL,
  mastery         FLOAT,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, session_id, from_concept_id, to_concept_id)
);

CREATE INDEX IF NOT EXISTS idx_learning_events_user
  ON learning_events (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_scheduled_reviews_user_date
  ON scheduled_reviews (user_id, scheduled_for);

CREATE INDEX IF NOT EXISTS idx_relation_mastery_user
  ON relation_mastery (user_id, session_id);

ALTER TABLE learning_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE relation_mastery  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_learning_events" ON learning_events;
CREATE POLICY "service_role_learning_events"
  ON learning_events FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_scheduled_reviews" ON scheduled_reviews;
CREATE POLICY "service_role_scheduled_reviews"
  ON scheduled_reviews FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_relation_mastery" ON relation_mastery;
CREATE POLICY "service_role_relation_mastery"
  ON relation_mastery FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON learning_events    TO service_role;
GRANT ALL ON scheduled_reviews  TO service_role;
GRANT ALL ON relation_mastery   TO service_role;
