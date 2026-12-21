-- 双轨计划遇到多方案分叉时暂停自动推进，由主人选择后才继续。
create table if not exists public.butler_plan_choices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.butler_plans(id) on delete cascade,
  item_id uuid references public.butler_plan_items(id) on delete set null,
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending','resolved','cancelled')),
  selected_index int,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists idx_butler_plan_choices_owner on public.butler_plan_choices(owner_id, status, created_at desc);
alter table public.butler_plan_choices enable row level security;
drop policy if exists "butler_plan_choices_owner_read" on public.butler_plan_choices;
create policy "butler_plan_choices_owner_read" on public.butler_plan_choices for select using (auth.uid() = owner_id);
