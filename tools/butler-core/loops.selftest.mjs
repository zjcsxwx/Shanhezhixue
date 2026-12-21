import assert from 'node:assert/strict';
import { buildStyleGuide, classifyKnowledgePoint, parseTextbookPages, reviewSchedule } from '../../supabase/functions/_shared/learningLoops.ts';
import { deriveStudyTasks, nudgeSummary } from '../../supabase/functions/_shared/studyTasks.ts';
const parsed = parseTextbookPages('【第 1 页】\n词语与语境\n【第 3 页】\n翻译需要理解\n【第 3 页】\n重复页忽略');
assert.deepEqual(parsed.map((p) => p.page_no), [1, 3]); assert.match(parsed[1].content, /翻译需要理解/);
assert.deepEqual(parseTextbookPages('没有页标记的短文本'), []);
const now = Date.parse('2026-12-21T12:00:00Z'); const first = reviewSchedule('2026-12-21T10:00:00Z', 1, now); assert.equal(first.intervalDays, 1); assert.equal(first.due, false); assert.ok(first.hoursLeft > 0 && first.hoursLeft <= 24);
const due = reviewSchedule('2026-12-19T10:00:00Z', 1, now); assert.equal(due.due, true); assert.ok(due.overdueDays >= 1);
const third = reviewSchedule('2026-12-20T10:00:00Z', 3, now); assert.equal(third.intervalDays, 7); assert.equal(third.due, false);
const a = reviewSchedule('2026-12-21T10:00:00Z', 1, now); const b = reviewSchedule('2026-12-21T10:00:00Z', 1, now + 3600_000); assert.equal(a.due, false); assert.equal(b.due, false); assert.equal(b.hoursLeft, a.hoursLeft - 1, '时间流逝只改变到期显示，不产生新证据');
const guide = buildStyleGuide({ tone: '直接、克制', preferences: [{ label: '先问我怎么想', detail: '保留思考空间' }], excerpts: [{ title: '表达规则', excerpt: '先肯定具体判断，再给一条建议' }] });
assert.match(guide, /先问我怎么想/); assert.match(guide, /先肯定具体判断/); assert.match(guide, /绝不改变分数、正确答案、量规权重/); assert.match(guide, /只依据知识层教材与量规评分/);
const levels = {
  basicType: classifyKnowledgePoint({ title: '主语转换的三种类型', summary: '施受转换、抽象主体具体化与零主语补出', module: '成分转换' }),
  basicFeature: classifyKnowledgePoint({ title: '符际翻译的符号转换特征', summary: '非语言符号与语言符号的相互转化', module: 'fr_zh' }),
  strategy: classifyKnowledgePoint({ title: '汉语四字格的法译策略', summary: '文言结构语义解构与重组', module: 'zh_fr' }),
  imagery: classifyKnowledgePoint({ title: '文学意象的跨文化移植', summary: '保留修辞与可读性', module: 'appreciation' }),
  key: classifyKnowledgePoint({ title: '时态配合应用', summary: '主从句时态配合操作', module: 'zh_fr' }),
  modifier: classifyKnowledgePoint({ title: '限定词的情感渲染功能', summary: '通过形容词性限定词传递主观评价', module: 'grammar' }),
};
assert.equal(levels.basicType.level, 'foundation'); assert.equal(levels.basicFeature.level, 'foundation'); assert.equal(levels.strategy.level, 'challenge'); assert.equal(levels.imagery.level, 'challenge'); assert.equal(levels.key.level, 'key');
assert.equal(levels.modifier.level, 'foundation', '标题是功能/识记类时不应被摘要里的“评价”误判为赏析重难点');
assert.ok(levels.basicType.order < levels.key.order && levels.key.order < levels.strategy.order, '难度顺序必须是基础→重点→重难点');
const seeds = deriveStudyTasks({ papers: [{ id: 'p1', title: '变式整卷', status: 'ready', exam_type: '教材卷', duration_minutes: 90, total_score: 100, questions: [{}] }, { id: 'p2', title: '专项微卷', status: 'ready', exam_type: '错题专项', duration_minutes: 20, total_score: 30, questions: [{}, {}, {}], analysis: { target_weak_point: '四字格' } }], mastery: [{ title: '四字格', accuracy: 0, earned: 0, total: 30, level: 'challenge' }, { title: '基础类型', accuracy: 40, earned: 10, total: 25, level: 'foundation' }], pages: [{ docId: 'd1', title: '教材 · 测试教材', uncoveredPages: 10 }] });
assert.equal(seeds.filter((t) => t.task_kind === 'exam_paper' || t.task_kind === 'micro_drill').length, 2); assert.ok(seeds.find((t) => t.title === '教材学习与检验：《测试教材》待准备 10 页 · 内容已备 0 页').status === 'awaiting_evidence'); assert.ok(seeds.filter((t) => t.task_kind === 'recall').every((t) => t.status === 'awaiting_owner')); assert.ok(seeds.findIndex((t) => t.task_kind === 'textbook_pages') < seeds.findIndex((t) => t.task_kind === 'micro_drill'));
const nudge = nudgeSummary(seeds.map((t, i) => ({ ...t, id: String(i) }))); assert.equal(nudge.pending, 5); assert.equal(nudge.top.length, 3); assert.ok(nudge.minutes > 0);
console.log('learning loops PASS · page index parse · spaced schedule read-only passage of time · self-layer style with rubric boundary');
