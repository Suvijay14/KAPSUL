-- P12 — Bilingual concept labels (Graph 1)
-- English display names for EN UI; nullable until ingest/backfill.

ALTER TABLE concepts
  ADD COLUMN IF NOT EXISTS label_en       TEXT,
  ADD COLUMN IF NOT EXISTS definition_en  TEXT;

CREATE INDEX IF NOT EXISTS idx_concepts_course_label_en
  ON concepts (course_id)
  WHERE label_en IS NOT NULL;
