-- 教材驱动的考点提取、整卷生成、练习判分与易错点分析。
create table if not exists public.butler_exam_papers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  exam_type text not null default '',
  duration_minutes int not null default 60 check (duration_minutes between 5 and 300),
  status text not null default 'ready' check (status in ('ready','submitted','archived')),
  blueprint jsonb not null default '[]'::jsonb,
  source_docs jsonb not null default '[]'::jsonb,
  knowledge_points jsonb not null default '[]'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  analysis jsonb not null default '{}'::jsonb,
  total_score numeric(8,2) not null default 0,
  earned_score numeric(8,2) not null default 0,
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists idx_butler_exam_papers_owner on public.butler_exam_papers(owner_id, created_at desc);
alter table public.butler_exam_papers enable row level security;
drop policy if exists "butler_exam_papers_owner_read" on public.butler_exam_papers;
create policy "butler_exam_papers_owner_read" on public.butler_exam_papers for select using (auth.uid() = owner_id);
