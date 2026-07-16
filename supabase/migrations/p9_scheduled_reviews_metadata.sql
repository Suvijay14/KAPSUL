-- Additive metadata on scheduled_reviews for chat/manual/auto provenance.
-- Same table as SM-2 heuristic auto-scheduler and manual "+ Session" — not a parallel schema.

ALTER TABLE scheduled_reviews
  ADD COLUMN IF NOT EXISTS course_id TEXT;

ALTER TABLE scheduled_reviews
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'sm2_auto';

ALTER TABLE scheduled_reviews
  ADD COLUMN IF NOT EXISTS origin_chat_message_id TEXT;

CREATE INDEX IF NOT EXISTS idx_scheduled_reviews_user_concept_date
  ON scheduled_reviews (user_id, concept_id, scheduled_for);

COMMENT ON COLUMN scheduled_reviews.source IS
  'Provenance: sm2_auto | manual | chat_intent';
COMMENT ON COLUMN scheduled_reviews.origin_chat_message_id IS
  'Chat turn id that created this row when source=chat_intent';
