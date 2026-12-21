-- 大肥鱼脑图工作区：记忆三层进化、在线语料库、学习计划与可回退修订。
alter table public.butler_memories add column if not exists tier text not null default 'long' check (tier in ('short','long','foundation'));
alter table public.butler_memories add column if not exists strength numeric(4,3) not null default 0.650 check (strength between 0 and 1);
alter table public.butler_memories add column if not exists reinforcement_count int not null default 0;
alter table public.butler_memories add column if not exists last_reinforced_at timestamptz;

create table if not exists public.butler_corpus_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  kind text not null default 'note' check (kind in ('note','method','case','excerpt','rubric')),
  tags text[] not null default '{}',
  content text not null,
  source_name text not null default '',
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_corpus_owner on public.butler_corpus_documents(owner_id, updated_at desc);

create table if not exists public.butler_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_type text not null check (plan_type in ('owner','autonomous')),
  title text not null,
  goal text not null default '',
  status text not null default 'draft' check (status in ('draft','active','paused','completed','archived')),
  version int not null default 1,
  auto_cycles int not null default 0 check (auto_cycles between 0 and 20),
  max_auto_cycles int not null default 3 check (max_auto_cycles between 0 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_plans_owner on public.butler_plans(owner_id, updated_at desc);

create table if not exists public.butler_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.butler_plans(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  position int not null default 0,
  title text not null,
  detail text not null default '',
  status text not null default 'pending' check (status in ('pending','in_progress','done','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_plan_items_plan on public.butler_plan_items(plan_id, position);

create table if not exists public.butler_plan_revisions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.butler_plans(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version int not null,
  reason text not null default '',
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (plan_id, version)
);

create table if not exists public.butler_plan_runs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.butler_plans(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  run_no int not null default 1,
  actor text not null default 'owner' check (actor in ('owner','autonomous','system')),
  action text not null,
  summary text not null default '',
  status text not null default 'ok' check (status in ('ok','warn','error')),
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_butler_plan_runs_plan on public.butler_plan_runs(plan_id, created_at desc);

alter table public.butler_memories enable row level security;
alter table public.butler_corpus_documents enable row level security;
alter table public.butler_plans enable row level security;
alter table public.butler_plan_items enable row level security;
alter table public.butler_plan_revisions enable row level security;
alter table public.butler_plan_runs enable row level security;

drop policy if exists "butler_corpus_documents_owner_read" on public.butler_corpus_documents;
create policy "butler_corpus_documents_owner_read" on public.butler_corpus_documents for select using (auth.uid() = owner_id);
drop policy if exists "butler_plans_owner_read" on public.butler_plans;
create policy "butler_plans_owner_read" on public.butler_plans for select using (auth.uid() = owner_id);
drop policy if exists "butler_plan_items_owner_read" on public.butler_plan_items;
create policy "butler_plan_items_owner_read" on public.butler_plan_items for select using (auth.uid() = owner_id);
drop policy if exists "butler_plan_revisions_owner_read" on public.butler_plan_revisions;
create policy "butler_plan_revisions_owner_read" on public.butler_plan_revisions for select using (auth.uid() = owner_id);
drop policy if exists "butler_plan_runs_owner_read" on public.butler_plan_runs;
create policy "butler_plan_runs_owner_read" on public.butler_plan_runs for select using (auth.uid() = owner_id);

-- Realtime 只推送本人记录；表已加入 supabase_realtime publication 的环境可直接订阅。
do $$ begin
  begin alter publication supabase_realtime add table public.butler_plans; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.butler_plan_items; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.butler_plan_runs; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.butler_corpus_documents; exception when duplicate_object then null; end;
end $$;
