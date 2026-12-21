-- 逐页真实作答证据：与 prep_status（内容已准备）分开保存，未作答永远 untested。
alter table public.butler_textbook_pages add column if not exists test_status text not null default 'untested';
alter table public.butler_textbook_pages add column if not exists test_accuracy numeric;
alter table public.butler_textbook_pages add column if not exists last_tested_at timestamptz;
alter table public.butler_textbook_pages drop constraint if exists butler_textbook_pages_test_status_check;
alter table public.butler_textbook_pages add constraint butler_textbook_pages_test_status_check check (test_status in ('untested','weak','mastered'));
