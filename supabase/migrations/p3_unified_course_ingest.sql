-- P3 — Link library documents to canonical course id (unified ingest)

ALTER TABLE library_documents ADD COLUMN IF NOT EXISTS course_id TEXT;

CREATE INDEX IF NOT EXISTS idx_library_documents_course
  ON library_documents (course_id);
