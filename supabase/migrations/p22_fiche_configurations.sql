-- Fiche pédagogique — configuration evaluations (Wave 2.3)
-- APPLY TO SUPABASE BEFORE BACKEND DEPLOY

CREATE TABLE IF NOT EXISTS fiche_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  competency_id text NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  config_code text NOT NULL,
  compatible boolean NOT NULL,
  force int,
  dimensions_consulted text[],
  rule_version text NOT NULL,
  teacher_validation text DEFAULT 'pending'
    CHECK (teacher_validation IN ('pending','accepted','modified','rejected')),
  validated_by uuid,
  validated_at timestamptz,
  validation_note text,
  reevaluation_at timestamptz NOT NULL,
  generated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, competency_id, period_start, period_end, config_code)
);

CREATE INDEX IF NOT EXISTS idx_fiche_configurations_user_competency
  ON fiche_configurations (user_id, competency_id, period_end DESC);

ALTER TABLE fiche_configurations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_fiche_configurations" ON fiche_configurations;
CREATE POLICY "service_role_fiche_configurations"
  ON fiche_configurations FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON fiche_configurations TO service_role;
