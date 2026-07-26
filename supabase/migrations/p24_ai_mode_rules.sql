-- AI mode control rules: teacher-configured constraints on student chat modes
CREATE TABLE IF NOT EXISTS ai_mode_rules (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  created_by uuid REFERENCES auth.users(id),
  course_id text,
  rule_type text NOT NULL,
  constrained_modes jsonb NOT NULL DEFAULT '{}'::jsonb,
  rationale text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mode_rules_active ON ai_mode_rules(is_active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_mode_rules_course ON ai_mode_rules(course_id) WHERE course_id IS NOT NULL;
