-- 考前10分钟速记包与历史反馈重算结果；所有内容来自真实作答证据。
create table if not exists public.butler_exam_memory_packs (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.butler_exam_memory_packs enable row level security;
drop policy if exists "exam_memory_packs_owner_read" on public.butler_exam_memory_packs;
create policy "exam_memory_packs_owner_read" on public.butler_exam_memory_packs for select using (auth.uid()=owner_id);
