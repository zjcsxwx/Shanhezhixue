-- 自主/主人计划推进的短租约：网页与 DSH 后台并发 tick 时只允许一个执行模型或产生副作用。
alter table public.butler_plans add column if not exists tick_lock_until timestamptz;
alter table public.butler_plans add column if not exists tick_lock_token uuid;
