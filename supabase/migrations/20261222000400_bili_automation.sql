-- B站自主互动规则与不可抵赖的动作审计；Cookie 永不入库。
create table if not exists public.butler_bili_automation_rules (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  search_enabled boolean not null default false,
  transcribe_enabled boolean not null default false,
  favorite_enabled boolean not null default false,
  comment_enabled boolean not null default false,
  dm_enabled boolean not null default false,
  paused boolean not null default true,
  favorite_media_id text,
  dm_allowlist text[] not null default '{}',
  comment_style text not null default 'helpful_summary',
  max_comments_hour int not null default 3 check (max_comments_hour between 1 and 20),
  max_dms_day int not null default 5 check (max_dms_day between 1 and 50),
  updated_at timestamptz not null default now()
);
create table if not exists public.butler_social_actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('search','transcribe','summarize','favorite_add','comment_post','dm_send')),
  target_bvid text,
  target_mid text,
  idempotency_key text not null,
  content text,
  content_hash text,
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped','deduplicated','blocked')),
  external_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(owner_id, action_type, idempotency_key)
);
create index if not exists idx_social_actions_owner_time on public.butler_social_actions(owner_id,created_at desc);
alter table public.butler_bili_automation_rules enable row level security;
alter table public.butler_social_actions enable row level security;
drop policy if exists "bili_rules_owner_read" on public.butler_bili_automation_rules;
create policy "bili_rules_owner_read" on public.butler_bili_automation_rules for select using (auth.uid()=owner_id);
drop policy if exists "social_actions_owner_read" on public.butler_social_actions;
create policy "social_actions_owner_read" on public.butler_social_actions for select using (auth.uid()=owner_id);
