-- 私人语料分层：自我层用于个人画像、人格规则、写作偏好与真实经历；知识层用于上传教材、知识体系与掌握度测评。
alter table public.butler_corpus_documents add column if not exists layer text not null default 'self';
alter table public.butler_corpus_documents drop constraint if exists butler_corpus_documents_layer_check;
alter table public.butler_corpus_documents add constraint butler_corpus_documents_layer_check check (layer in ('self','knowledge'));
create index if not exists idx_butler_corpus_owner_layer on public.butler_corpus_documents(owner_id, layer, status);
