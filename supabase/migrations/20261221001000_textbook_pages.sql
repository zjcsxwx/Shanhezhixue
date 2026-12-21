-- 知识层教材按页索引与覆盖账本数据源；只保存从已上传语料提取出的页文本。
create table if not exists public.butler_textbook_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  doc_id uuid not null references public.butler_corpus_documents(id) on delete cascade,
  page_no int not null check (page_no > 0),
  content text not null,
  char_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (doc_id, page_no)
);
create index if not exists idx_butler_textbook_pages_owner_doc on public.butler_textbook_pages(owner_id, doc_id, page_no);
alter table public.butler_textbook_pages enable row level security;
drop policy if exists "butler_textbook_pages_owner_read" on public.butler_textbook_pages;
create policy "butler_textbook_pages_owner_read" on public.butler_textbook_pages for select using (auth.uid() = owner_id);
