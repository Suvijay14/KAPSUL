-- Analytics pilot — idempotency on learning_events (Phase 0.1)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE learning_events ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_learning_events_idem
  ON learning_events (idempotency_key)
  WHERE idempotency_key IS NOT NULL;
