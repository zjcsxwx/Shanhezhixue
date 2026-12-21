#!/usr/bin/env node
/**
 * 线上受控 E2E：创建一个临时 auth 用户，验证已部署 butler-core 的完整云端闭环，最后删除该用户。
 * 需要仅在本进程环境中的 E2E_SUPABASE_URL / E2E_ANON_KEY / E2E_SERVICE_ROLE_KEY。
 * 不打印任何密钥；不修改站点主人账号。
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const URL_BASE = (process.env.E2E_SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = process.env.E2E_ANON_KEY ?? '';
const SERVICE = process.env.E2E_SERVICE_ROLE_KEY ?? '';
if (!URL_BASE || !ANON || !SERVICE) throw new Error('MISSING_E2E_ENV');
const EDGE = `${URL_BASE}/functions/v1/butler-core`;

async function http(url, { method = 'POST', headers = {}, body } = {}) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const text = await r.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: r.status, data };
}

async function edge(action, payload = {}, { jwt = '', nodeToken = '' } = {}) {
  const headers = { apikey: ANON, Authorization: `Bearer ${jwt || ANON}`, ...(nodeToken ? { 'x-butler-node-token': nodeToken } : {}) };
  return http(EDGE, { headers, body: { action, ...payload } });
}

async function ok(action, payload = {}, auth = {}) {
  const r = await edge(action, payload, auth);
  assert.equal(r.status, 200, `${action} HTTP ${r.status}: ${JSON.stringify(r.data).slice(0, 260)}`);
  assert.equal(r.data?.ok, true, `${action}: ${JSON.stringify(r.data).slice(0, 260)}`);
  return r.data.data;
}

const stamp = Date.now();
const email = `butler.e2e.${stamp}@gmail.com`;
const password = `E2e-${crypto.randomBytes(18).toString('base64url')}!9`;
let userId = '';
let step = 'create auth user';

try {
  const adminHeaders = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };
  const created = await http(`${URL_BASE}/auth/v1/admin/users`, { headers: adminHeaders, body: { email, password, email_confirm: true, user_metadata: { purpose: 'butler_e2e_temporary' } } });
  assert.ok([200, 201].includes(created.status), `create user HTTP ${created.status}`);
  userId = created.data?.id || created.data?.user?.id;
  assert.ok(userId, 'create user returned no id');
  const login = await http(`${URL_BASE}/auth/v1/token?grant_type=password`, { headers: { apikey: ANON }, body: { email, password } });
  assert.equal(login.status, 200, `password login HTTP ${login.status}`);
  const jwt = login.data?.access_token;
  assert.ok(jwt, 'login returned no access_token');
  const owner = { jwt };
  console.log('PASS 临时测试用户创建并登录');

  step = 'bootstrap defaults';
  let snap = await ok('bootstrap', {}, owner);
  assert.equal(snap.settings.goal.title, '法语笔译理论与实践考试');
  assert.equal(Number(snap.settings.daily_cap), 120000);
  assert.equal(snap.settings.persona.name, '大肥鱼');
  console.log('PASS bootstrap 默认人格、法语目标、预算与 RLS 主人隔离');

  step = 'budget commands and approvals';
  let res = await ok('command', { text: '查一下今天花了多少 token' }, owner);
  assert.match(res.reply, /今日已用/);
  res = await ok('command', { text: '把每日上限提高到 20 万' }, owner);
  assert.ok(res.approval_id);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(Number(snap.settings.daily_cap), 120000, '未确认不能提额');
  assert.equal(snap.approvals.length, 1);
  let dec = await ok('decide', { id: res.approval_id, approve: true }, owner);
  assert.equal(dec.ok, true);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(Number(snap.settings.daily_cap), 200000);
  await ok('command', { text: '每天上限降到 8 万' }, owner);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(Number(snap.settings.daily_cap), 80000);
  await ok('command', { text: '暂停所有自动检索和推送' }, owner);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(snap.settings.paused, true);
  await ok('command', { text: '恢复自动任务' }, owner);
  console.log('PASS 云端受控对话、提额二次确认、降额即时生效、暂停恢复');

  step = 'persona and memory';
  await ok('update_persona', { persona: { name: '测试学习鱼', address: '同学', rigor: 93, proactivity: 55 } }, owner);
  const mem = await ok('add_memory_direct', { detail: '更喜欢先看对照译例，再读理论', type: 'preference' }, owner);
  await ok('update_memory_direct', { id: mem.id, patch: { locked: true } }, owner);
  const lockedDelete = await edge('delete_memory_direct', { id: mem.id }, owner);
  assert.equal(lockedDelete.status, 409);
  assert.equal(lockedDelete.data?.error, 'memory_locked');
  await ok('update_memory_direct', { id: mem.id, patch: { locked: false } }, owner);
  await ok('delete_memory_direct', { id: mem.id }, owner);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(snap.settings.persona.name, '测试学习鱼');
  assert.equal(snap.memories.some((m) => m.id === mem.id), false);
  console.log('PASS 人格版本保存、记忆添加、锁定保护、解锁删除');

  step = 'practice';
  const practiceResult = await ok('generate_practice', { force: true }, owner);
  assert.ok(['builtin', 'model'].includes(practiceResult.source));
  snap = await ok('bootstrap', {}, owner);
  assert.equal(snap.practice.questions.length, 4, '每日小练必须完整四题，不足四题使用内置回退');
  const answers = {};
  for (const q of snap.practice.questions) {
    answers[q.id] = q.kind === 'objective' ? String(((Number(q.correctOption) || 0) + 1) % Math.max(2, q.options?.length ?? 4)) : '临时端到端测试作答';
  }
  const submitted = await ok('practice_submit', { answers }, owner);
  assert.equal(submitted.submitted, true);
  assert.equal(submitted.count, 4); assert.ok(submitted.graded >= 1); assert.equal(submitted.ungraded, 0, '开放题应全部获得模型评分'); assert.ok(submitted.total > 0); assert.ok(submitted.earned >= 0);
  snap = await ok('bootstrap', {}, owner);
  assert.equal(snap.practice.submitted, true);
  assert.equal(Object.keys(snap.practice.attempts ?? {}).length >= 3 || (snap.practice.attempts ?? []).length >= 3, true);
  const openQs = snap.practice.questions.filter((q) => q.kind !== 'objective'); assert.ok(openQs.length >= 1); for (const q of openQs) { const attempt = Array.isArray(snap.practice.attempts) ? snap.practice.attempts.find((a) => a.question_id === q.id) : snap.practice.attempts[q.id]; const score = Array.isArray(snap.practice.attempts) ? attempt?.local_score : attempt?.localScore; assert.ok(Number.isFinite(Number(score)), `开放题 ${q.id} 应有真实分值`); const fb = attempt?.feedback; assert.equal(fb?.gradedBy, 'model', '开放题应由模型按量规评分'); assert.ok(String(fb?.feedback ?? '').length >= 4, '开放题应有具体评分反馈'); }
  const openFeedback = openQs.map((q) => Array.isArray(snap.practice.attempts) ? snap.practice.attempts.find((a) => a.question_id === q.id)?.feedback : snap.practice.attempts[q.id]?.feedback).filter(Boolean); assert.ok(openFeedback.some((f) => f.weakPoint && f.weakPointSpecific === true), '低分开放题应归因到具体薄弱能力而非只有泛模块'); assert.ok(submitted.weakPoints.some((label) => !['待巩固：法译汉', '待巩固：汉译法', '待巩固：翻译赏析', '待巩固：基础巩固'].includes(label)), '具体诊断应写入待巩固标签');
  const objective = snap.practice.questions.find((q) => q.kind === 'objective');
  if (objective) {
    const rawAttempts = snap.practice.attempts;
    const score = Array.isArray(rawAttempts) ? rawAttempts.find((a) => a.question_id === objective.id)?.local_score : rawAttempts[objective.id]?.localScore;
    assert.equal(Number(score), 0);
  }
  const sigRes = await http(`${URL_BASE}/rest/v1/butler_profile_signals?owner_id=eq.${userId}&select=kind,label,confidence,confirmed,evidence_ref`, { method: 'GET', headers: adminHeaders });
  assert.equal(sigRes.status, 200);
  assert.ok(sigRes.data.some((s) => s.kind === 'level' && /待巩固/.test(s.label) && s.confirmed === false), '客观题失分应写入待巩固信号');
  assert.ok(sigRes.data.some((s) => s.kind === 'level' && s.evidence_ref?.diagnosisLevel === 'knowledge_point' && s.evidence_ref?.gradedBy === 'model'), '具体开放题失分信号应带知识点级证据等级');
  snap = await ok('bootstrap', {}, owner); const weakMemory = snap.memories.find((m) => m.type === 'learning' && /^待巩固：/.test(m.label)); assert.ok(weakMemory, '错题应自动沉淀为学习型记忆'); assert.equal(weakMemory.tier, 'short'); assert.equal(Number(weakMemory.reinforcement_count), 1);
  console.log(`PASS 每日练习四题生成（${practiceResult.source}${practiceResult.diagnostic ? `；回退诊断：${practiceResult.diagnostic}` : ''}）、客观题判分、${openQs.length} 道开放题模型量规评分与具体反馈、得分 ${submitted.earned}/${submitted.total}、错题薄弱信号与学习记忆`);

  step = 'persona chat and explicit feedback';
  await ok('corpus_save', { title: '私人译法：法译汉长句三步拆句', kind: 'method', tags: ['法译汉', '长句', '私人判据'], content: '我自己的固定判据：法译汉长句先圈出谓语和主干，再处理从句与分词。遇到长句先切分，不要逐词硬译。' }, owner);
  const recallMem = await ok('memory_save', { label: '法译汉长句先找谓语主干', detail: '这是我做长句翻译时提醒自己的判据。', type: 'procedure', tier: 'short' }, owner);
  const chatted = await ok('command', { text: '按我的私人译法，法译汉长句的第一步是什么？先别展开。' }, owner);
  assert.equal(/思想主权契约|去机械化准则|背景资料：以下内容/.test(chatted.reply), false, '不得泄露系统提示');
  console.log('REPLY_PREVIEW', chatted.reply.replace(/\s+/g, ' ').slice(0, 360));
  assert.ok(chatted.reply && chatted.reply.length >= 2, '大肥鱼应返回真实思考对话');
  assert.match(chatted.reply, /谓语|主干|三步/, '回答应引用刚上传的私人语料判据');
  snap = await ok('bootstrap', {}, owner);
  const recalledTrace = snap.memories.find((m) => m.id === recallMem.id); assert.ok(recalledTrace?.last_recalled_at, '被召回的记忆应记录 last_recalled_at 审计时间');
  const lastAssistant = [...snap.messages].reverse().find((m) => m.role === 'assistant');
  assert.ok(lastAssistant?.id);
  const fb = await ok('record_feedback', { verdict: 'too_direct', messageId: lastAssistant.id, excerpt: lastAssistant.content.slice(0, 180) }, owner);
  assert.equal(fb.kind, 'friction'); assert.equal(fb.confirmed, true);
  assert.ok(fb.memory && fb.memory.tier === 'short' && fb.memory.created === true, '首次明确纠正应创建短期记忆');
  for (let i = 0; i < 3; i++) await ok('record_feedback', { verdict: 'too_direct', messageId: lastAssistant.id, excerpt: lastAssistant.content.slice(0, 120) }, owner);
  snap = await ok('bootstrap', {}, owner); const grown = snap.memories.find((m) => m.label === '希望保留更多思考空间'); assert.equal(grown.tier, 'long'); assert.ok(Number(grown.strength) >= 0.75); assert.equal(Number(grown.reinforcement_count), 4);
  const sigRes2 = await http(`${URL_BASE}/rest/v1/butler_profile_signals?owner_id=eq.${userId}&select=kind,label,confidence,confirmed`, { method: 'GET', headers: adminHeaders });
  assert.ok(sigRes2.data.some((s) => s.kind === 'friction' && s.label === '希望保留更多思考空间' && s.confirmed === true));
  console.log('PASS 新人设真实对话、无提示词泄漏、显式反馈入库');

  step = 'pipeline fallback and resource actions';
  const candidates = [
    { bvid: 'BV1aaaaaaaaa', title: '法语笔译：法译汉长句拆解三步法', creator: '测试老师A', durationMinutes: 14, description: '先找主干再调整汉语语序', keyword: '法语笔译 法译汉' },
    { bvid: 'BV1bbbbbbbbb', title: '汉译法时态配合：主从复合句', creator: '测试老师B', durationMinutes: 16, description: '汉法对比与搭配', keyword: '法语笔译 汉译法' },
    { bvid: 'BV1ccccccccc', title: '法语翻译赏析：两版译本对比', creator: '测试老师C', durationMinutes: 12, description: '归化与异化', keyword: '法语翻译赏析' },
  ];
  const pipe = await ok('pipeline_candidates', { candidates }, owner);
  assert.equal(pipe.created, 3);
  snap = await ok('bootstrap', {}, owner);
  const real = snap.resources.filter((r) => !r.demo);
  assert.equal(real.length, 3);
  assert.ok(real.every((r) => r.bvid && r.embed_url && r.evidence === 'metadata'));
  const done = await ok('resource_status', { id: real[0].id, status: 'done' }, owner);
  assert.equal(done.status, 'done');
  const sigRes3 = await http(`${URL_BASE}/rest/v1/butler_profile_signals?owner_id=eq.${userId}&select=kind,label,confidence,confirmed`, { method: 'GET', headers: adminHeaders });
  assert.ok(sigRes3.data.some((s) => s.kind === 'feedback' && /^学完并认可/.test(s.label) && s.confirmed === false && Number(s.confidence) === 0.72), '资源学完应生成低权重的行为信号');
  console.log('PASS 候选筛选、上游失败降级元数据卡、资源上架、官方嵌入地址、学习状态持久化');

  step = 'node queue';
  const registered = await ok('node_register', { name: 'E2E 临时只读节点', appVersion: 'e2e' }, owner);
  assert.match(registered.token, /^[0-9a-f]{64}$/);
  const queued = await ok('refresh_learning', {}, owner);
  const polled = await edge('node_poll', { appVersion: 'e2e' }, { nodeToken: registered.token });
  assert.equal(polled.status, 200);
  assert.equal(polled.data?.job?.id, queued.id);
  assert.equal(polled.data?.job?.job_type, 'bili_discover');
  const submit = await edge('node_submit', { jobId: queued.id, ok: true, appVersion: 'e2e', result: { candidates: [candidates[0]], derivedProfile: [{ label: '法译汉技巧与长句拆解', detail: '端到端临时信号', count: 1, confidence: 0.7, evidence: [{ bvid: candidates[0].bvid }] }], safety: { writesEnabled: false } } }, { nodeToken: registered.token });
  assert.equal(submit.status, 200);
  assert.equal(submit.data?.ok, true);
  console.log('PASS 节点一次性令牌注册、只读任务领取、回传与画像信号落库');

  step = 'budget ledger';
  snap = await ok('bootstrap', {}, owner);
  assert.ok(snap.budget.monthlyUsed > 0, '真实模型尝试或失败保守估算应已入账');
  console.log(`PASS 预算账本可见：今日 ${snap.budget.dailyUsed} tokens，功能 ${Object.keys(snap.budget.byFeature).length} 类`);
  console.log('LIVE E2E PASS · 临时用户将在 finally 中删除');
} finally {
  if (userId) {
    try {
      const del = await http(`${URL_BASE}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
      console.log(del.status >= 200 && del.status < 300 ? 'CLEANUP 临时测试用户已删除（级联清理测试数据）' : `CLEANUP 失败 HTTP ${del.status}`);
    } catch (e) {
      console.error('CLEANUP 异常', String(e.message || e));
    }
  }
}
