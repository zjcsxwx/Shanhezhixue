-- 教材还债：每页生成并核验知识摘要、难度与检查题；prepared不等于已测掌握。
alter table public.butler_textbook_pages add column if not exists prep_status text not null default 'unprepared';
alter table public.butler_textbook_pages add column if not exists section_title text;
alter table public.butler_textbook_pages add column if not exists summary text;
alter table public.butler_textbook_pages add column if not exists concepts jsonb not null default '[]'::jsonb;
alter table public.butler_textbook_pages add column if not exists checkpoints jsonb not null default '[]'::jsonb;
alter table public.butler_textbook_pages add column if not exists difficulty_profile jsonb not null default '{}'::jsonb;
alter table public.butler_textbook_pages add column if not exists prepared_at timestamptz;
alter table public.butler_textbook_pages add column if not exists prep_model text;
alter table public.butler_textbook_pages add column if not exists prep_ledger_id text;
alter table public.butler_textbook_pages add column if not exists prep_error text;
create index if not exists idx_butler_textbook_pages_prep on public.butler_textbook_pages(owner_id,prep_status);
