-- 修复 butler_reserve_budget 的 PL/pgSQL 变量名与表列名冲突（42702）。
-- RETURNS TABLE 的输出参数 daily_cap / monthly_cap 在函数体内是变量，
-- 查询 butler_settings 时必须使用表别名限定列。
create or replace function public.butler_reserve_budget(
  p_owner uuid,
  p_run text,
  p_feature text,
  p_model text,
  p_reserved int
)
returns table (allowed boolean, ledger_id bigint, reason text, daily_used bigint, daily_cap bigint, monthly_used bigint, monthly_cap bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_daily_cap bigint;
  v_monthly_cap bigint;
  v_day_start timestamptz;
  v_month_start timestamptz;
  v_daily bigint;
  v_monthly bigint;
  v_id bigint;
begin
  if p_reserved is null or p_reserved < 1 or p_reserved > 10000000 then
    return query select false, null::bigint, 'invalid_reservation'::text, 0::bigint, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
  select s.daily_cap, s.monthly_cap into v_daily_cap, v_monthly_cap from public.butler_settings s where s.owner_id = p_owner;
  if not found then
    insert into public.butler_settings(owner_id) values (p_owner) on conflict (owner_id) do nothing;
    select s.daily_cap, s.monthly_cap into v_daily_cap, v_monthly_cap from public.butler_settings s where s.owner_id = p_owner;
  end if;
  v_day_start := date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai';
  v_month_start := date_trunc('month', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai';
  select coalesce(sum(case when l.status in ('settled','failed') then l.input_tokens + l.output_tokens when l.status = 'reserved' then l.reserved_tokens else 0 end), 0)
    into v_daily from public.butler_budget_ledger l where l.owner_id = p_owner and l.created_at >= v_day_start and l.status in ('settled','reserved','failed');
  select coalesce(sum(case when l.status in ('settled','failed') then l.input_tokens + l.output_tokens when l.status = 'reserved' then l.reserved_tokens else 0 end), 0)
    into v_monthly from public.butler_budget_ledger l where l.owner_id = p_owner and l.created_at >= v_month_start and l.status in ('settled','reserved','failed');
  if v_daily + p_reserved > v_daily_cap then
    return query select false, null::bigint, 'daily_cap'::text, v_daily, v_daily_cap, v_monthly, v_monthly_cap;
    return;
  end if;
  if v_monthly + p_reserved > v_monthly_cap then
    return query select false, null::bigint, 'monthly_cap'::text, v_daily, v_daily_cap, v_monthly, v_monthly_cap;
    return;
  end if;
  insert into public.butler_budget_ledger(owner_id, run_id, feature, model, status, reserved_tokens)
  values (p_owner, coalesce(nullif(p_run,''),'run-manual'), coalesce(nullif(p_feature,''),'unknown'), coalesce(p_model,''), 'reserved', p_reserved)
  returning id into v_id;
  return query select true, v_id, 'ok'::text, v_daily + p_reserved, v_daily_cap, v_monthly + p_reserved, v_monthly_cap;
end;
$$;

revoke all on function public.butler_reserve_budget(uuid,text,text,text,int) from public, anon, authenticated;
grant execute on function public.butler_reserve_budget(uuid,text,text,text,int) to service_role;
