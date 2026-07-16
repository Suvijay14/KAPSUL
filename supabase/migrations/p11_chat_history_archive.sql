-- P11 — Chat history Phase 3: soft-delete threads
-- Archiving a thread must NOT cascade to learning_events / mastery.

ALTER TABLE student_sessions
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_student_sessions_user_last_message
  ON student_sessions (user_id, last_message_at DESC NULLS LAST)
  WHERE archived_at IS NULL;
