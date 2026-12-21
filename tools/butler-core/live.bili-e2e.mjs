#!/usr/bin/env node
/** 真实 B 站只读凭据 + 已部署内核的受控联调。临时 auth 用户结束后删除；B 站 Cookie 只由本机节点读取。 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { pollOnce } from '../bili-node/bridge.mjs';

const BASE = (process.env.E2E_SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = process.env.E2E_ANON_KEY ?? '';
const SERVICE = process.env.E2E_SERVICE_ROLE_KEY ?? '';
if (!BASE || !ANON || !SERVICE) throw new Error('MISSING_E2E_ENV');
const EDGE = `${BASE}/functions/v1/butler-core`;
async function http(url, { method = 'POST', headers = {}, body } = {}) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  const text = await r.text(); let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: r.status, data };
}
async function edge(action, payload = {}, jwt = '') {
  return http(EDGE, { headers: { apikey: ANON, Authorization: `Bearer ${jwt || ANON}` }, body: { action, ...payload } });
}
async function ok(action, payload = {}, jwt = '') {
  const r = await edge(action, payload, jwt);
  assert.equal(r.status, 200, `${action} HTTP ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  assert.equal(r.data?.ok, true, `${action}: ${JSON.stringify(r.data).slice(0, 300)}`);
  return r.data.data;
}
const stamp = Date.now(); const email = `butler.bili.e2e.${stamp}@gmail.com`;
const password = `E2e-${crypto.randomBytes(18).toString('base64url')}!9`;
let userId = '';
try {
  const created = await http(`${BASE}/auth/v1/admin/users`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }, body: { email, password, email_confirm: true, user_metadata: { purpose: 'butler_bili_e2e_temporary' } } });
  assert.ok([200, 201].includes(created.status)); userId = created.data?.id || created.data?.user?.id; assert.ok(userId);
  const login = await http(`${BASE}/auth/v1/token?grant_type=password`, { headers: { apikey: ANON }, body: { email, password } });
  const jwt = login.data?.access_token; assert.ok(jwt);
  const node = await ok('node_register', { name: '临时真实B站只读联调节点', appVersion: 'e2e-bili' }, jwt);
  assert.match(node.token, /^[0-9a-f]{64}$/);
  const job = await ok('refresh_learning', {}, jwt);
  assert.equal(job.job_type, 'bili_discover');
  console.log('PASS 临时用户注册节点并排队真实只读检索任务');
  const polled = await pollOnce({ edgeUrl: EDGE, token: node.token, anonKey: ANON });
  assert.equal(polled.ok, true); assert.equal(polled.idle, false); assert.equal(polled.jobType, 'bili_discover');
  console.log(`PASS 本机节点使用真实扫码凭据完成只读检索并回传（job ${polled.jobId}）`);
  const snap = await ok('bootstrap', {}, jwt);
  const real = (snap.resources ?? []).filter((r) => r.demo === false);
  assert.ok(real.length >= 1, '真实候选应至少生成一张资源卡');
  assert.ok(real.every((r) => r.bvid && r.source_url?.startsWith('https://www.bilibili.com/video/') && r.embed_url?.startsWith('https://player.bilibili.com/player.html?bvid=')));
  assert.ok(real.every((r) => ['fr_zh', 'zh_fr', 'appreciation', 'foundation'].includes(r.module)));
  assert.ok(Array.isArray(snap.practice?.questions) && snap.practice.questions.length >= 3);
  assert.ok(Number(snap.budget?.monthlyUsed) > 0);
  assert.ok((snap.budget?.byFeature?.['资源总结'] ?? 0) > 0, '真实模型总结应入账');
  const titles = real.slice(0, 4).map((r) => `${r.module}:${r.title.slice(0, 36)}`);
  console.log('PASS 真实候选已筛选、模型总结、资源上架并生成练习');
  console.log('RESOURCES', JSON.stringify(titles));
  console.log(`LEDGER monthly=${snap.budget.monthlyUsed} byFeature=${JSON.stringify(snap.budget.byFeature)}`);
} finally {
  if (userId) {
    const del = await http(`${BASE}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
    console.log(del.status >= 200 && del.status < 300 ? 'CLEANUP 临时联调用户已删除' : `CLEANUP 失败 HTTP ${del.status}`);
  }
}
