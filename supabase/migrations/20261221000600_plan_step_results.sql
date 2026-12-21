-- 自主计划步骤的真实执行产出：模型结论或 B 站只读采集任务凭据，随步骤快照保存与回退。
alter table public.butler_plan_items add column if not exists result text not null default '';
alter table public.butler_plan_items add column if not exists result_meta jsonb not null default '{}'::jsonb;
