-- 视频正文核验门禁：未核验全文的元数据卡不得进入个人学习资源或公开大厅。
alter table public.butler_resources add column if not exists verification_status text not null default 'not_required';
alter table public.butler_resources add column if not exists transcript text;
alter table public.butler_resources add column if not exists transcript_source text;
alter table public.butler_resources add column if not exists transcript_language text;
alter table public.butler_resources add column if not exists transcript_chars int not null default 0;
alter table public.butler_resources add column if not exists media_duration_sec int;
alter table public.butler_resources add column if not exists transcript_coverage numeric;
alter table public.butler_resources add column if not exists transcript_sha256 text;
alter table public.butler_resources add column if not exists verified_at timestamptz;
alter table public.butler_resources add column if not exists verification_error text;
update public.butler_resources set verification_status='unverified', is_public=false where format='video' and verification_status='not_required';
alter table public.butler_resources drop constraint if exists butler_resources_public_verified;
alter table public.butler_resources add constraint butler_resources_public_verified check (not is_public or verification_status in ('verified','not_required'));
