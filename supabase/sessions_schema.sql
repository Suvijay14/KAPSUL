-- Kapsul personal chat sessions + auth (run in Supabase SQL Editor)
-- Idempotent: safe to re-run — all statements use IF NOT EXISTS.

create extension if not exists vector;

-- Personal upload/chat sessions (db.py)
create table if not exists sessions (
  id             text primary key,
  user_id        text,
  files          jsonb not null default '[]',
  master_md      text default '',
  char_count     int default 0,
  blocked_count  int default 0,
  knowledge_map  jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- If sessions already exists, run manually:
-- alter table sessions add column if not exists knowledge_map jsonb;

create table if not exists chunks (
  id            bigserial primary key,
  session_id    text not null references sessions(id) on delete cascade,
  doc_name      text not null,
  chunk_index   int not null,
  content       text not null,
  word_start    int default 0,
  word_end      int default 0,
  embedding     vector(1024),
  created_at    timestamptz not null default now()
);

create table if not exists messages (
  id            uuid primary key default gen_random_uuid(),
  session_id    text not null references sessions(id) on delete cascade,
  user_id       text,
  role          text not null check (role in ('user', 'assistant')),
  content       text not null,
  created_at    timestamptz not null default now()
);

create table if not exists documents (
  id            uuid primary key default gen_random_uuid(),
  session_id    text not null references sessions(id) on delete cascade,
  filename      text not null,
  file_size     int default 0,
  created_at    timestamptz not null default now()
);

create index if not exists idx_chunks_session
  on chunks(session_id);

create index if not exists idx_messages_session
  on messages(session_id, created_at);

create index if not exists idx_sessions_user_id
  on sessions(user_id);

create index if not exists idx_messages_user_id
  on messages(user_id);

create index if not exists idx_documents_session
  on documents(session_id);

-- Auth (auth.py)
create table if not exists kapsul_users (
  id              uuid primary key default gen_random_uuid(),
  email           text not null unique,
  password_hash   text not null,
  full_name       text not null default '',
  role            text not null default 'student',
  institution     text default '',
  status          text not null default 'active',
  login_count     int default 0,
  last_login_at   timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists auth_tokens (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references kapsul_users(id) on delete cascade,
  token         text not null unique,
  expires_at    timestamptz not null default (now() + interval '30 days'),
  created_at    timestamptz not null default now()
);

create index if not exists idx_auth_tokens_token
  on auth_tokens(token);

-- RPC used by db_increment_blocked
create or replace function increment_blocked(sid text)
returns void
language plpgsql
security definer
as $$
begin
  update sessions
  set blocked_count = coalesce(blocked_count, 0) + 1,
      updated_at = now()
  where id = sid;
end;
$$;

grant usage on schema public to service_role;
grant all on table public.sessions to service_role;
grant all on table public.chunks to service_role;
grant all on table public.messages to service_role;
grant all on table public.documents to service_role;
grant all on table public.kapsul_users to service_role;
grant all on table public.auth_tokens to service_role;
grant execute on function public.increment_blocked(text) to service_role;
grant all on all sequences in schema public to service_role;
