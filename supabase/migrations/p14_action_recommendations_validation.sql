-- Analytics pilot — teacher validation on recommendations (Phase 0.6)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE action_recommendations
  ADD COLUMN IF NOT EXISTS teacher_validation TEXT DEFAULT 'pending'
    CHECK (teacher_validation IN ('pending', 'accepted', 'modified', 'rejected')),
  ADD COLUMN IF NOT EXISTS validated_by TEXT,
  ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS validation_note TEXT;
