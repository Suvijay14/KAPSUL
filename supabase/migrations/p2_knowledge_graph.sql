-- P2 — Shared Knowledge Graph (Graph 1)
-- concepts + concept_relations — canonical SKEMA course map

CREATE TABLE IF NOT EXISTS concepts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id    TEXT NOT NULL,
  label        TEXT NOT NULL,
  type         TEXT NOT NULL DEFAULT 'concept'
                 CHECK (type IN ('concept', 'notion', 'example', 'method')),
  difficulty   TEXT,
  importance   FLOAT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (course_id, label)
);

CREATE TABLE IF NOT EXISTS concept_relations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id         UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  target_id         UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  relation_type     TEXT NOT NULL DEFAULT 'prerequisite'
                      CHECK (relation_type IN (
                        'prerequisite', 'analogy', 'contradiction',
                        'application', 'generalization'
                      )),
  weight            FLOAT DEFAULT 1.0,
  validation_status TEXT NOT NULL DEFAULT 'pending'
                      CHECK (validation_status IN ('pending', 'confirmed', 'rejected')),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (source_id, target_id, relation_type)
);

CREATE INDEX IF NOT EXISTS idx_concepts_course
  ON concepts (course_id);

CREATE INDEX IF NOT EXISTS idx_concept_relations_source
  ON concept_relations (source_id);

CREATE INDEX IF NOT EXISTS idx_concept_relations_target
  ON concept_relations (target_id);

ALTER TABLE concepts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE concept_relations  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_concepts" ON concepts;
CREATE POLICY "service_role_concepts"
  ON concepts FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_concept_relations" ON concept_relations;
CREATE POLICY "service_role_concept_relations"
  ON concept_relations FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON concepts          TO service_role;
GRANT ALL ON concept_relations TO service_role;
