-- Campaign event tracking (run in Supabase SQL Editor)
CREATE TABLE IF NOT EXISTS campaign_events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    TEXT,
  event_type    TEXT NOT NULL,
  event_data    JSONB DEFAULT '{}',
  page_url      TEXT,
  user_agent    TEXT,
  language      TEXT DEFAULT 'fr',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE campaign_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all_events" ON campaign_events;
CREATE POLICY "service_role_all_events"
  ON campaign_events FOR ALL TO service_role
  USING (true) WITH CHECK (true);

GRANT ALL ON public.campaign_events TO service_role;
