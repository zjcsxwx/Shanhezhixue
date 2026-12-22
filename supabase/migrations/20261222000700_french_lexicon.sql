-- 从本人已准备教材原页整理的高频法语词汇与表达，保留教材出现位置。
create table if not exists public.butler_french_lexicons (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.butler_french_lexicons enable row level security;
drop policy if exists "french_lexicons_owner_read" on public.butler_french_lexicons;
create policy "french_lexicons_owner_read" on public.butler_french_lexicons for select using (auth.uid()=owner_id);
