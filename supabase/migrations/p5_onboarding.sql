-- Onboarding state + cold-start profile fields on kapsul_users (auth.py)
-- Idempotent: safe to re-run.

alter table kapsul_users
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists onboarding_skipped boolean not null default false,
  add column if not exists declared_goal text,
  add column if not exists preferred_learning_mode text,
  add column if not exists initial_confidence text;
