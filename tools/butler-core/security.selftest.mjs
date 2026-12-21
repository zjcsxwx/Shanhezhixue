import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sql = fs.readFileSync(path.join(root, 'supabase/migrations/20261221000000_create_dafeiyu_second_brain.sql'), 'utf8');
const gateway = fs.readFileSync(path.join(root, 'supabase/functions/_shared/modelGateway.ts'), 'utf8');
const core = fs.readFileSync(path.join(root, 'supabase/functions/butler-core/index.ts'), 'utf8');
const report = fs.readFileSync(path.join(root, 'supabase/functions/daily-report/index.ts'), 'utf8');
const httpShared = fs.readFileSync(path.join(root, 'supabase/functions/_shared/http.ts'), 'utf8');
assert.match(httpShared, /localhost\|\\\[::1\\\]/);
assert.match(httpShared, /origin === 'dsh-app:\/\/app'/);
assert.match(httpShared, /allowed\.includes\(origin\) \|\| loopback \|\| dshDesktop \? origin : allowed\[0\]/);

// 客户端 RLS 只读，所有写操作由 service_role Edge 完成。
assert.equal(/create policy "butler_[a-z_]+_owner_all"/.test(sql), false);
assert.match(sql, /create policy "%s_owner_read"/);
assert.match(sql, /revoke all on function public\.butler_reserve_budget\([^)]*\) from public, anon, authenticated/);
assert.match(sql, /grant execute on function public\.butler_reserve_budget\([^)]*\) to service_role/);
assert.match(sql, /status in \('settled','failed'\)/);
assert.match(sql, /select s\.daily_cap, s\.monthly_cap into v_daily_cap, v_monthly_cap from public\.butler_settings s/);
const fixSql = fs.readFileSync(path.join(root, 'supabase/migrations/20261221000100_fix_butler_reserve_budget_ambiguous.sql'), 'utf8');
assert.match(fixSql, /from public\.butler_settings s where s\.owner_id = p_owner/);
assert.match(fixSql, /where l\.owner_id = p_owner/);

// 失败/未知上游结果按保守估算计入，不得成为预算外调用。
assert.match(gateway, /p_output: maxTokens, p_cache_read: 0/);
assert.match(gateway, /p_status: 'failed', p_error: 'network_or_timeout'/);
assert.match(gateway, /BUTLER_JSON_MODE/);
assert.match(gateway, /class UpstreamModelError/);

// 日报只接受 service_role；节点任务领取乐观锁；流水线失败不回滚已回传任务。
assert.match(report, /!isServiceRequest\(req, serviceKey\)/);
assert.match(report, /payload\.role === 'service_role'/);
assert.match(core, /\.eq\('status', 'pending'\)\.select\('id'\)\.maybeSingle\(\)/);
assert.match(core, /materialize after node submit failed/);
assert.match(core, /plan_tick_busy/);
assert.match(core, /tick_lock_until\.is\.null,tick_lock_until\.lt\./);
assert.match(core, /eq\('tick_lock_token', lockToken\)/);
assert.equal(/from\('butler_budget_ledger'\)\.insert/.test(core), false, '账本只能由预算 RPC 写入');
console.log('security selftest PASS · RLS read-only · RPC grants · failed-call accounting · cron auth · node claim lock');
