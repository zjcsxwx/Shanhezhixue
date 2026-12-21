-- 主人学习计划与大肥鱼自主计划共用的任务事实源。
create table if not exists public.butler_study_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  task_kind text not null check (task_kind in ('exam_paper','micro_drill','daily_practice','review','textbook_pages','video_watch','recall','custom')),
  linked_type text,
  linked_id text,
  difficulty text not null default 'foundation' check (difficulty in ('foundation','key','challenge')),
  priority int not null default 50,
  estimated_minutes int not null default 15,
  due_at timestamptz,
  status text not null default 'pending' check (status in ('pending','in_progress','awaiting_owner','awaiting_evidence','done','skipped','blocked')),
  progress numeric not null default 0,
  evidence jsonb not null default '{}'::jsonb,
  source text not null default 'owner_plan',
  created_by text not null default 'system',
  auto_generated boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, task_kind, linked_type, linked_id)
);
create index if not exists idx_butler_study_tasks_owner_status on public.butler_study_tasks(owner_id,status,due_at);
alter table public.butler_study_tasks enable row level security;
drop policy if exists "butler_study_tasks_owner_read" on public.butler_study_tasks;
create policy "butler_study_tasks_owner_read" on public.butler_study_tasks for select using (auth.uid()=owner_id);
