-- 保留本机写作语料库的用途、体裁、实质、备注与更新时间，支持手动、可重复同步时识别变化。
alter table public.butler_corpus_documents add column if not exists metadata jsonb not null default '{}'::jsonb;
