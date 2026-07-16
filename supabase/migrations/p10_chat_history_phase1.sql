-- P10 — Chat history Phase 1: resumable threads
-- Apply after p8_action_recommendations.sql
--
-- last_message_at: session list ordering (Phase 2)
-- concept_id on student_messages: GuidedActionCard gate after restore
--   (SSE emits concept_id even when learning_events has no row — join-only
--   hydrate would silently drop cards for the common no-evidence case)

ALTER TABLE student_sessions
  ADD COLUMN IF NOT EXISTS last_message_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_student_sessions_last_message_at
  ON student_sessions (last_message_at DESC NULLS LAST);

ALTER TABLE student_messages
  ADD COLUMN IF NOT EXISTS concept_id text;

CREATE INDEX IF NOT EXISTS idx_student_messages_concept_id
  ON student_messages (concept_id)
  WHERE concept_id IS NOT NULL;
