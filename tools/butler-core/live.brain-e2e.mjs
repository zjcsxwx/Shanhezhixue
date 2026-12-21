#!/usr/bin/env node
/** 线上脑图工作区受控验收：临时用户验证三层记忆进化、语料上传编辑、双轨计划、自主迭代与回退，结束即删除。 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const BASE = (process.env.E2E_SUPABASE_URL ?? '').replace(/\/$/, ''); const ANON = process.env.E2E_ANON_KEY ?? ''; const SERVICE = process.env.E2E_SERVICE_ROLE_KEY ?? '';
if (!BASE || !ANON || !SERVICE) throw new Error('MISSING_E2E_ENV');
const EDGE = `${BASE}/functions/v1/butler-core`;
async function http(url, { method = 'POST', headers = {}, body } = {}) { const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(120000) }); const text = await r.text(); let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; } return { status: r.status, data }; }
async function edge(action, payload = {}, jwt = '') { return http(EDGE, { headers: { apikey: ANON, Authorization: `Bearer ${jwt || ANON}` }, body: { action, ...payload } }); }
async function ok(action, payload = {}, jwt = '') { const r = await edge(action, payload, jwt); assert.equal(r.status, 200, `${action} HTTP ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`); assert.equal(r.data?.ok, true, `${action}: ${JSON.stringify(r.data).slice(0, 300)}`); return r.data.data; }
const stamp = Date.now(); const email = `butler.brain.e2e.${stamp}@gmail.com`; const password = `E2e-${crypto.randomBytes(18).toString('base64url')}!9`; let userId = '';
try {
  const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };
  const created = await http(`${BASE}/auth/v1/admin/users`, { headers: admin, body: { email, password, email_confirm: true, user_metadata: { purpose: 'butler_brain_e2e_temporary' } } }); assert.ok([200,201].includes(created.status)); userId = created.data?.id || created.data?.user?.id; assert.ok(userId);
  const login = await http(`${BASE}/auth/v1/token?grant_type=password`, { headers: { apikey: ANON }, body: { email, password } }); const jwt = login.data?.access_token; assert.ok(jwt);
  let b = await ok('brain_bootstrap', {}, jwt); assert.ok(b.persona.values?.length >= 3); assert.equal(b.plans.length, 0); console.log('PASS 云端脑图初始化、人格价值与空状态');

  const mem = await ok('memory_save', { label: '法译汉先找谓语', detail: '长句先找谓语和主干，再处理从句。', type: 'procedure', tier: 'short' }, jwt);
  assert.equal(mem.tier, 'short'); assert.equal(Number(mem.strength), 0.55);
  let r1 = await ok('memory_reinforce', { id: mem.id }, jwt); assert.equal(r1.to, 'short'); assert.equal(r1.promoted, false);
  let r2 = await ok('memory_reinforce', { id: mem.id }, jwt); assert.equal(r2.from, 'short'); assert.equal(r2.to, 'long'); assert.equal(r2.promoted, true);
  let r3 = await ok('memory_reinforce', { id: mem.id }, jwt); assert.equal(r3.from, 'long'); assert.equal(r3.to, 'foundation'); assert.equal(r3.promoted, true); assert.equal(r3.memory.locked, true);
  await ok('memory_save', { id: mem.id, detail: '长句先找谓语和主干，再识别关系从句、分词短语与插入语，最后重组汉语语序。' }, jwt);
  console.log('PASS 短期→长期→底层记忆进化、强度阈值、底层自动锁定、在线编辑');

  const c1 = await ok('corpus_save', { title: '法译汉长句拆解方法', kind: 'method', tags: ['法译汉','长句'], content: '先找谓语，再判断修饰关系。', source_name: '自建笔记.md' }, jwt);
  const c2 = await ok('corpus_save', { title: '待归档语料', kind: 'note', tags: '测试，临时', content: '这份稍后归档。' }, jwt);
  const c3 = await ok('corpus_save', { id: c1.id, title: '法译汉长句拆解方法 v2', kind: 'method', tags: ['法译汉','长句','主语'], content: '先找谓语，再判断修饰关系，最后检查主语是否省略。' }, jwt); assert.equal(c3.title, '法译汉长句拆解方法 v2');
  await ok('corpus_delete', { id: c2.id }, jwt);
  b = await ok('brain_bootstrap', {}, jwt); assert.equal(b.corpus.filter((x) => x.status === 'active').length, 1); assert.deepEqual(b.corpus.find((x) => x.status === 'active').tags, ['法译汉','长句','主语']); console.log('PASS 在线上传、查看、编辑、标签与归档语料');

  const generated = await ok('plan_generate', { title: '法语笔译冲刺', goal: '一个月内提高法译汉长句准确性', planType: 'owner' }, jwt); assert.ok(generated.items.length >= 3); console.log(`PASS 在线生成计划草案（${generated.source}，${generated.items.length} 步）`);
  const ownerPlan = await ok('plan_save', { planType: 'owner', title: '我的冲刺计划', goal: '本周完成五个法译汉练习', status: 'active', items: [{ title: '完成最近一组法译汉并整理错因', detail: '写出三条判断依据' }, { title: '选择下一周复习路线', detail: '在专项突破与综合模拟之间做取舍' }] }, jwt);
  const ot1 = await ok('plan_tick', { id: ownerPlan.id }, jwt); assert.equal(ot1.run.action, 'step_started'); assert.equal(ot1.run.actor, 'owner');
  const ot2 = await ok('plan_tick', { id: ownerPlan.id }, jwt); assert.equal(ot2.awaitingChoice?.status, 'pending'); assert.ok(ot2.awaitingChoice.options.length >= 2); assert.equal(ot2.run.action, 'choice_requested');
  const waitingAgain = await ok('plan_tick', { id: ownerPlan.id }, jwt); assert.equal(waitingAgain.awaitingChoice.id, ot2.awaitingChoice.id, '待选择时重复 tick 不调用模型也不前进');
  const picked = await ok('plan_choose', { choiceId: ot2.awaitingChoice.id, optionIndex: 0 }, jwt); assert.equal(picked.selectedIndex, 0);
  const ot3 = await ok('plan_tick', { id: ownerPlan.id }, jwt); assert.equal(ot3.run.action, 'step_started');
  console.log('PASS 主人计划自动推进、遇到多方案暂停、重复 tick 不前进、主人选择后继续');
  const auto = await ok('plan_save', { planType: 'autonomous', title: '大肥鱼自主复习策略', goal: '自主诊断薄弱点并迭代出题策略', status: 'active', items: [{ title: '扫描近期错题', detail: '生成薄弱点列表' }, { title: '生成变式练习', detail: '检查三模块覆盖' }] }, jwt);
  const t1 = await ok('plan_tick', { id: auto.id }, jwt); assert.equal(t1.run.action, 'step_started'); assert.equal(t1.plan.version, 1);
  const t2 = await ok('plan_tick', { id: auto.id }, jwt); assert.equal(t2.run.action, 'step_complete_next_started');
  const t3 = await ok('plan_tick', { id: auto.id }, jwt); assert.equal(t3.run.action, 'cycle_iterated'); assert.equal(t3.plan.version, 2); assert.equal(t3.plan.auto_cycles, 1); assert.equal(t3.done, false);
  b = await ok('brain_bootstrap', {}, jwt); let autoNow = b.plans.find((p) => p.id === auto.id); let autoItems = b.items.filter((i) => i.plan_id === auto.id); assert.equal(autoItems.length, 4); assert.equal(autoItems[0].status, 'done'); assert.equal(autoItems[2].status, 'in_progress'); assert.ok(autoItems[0].result && autoItems[0].result.length > 5, '自主步骤完成应产生真实执行结果'); assert.ok(['model','failed_closed'].includes(autoItems[0].result_meta?.executor)); assert.equal(b.runs.filter((r) => r.plan_id === auto.id).length, 4); assert.equal(b.revisions.filter((r) => r.plan_id === auto.id).length, 2); console.log(`PASS 自主步骤执行产出（${autoItems[0].result_meta?.executor}）与两 tick 推进、自动复盘迭代 v2`);
  const searchA = await ok('plan_save', { planType: 'autonomous', title: '检索任务去重 A', goal: '验证真实采集排队', status: 'active', items: [{ title: '检索并筛选法译汉学习资料', detail: '只读采集三模块候选' }] }, jwt);
  const searchB = await ok('plan_save', { planType: 'autonomous', title: '检索任务去重 B', goal: '验证复用未完成任务', status: 'active', items: [{ title: '检索并筛选法译汉学习资料', detail: '只读采集三模块候选' }] }, jwt);
  await ok('plan_tick', { id: searchA.id }, jwt); const sa2 = await ok('plan_tick', { id: searchA.id }, jwt); assert.equal(sa2.run.action, 'cycle_iterated');
  await ok('plan_tick', { id: searchB.id }, jwt); const sb2 = await ok('plan_tick', { id: searchB.id }, jwt); assert.equal(sb2.run.action, 'cycle_iterated');
  b = await ok('brain_bootstrap', {}, jwt); const a1 = b.items.find((i) => i.plan_id === searchA.id && i.title.includes('检索')); const brec = b.items.find((i) => i.plan_id === searchB.id && i.title.includes('检索')); assert.equal(a1.result_meta.executor, 'bilibili_readonly_queue'); assert.equal(a1.result_meta.reused, false); assert.ok(a1.result_meta.jobId); assert.equal(brec.result_meta.reused, true); assert.equal(brec.result_meta.jobId, a1.result_meta.jobId); console.log('PASS 自主检索步骤真实排队 B 站只读任务，第二份计划复用未完成任务不重复入队');
  const race = await ok('plan_save', { planType: 'autonomous', title: '并发推进租约测试', goal: '同一计划只允许一个执行器运行', status: 'active', items: [{ title: '复盘最近一次练习并写出改进策略', detail: '基于真实输入，模型产出较慢以暴露并发' }] }, jwt);
  await ok('plan_tick', { id: race.id }, jwt);
  const [raceA, raceB] = await Promise.all([edge('plan_tick', { id: race.id }, jwt), edge('plan_tick', { id: race.id }, jwt)]); const codes = [raceA.status, raceB.status].sort((a, b) => a - b); assert.deepEqual(codes, [200, 409], `并发 tick 应一个成功一个被租约拒绝，实际 ${codes}`); const denied = raceA.status === 409 ? raceA : raceB; assert.equal(denied.data?.error, 'plan_tick_busy'); console.log('PASS 并发 tick 租约互斥：一个执行模型，另一个 409 plan_tick_busy，无重复产出');
  const rb = await ok('plan_rollback', { id: auto.id, version: 1 }, jwt); assert.equal(rb.plan.version, 3); b = await ok('brain_bootstrap', {}, jwt); autoNow = b.plans.find((p) => p.id === auto.id); autoItems = b.items.filter((i) => i.plan_id === auto.id); assert.equal(autoNow.version, 3); assert.equal(autoItems.length, 2); assert.ok(autoItems.every((i) => i.status === 'pending')); assert.equal(b.revisions.filter((r) => r.plan_id === auto.id).length, 3); assert.equal(b.runs.filter((r) => r.plan_id === auto.id && r.action === 'plan_rolled_back').length, 1); console.log('PASS 回退到 v1 生成新 v3，步骤恢复且 v1/v2/v3 历史与运行日志全部保留');
} finally {
  if (userId) { const del = await http(`${BASE}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } }); console.log(del.status >= 200 && del.status < 300 ? 'CLEANUP 临时脑图测试用户已删除（级联清理）' : `CLEANUP 失败 HTTP ${del.status}`); }
}
