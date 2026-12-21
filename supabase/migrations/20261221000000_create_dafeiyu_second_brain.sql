-- 大肥鱼 AI 学习第二大脑 · B 站优先 MVP 数据层
-- 设计原则：
--   1. 私人数据默认仅 owner 可见，RLS 全部按 auth.uid() = owner_id 隔离。
--   2. B 站 Cookie 永远只留本机；云端只保存节点令牌哈希、同步摘要与派生产物。
--   3. 知乎不进入本轮范围，不创建对应连接器或 OAuth 表。

create table if not exists public.butler_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  persona jsonb not null default '{}'::jsonb,
  goal jsonb not null default '{}'::jsonb,
  only_module text check (only_module in ('fr_zh','zh_fr','appreciation','foundation')),
  paused boolean not null default false,
  demo_mode boolean not null default false,
  daily_cap bigint not null default 120000 check (daily_cap >= 1000),
  monthly_cap bigint not null default 1800000 check (monthly_cap >= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.butler_persona_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  version int not null default 1,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, version)
);

create table if not exists public.butler_memories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('working','preference','event','learning','procedure')),
  label text not null,
  detail text not null,
  source text not null default '',
  source_ref jsonb not null default '{}'::jsonb,
  confidence numeric(4,3) not null default 0.800 check (confidence between 0 and 1),
  locked boolean not null default false,
  expires_at timestamptz,
  last_recalled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_memories_owner_type on public.butler_memories(owner_id, type);

create table if not exists public.butler_profile_signals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('interest','format','theme','author','level')),
  label text not null,
  detail text not null default '',
  evidence_ref jsonb not null default '{}'::jsonb,
  confidence numeric(4,3) not null default 0.700 check (confidence between 0 and 1),
  confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.butler_resources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  creator text not null default '',
  module text not null check (module in ('fr_zh','zh_fr','appreciation','foundation')),
  format text not null check (format in ('video','note')),
  duration_minutes int not null default 0 check (duration_minutes >= 0),
  summary text not null default '',
  takeaways jsonb not null default '[]'::jsonb,
  evidence text not null default 'metadata' check (evidence in ('full','subtitle','snippet','metadata')),
  reason text not null default '',
  status text not null default 'new' check (status in ('new','saved','done','hidden')),
  search_keyword text not null default '',
  bvid text,
  source_url text,
  embed_url text,
  is_public boolean not null default false,
  demo boolean not null default false,
  added_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_resources_owner_added on public.butler_resources(owner_id, added_at desc);

create table if not exists public.butler_daily_bundles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  bundle_date date not null,
  status text not null default 'draft' check (status in ('draft','ready','pushed','failed')),
  resource_ids uuid[] not null default '{}',
  practice_set_id uuid,
  summary text not null default '',
  created_at timestamptz not null default now(),
  pushed_at timestamptz,
  unique (owner_id, bundle_date)
);

create table if not exists public.butler_practice_sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  practice_date date not null,
  title text not null default '今日三模块小练',
  questions jsonb not null default '[]'::jsonb,
  submitted boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, practice_date)
);

create table if not exists public.butler_practice_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  set_id uuid not null references public.butler_practice_sets(id) on delete cascade,
  question_id text not null,
  answer text not null default '',
  local_score numeric(6,2),
  reference_seen boolean not null default false,
  feedback jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (owner_id, set_id, question_id)
);

create table if not exists public.butler_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  mode text not null default 'butler',
  run_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_butler_messages_owner_time on public.butler_messages(owner_id, created_at desc);

create table if not exists public.butler_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  run_id text not null default 'run-manual',
  kind text not null,
  title text not null,
  detail text not null default '',
  status text not null default 'ok' check (status in ('ok','running','warn','info','error')),
  input_tokens int not null default 0 check (input_tokens >= 0),
  output_tokens int not null default 0 check (output_tokens >= 0),
  resource_id uuid references public.butler_resources(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_butler_events_owner_id on public.butler_events(owner_id, id desc);

create table if not exists public.butler_pending_approvals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('raise_budget','change_goal','delete_memory','publish','memory_add','external_send')),
  title text not null,
  description text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  decided_at timestamptz
);

create table if not exists public.butler_budget_ledger (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  run_id text not null default 'run-manual',
  feature text not null,
  model text not null default '',
  status text not null default 'reserved' check (status in ('reserved','settled','failed','released')),
  reserved_tokens int not null default 0 check (reserved_tokens >= 0),
  input_tokens int not null default 0 check (input_tokens >= 0),
  output_tokens int not null default 0 check (output_tokens >= 0),
  cache_read_tokens int not null default 0 check (cache_read_tokens >= 0),
  estimated_cost numeric(12,6) not null default 0,
  error_code text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists idx_butler_budget_owner_time on public.butler_budget_ledger(owner_id, created_at desc);

-- 本地 B 站节点。只保存随机令牌的 SHA-256 哈希；Cookie 永不进云端。
create table if not exists public.butler_local_nodes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '我的 B 站只读节点',
  token_hash text not null unique,
  status text not null default 'offline' check (status in ('online','offline','revoked')),
  capabilities text[] not null default array['bilibili:read_only'],
  app_version text not null default '',
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.butler_connector_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  node_id uuid references public.butler_local_nodes(id) on delete set null,
  job_type text not null check (job_type in ('bili_favorites_sync','bili_discover','bili_metadata','bili_summary_input')),
  status text not null default 'pending' check (status in ('pending','claimed','completed','failed','cancelled')),
  payload jsonb not null default '{}'::jsonb,
  result jsonb,
  attempts int not null default 0,
  max_attempts int not null default 3,
  available_at timestamptz not null default now(),
  claimed_at timestamptz,
  completed_at timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_butler_connector_jobs_poll on public.butler_connector_jobs(status, available_at);

create table if not exists public.butler_bili_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  node_id uuid references public.butler_local_nodes(id) on delete set null,
  snapshot_type text not null check (snapshot_type in ('favorites','candidates')),
  item_count int not null default 0,
  payload jsonb not null default '{}'::jsonb,
  derived_profile jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now()
);

-- 第二阶段消息渠道（QQ 官方机器人 / 企业微信 / 公众号），本轮只保留数据结构。
create table if not exists public.butler_channel_connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('qq_official_bot','wecom','wechat_official_account')),
  status text not null default 'disabled' check (status in ('disabled','enabled','revoked')),
  display_name text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);

-- updated_at 触发器
create or replace function public.butler_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'butler_settings','butler_memories','butler_profile_signals','butler_resources',
    'butler_practice_attempts','butler_connector_jobs','butler_channel_connections'
  ]
  loop
    execute format('drop trigger if exists trg_%s_touch on public.%I', t, t);
    execute format('create trigger trg_%s_touch before update on public.%I for each row execute function public.butler_touch_updated_at()', t, t);
  end loop;
end $$;

-- RLS：私人数据仅主人可读写。节点心跳与任务领取由 Edge Function 使用 service_role 处理。
do $$
declare t text;
begin
  foreach t in array array[
    'butler_settings','butler_persona_versions','butler_memories','butler_profile_signals',
    'butler_resources','butler_daily_bundles','butler_practice_sets','butler_practice_attempts',
    'butler_messages','butler_events','butler_pending_approvals',
    'butler_local_nodes','butler_connector_jobs','butler_bili_snapshots','butler_channel_connections'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- 所有业务写入统一经 butler-core（service_role）执行；已登录客户端只有本人数据的只读权限。
-- 这样浏览器即使拿到 anon key + 用户 JWT，也不能直接改预算、伪造审批、伪造账本或写记忆。
do $$
declare t text;
begin
  foreach t in array array[
    'butler_settings','butler_persona_versions','butler_memories','butler_profile_signals','butler_resources',
    'butler_daily_bundles','butler_practice_sets','butler_practice_attempts','butler_messages',
    'butler_pending_approvals','butler_local_nodes','butler_connector_jobs','butler_bili_snapshots',
    'butler_channel_connections'
  ]
  loop
    execute format('drop policy if exists "%s_owner_all" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_read" on public.%I', t, t);
    execute format('create policy "%s_owner_read" on public.%I for select using (auth.uid() = owner_id)', t, t);
  end loop;
end $$;

drop policy if exists "butler_events_owner_read" on public.butler_events;
create policy "butler_events_owner_read" on public.butler_events for select using (auth.uid() = owner_id);
-- 事件与账本由服务端网关写入，客户端只读，防止伪造 token 用量或审计记录。
drop policy if exists "butler_budget_owner_read" on public.butler_budget_ledger;
alter table public.butler_budget_ledger enable row level security;
create policy "butler_budget_owner_read" on public.butler_budget_ledger for select using (auth.uid() = owner_id);

-- 公开资源只开放明确标记 is_public 的卡片；私人推荐仍只属于 owner。
drop policy if exists "butler_resources_public_read" on public.butler_resources;
create policy "butler_resources_public_read" on public.butler_resources for select using (is_public = true or auth.uid() = owner_id);

-- Realtime：驾驶舱订阅事件、资源与消息变化。
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.butler_events; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.butler_resources; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.butler_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.butler_pending_approvals; exception when duplicate_object then null; end;
  end if;
end $$;

comment on table public.butler_local_nodes is 'B站本机只读节点。只存令牌哈希与心跳，不存 Cookie。';
comment on table public.butler_budget_ledger is '统一模型调用账本，仅服务端 service_role 可写；客户端只读自己的记录。';

-- ─────────────────────────────────────────────────────────────────────────────
-- 原子预算预留与结算。仅 service_role 可执行；客户端无法伪造 token 用量或越权消费。
-- 账本口径：settled 计实际 input+output；reserved 计预留上限；failed 按实际已发生估算。
-- ─────────────────────────────────────────────────────────────────────────────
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
  -- 限定表别名：RETURNS TABLE 的输出列名 daily_cap/monthly_cap 会成为 PL/pgSQL 变量，
  -- 未限定列名会触发 42702 ambiguous column reference。
  select s.daily_cap, s.monthly_cap into v_daily_cap, v_monthly_cap from public.butler_settings s where s.owner_id = p_owner;
  if not found then
    insert into public.butler_settings(owner_id) values (p_owner) on conflict (owner_id) do nothing;
    select s.daily_cap, s.monthly_cap into v_daily_cap, v_monthly_cap from public.butler_settings s where s.owner_id = p_owner;
  end if;
  v_day_start := date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai';
  v_month_start := date_trunc('month', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai';
  -- failed 行可能已在上游产生输入消耗；按结算时写入的保守估算计入，避免失败重试绕过预算。
  select coalesce(sum(case when status in ('settled','failed') then input_tokens + output_tokens when status = 'reserved' then reserved_tokens else 0 end), 0)
    into v_daily from public.butler_budget_ledger where owner_id = p_owner and created_at >= v_day_start and status in ('settled','reserved','failed');
  select coalesce(sum(case when status in ('settled','failed') then input_tokens + output_tokens when status = 'reserved' then reserved_tokens else 0 end), 0)
    into v_monthly from public.butler_budget_ledger where owner_id = p_owner and created_at >= v_month_start and status in ('settled','reserved','failed');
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

create or replace function public.butler_settle_budget(
  p_ledger bigint,
  p_input int,
  p_output int,
  p_cache_read int,
  p_cost numeric,
  p_status text,
  p_error text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated int;
begin
  if p_status not in ('settled','failed','released') then raise exception 'invalid_ledger_status'; end if;
  if p_input < 0 or p_output < 0 or p_cache_read < 0 then raise exception 'invalid_token_usage'; end if;
  update public.butler_budget_ledger
     set status = p_status, input_tokens = p_input, output_tokens = p_output, cache_read_tokens = p_cache_read,
         estimated_cost = greatest(coalesce(p_cost,0),0), error_code = p_error, settled_at = now()
   where id = p_ledger and status = 'reserved';
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.butler_reserve_budget(uuid,text,text,text,int) from public, anon, authenticated;
revoke all on function public.butler_settle_budget(bigint,int,int,int,numeric,text,text) from public, anon, authenticated;
grant execute on function public.butler_reserve_budget(uuid,text,text,text,int) to service_role;
grant execute on function public.butler_settle_budget(bigint,int,int,int,numeric,text,text) to service_role;
