-- Onboarding v2: helper mode + dismissed tips on kapsul_users (auth.py)
-- Idempotent: safe to re-run.

alter table kapsul_users
  add column if not exists helper_mode_enabled boolean not null default true,
  add column if not exists dismissed_tips text[] not null default '{}';

create index if not exists idx_kapsul_users_onboarding_pending
  on kapsul_users (id)
  where onboarding_completed_at is null;
