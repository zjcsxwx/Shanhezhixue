import assert from 'node:assert/strict';
import { createInitialButlerState } from '../../src/lib/butlerSeed.ts';
import { mapCloudSnapshot } from '../../src/lib/butlerCloudMap.ts';

const fallback = createInitialButlerState();
const raw = {
  settings: { persona: { name: '测试鱼', rigor: 91 }, goal: { title: '法语笔译期末考试', dailyMinutes: 35 }, paused: true, only_module: 'zh_fr' },
  budget: { dailyCap: 90000, monthlyCap: 900000, dailyUsed: 12000, monthlyUsed: 45000, byFeature: { '学习对话': 12000 } },
    resources: [{ id: 'r1', title: '汉译法时态', creator: '老师', module: 'zh_fr', format: 'video', duration_minutes: 18, summary: '元数据摘要', takeaways: ['a','b'], evidence: 'metadata', verification_status: 'verified', reason: '薄弱项', status: 'new', search_keyword: '汉译法', bvid: 'BV1aaaaaaaaa', added_at: '2026-12-21T00:00:00Z' }],
  events: [{ id: 9, created_at: '2026-12-21T00:01:00Z', kind: 'collect', title: '采集完成', detail: '只读', status: 'error', run_id: 'job-1', input_tokens: 0, output_tokens: 0 }],
  memories: [{ id: 'm1', type: 'working', label: '临时', detail: 'x', source: '', confidence: 0.5, locked: false, created_at: '2026-12-21T00:00:00Z' }],
  messages: [{ id: 'msg1', role: 'assistant', content: '你好', created_at: '2026-12-21T00:02:00Z' }],
  approvals: [{ id: 'a1', kind: 'raise_budget', title: '提额', description: '说明', payload: { value: 200000 } }],
  practice: { practice_date: '2026-12-21', title: '云端小练', questions: [{ id: 'q1', module: 'fr_zh', kind: 'translate', prompt: 'p', reference: 'r', rubric: ['x'], maxScore: 10 }], submitted: true, attempts: [{ question_id: 'q1', answer: '译文', local_score: null, reference_seen: true, submitted_at: '2026-12-21T01:00:00Z' }] },
  nodes: [{ id: 'n1', status: 'online', last_seen_at: new Date().toISOString() }],
};
const mapped = mapCloudSnapshot(raw, fallback);
assert.equal(mapped.persona.name, '测试鱼');
assert.equal(mapped.persona.address, fallback.persona.address, '未返回的人格字段保留默认');
assert.equal(mapped.goal.title, '法语笔译期末考试');
assert.equal(mapped.paused, true);
assert.equal(mapped.onlyModule, 'zh_fr');
assert.equal(mapped.demoMode, false);
assert.equal(mapped.resources[0].bvid, 'BV1aaaaaaaaa');
assert.equal(mapped.resources[0].embedUrl, undefined, '无嵌入地址时保留空，由 UI 降级外链');
assert.equal(mapped.resources[0].durationMinutes, 18);
assert.equal(mapped.events[0].status, 'warn', '服务端 error 映射为安全 UI 状态');
assert.equal(mapped.memories[0].type, 'event');
assert.equal(mapped.pendingApprovals[0].kind, 'raise_budget');
assert.equal(mapped.pendingApprovals[0].id, 'a1');
assert.equal(mapped.practice.title, '云端小练');
assert.equal(mapped.practice.attempts.q1.answer, '译文');
assert.equal(mapped.practice.attempts.q1.localScore, undefined);
assert.equal(mapped.nodeOnline, true);
assert.equal(mapped.budget.byFeature['学习对话'], 12000);
assert.equal(mapped.resources.some((r) => r.demo), false, '云端空/真实资源不混入演示资源');
console.log('cloud-map selftest PASS · snapshot mapping · defaults · node heartbeat · no demo leakage');
