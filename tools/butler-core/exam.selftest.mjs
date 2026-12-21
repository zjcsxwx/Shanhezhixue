import assert from 'node:assert/strict';
import { canonicalizeDiagnosis, fallbackAnalysis, gradeObjective, parseBlueprint, sampleText, validateExamPayload } from '../../supabase/functions/_shared/examCore.ts';
import { recommendNextExam } from '../../src/lib/examRecommend.ts';
const bp = parseBlueprint('单项选择|2|5|客观\n法译汉|1|20|主观'); assert.equal(bp.length, 2); assert.equal(bp[0].objective, true); assert.equal(bp[1].objective, false);
assert.equal(parseBlueprint('').length, 0); assert.equal(parseBlueprint('判断题|99|999').at(0).count, 20); assert.throws(() => parseBlueprint(Array(12).fill('单选|10|5').join('\n')), /too_many/);
const payload = { knowledge_points: [{ id: 'kp1', title: '法译汉长句主干', summary: '先找谓语主干', module: 'fr_zh', source_title: '测试教材', evidence_quote: '先找谓语' }, { id: 'kp2', title: '汉译法时态配合', summary: '主从时态配合' }], questions: [
  { id: 'q1', type: '单项选择', module: 'fr_zh', knowledge_point_id: 'kp1', prompt: '下列哪项先做？', options: ['查词典', '找谓语主干', '逐词翻译'], correctOption: 1, reference: 'B，先找主干', rubric: ['选择正确'], maxScore: 5 },
  { id: 'q2', type: '单项选择', prompt: '归化策略指？', options: ['保留形式', '贴近目的语'], correctOption: 1, reference: 'B', maxScore: 5 },
  { id: 'q3', type: '法译汉', module: 'fr_zh', knowledge_point_id: 'kp1', prompt: '翻译句子', sourceText: 'La traduction exige de comprendre.', reference: '翻译需要理解。', rubric: ['主干准确', '语序自然'], maxScore: 20 },
] };
const valid = validateExamPayload(payload, bp); assert.equal(valid.questions.length, 3); assert.equal(valid.questions[0].objective, true); assert.equal(valid.questions[2].objective, false); assert.equal(valid.questions[1].knowledgePointId, 'kp1', '未知考点回退第一个有效考点');
const camelRaw = payload.questions.map((q) => ({ ...q, knowledgePointId: q.knowledge_point_id, knowledge_point_id: undefined })); camelRaw[1].knowledgePointId = 'kp2'; const camel = validateExamPayload({ ...payload, questions: camelRaw }, bp); assert.equal(camel.questions[1].knowledgePointId, 'kp2', '已有题目 camelCase 绑定必须保留'); assert.equal(camel.questions[2].knowledgePointId, 'kp1');
assert.equal(validateExamPayload({ ...payload, questions: payload.questions.filter((q) => q.type !== '法译汉') }, bp).questions.length, 0, '缺少蓝图题型整卷拒绝');
let grades = gradeObjective(valid.questions, { q1: '1', q2: '0', q3: '我的译文' }); assert.equal(grades[0].score, 5); assert.equal(grades[1].score, 0); assert.equal(grades[2].verdict, 'ungraded');
grades[2] = { ...grades[2], score: 14, verdict: 'partial', feedback: '主干正确，语序可改' };
const analysis = fallbackAnalysis(valid.questions, grades, valid.points); assert.match(analysis.summary, /19\/30/); assert.equal(analysis.weak_points.length, 2); assert.equal(analysis.mistake_examples[0].question_id, 'q2'); assert.match(analysis.mistake_examples[1].why_wrong, /主干正确/); assert.match(analysis.next_actions[0], /法译汉长句主干|归化/);
assert.equal(gradeObjective([valid.questions[0]], {}).at(0).score, 0);
const longText = 'BEGIN' + 'a'.repeat(1000) + 'CENTER' + 'b'.repeat(999) + 'FINISH'; const sampled = sampleText(longText, 300); assert.ok(sampled.length <= 300); assert.ok(sampled.includes('BEGIN') && sampled.includes('CENTER') && sampled.includes('FINISH'), '长教材应同时抽样开头、中段、结尾'); assert.equal(sampleText('短教材原文', 300), '短教材原文');
const mappedQuestions = valid.questions.map((q) => q.id === 'q2' ? { ...q, knowledgePointId: 'kp2' } : q); const diag = canonicalizeDiagnosis({ weak_points: [{ knowledge_point_id: 'kp2', title: '模型自拟名称' }, { title: '时态配合' }], mistake_examples: [{ question_id: 'q2', knowledge_point: '别名' }] }, mappedQuestions, valid.points); assert.equal(diag.weak_points[0].title, '汉译法时态配合'); assert.equal(diag.weak_points[1].title, '汉译法时态配合'); assert.equal(diag.mistake_examples[0].knowledge_point, '汉译法时态配合', '错题例题按题号归并到同一规范考点');
const masteryLow = [{ title: '汉语四字格的法译策略', accuracy: 0, attempts: 1, earned: 0, total: 25, status: '待巩固' }, { title: '主语转换', accuracy: 0, attempts: 1, earned: 0, total: 20, status: '待巩固' }]; const submittedPaper = { id: 'p1', title: '原卷', status: 'submitted', exam_type: '教材卷', analysis: { weak_points: [{ title: '汉语四字格的法译策略' }, { title: '主语转换' }] } };
const existingMicro = { id: 'm1', title: '汉语四字格 · 专项纠错微卷', status: 'ready', exam_type: '错题专项', analysis: { target_weak_point: '汉语四字格的法译策略' } };
const rec1 = recommendNextExam([submittedPaper, existingMicro], masteryLow); assert.equal(rec1.kind, 'existing_micro'); assert.equal(rec1.paperId, 'm1', '已有同目标 ready 微卷应复用');
const rec2 = recommendNextExam([submittedPaper], masteryLow); assert.equal(rec2.kind, 'generate_micro'); assert.equal(rec2.paperId, 'p1'); assert.equal(rec2.knowledgePoint, '汉语四字格的法译策略');
const variant = { id: 'v1', title: '变式整卷', status: 'ready', exam_type: '教材卷', analysis: { target_weak_points: ['汉语四字格的法译策略'] } }; const rec3 = recommendNextExam([submittedPaper, variant], masteryLow); assert.equal(rec3.kind, 'existing_variant'); assert.equal(rec3.paperId, 'v1');
assert.equal(recommendNextExam([submittedPaper], [{ ...masteryLow[0], accuracy: 75, status: '基本掌握' }]).kind, 'generate_paper');
const archivedMicro = { ...existingMicro, status: 'archived' }; assert.equal(recommendNextExam([submittedPaper, archivedMicro], masteryLow).kind, 'generate_micro', '归档微卷不算已有待做');
console.log('exam selftest PASS · blueprint parse · mixed objective/open validation · grading · weak points · next-exam recommendation');
