-- Fiche pédagogique — delayed retention flag (Wave 1.7)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

ALTER TABLE retention_snapshots ADD COLUMN IF NOT EXISTS
  is_delayed boolean DEFAULT false;

UPDATE retention_snapshots
SET is_delayed = (delay_days >= 2)
WHERE is_delayed IS NULL OR is_delayed = false;
