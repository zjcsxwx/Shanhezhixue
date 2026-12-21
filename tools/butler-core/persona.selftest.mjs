import assert from 'node:assert/strict';
import { DEFAULT_PERSONA, PERSONA_SCHEMA_VERSION, buildButlerChatPrompt, buildClassroomPersona, cleanPersonaReply, normalizePersona } from '../../supabase/functions/_shared/dafeiyuPersona.ts';
import { feedbackEvidenceMemory, feedbackToSignal, mistakeEvidenceMemory, practiceMistakeSignal } from '../../supabase/functions/_shared/preferenceLearning.ts';

const p = normalizePersona({ name: '大肥鱼', selfName: '本肥鱼', tone: '嘴馋傲娇', rigor: 80, proactivity: 50, boundaries: ['不替主人写完整答案'] });
assert.equal(p.schemaVersion, PERSONA_SCHEMA_VERSION);
assert.equal(p.selfName, '我');
assert.match(p.tone, /清醒、克制/);
assert.ok(p.values.some((v) => v.includes('可证伪')));
const custom = normalizePersona({ ...DEFAULT_PERSONA, tone: '冷静', values: ['证据优先'], proactivity: 30 });
assert.equal(custom.tone, '冷静');
assert.deepEqual(custom.values, ['证据优先']);
assert.equal(custom.rigor, DEFAULT_PERSONA.rigor);

const chat = buildButlerChatPrompt({ persona: p, goal: '法语笔译考试', memories: [{ label: '先让我自己判断', locked: true, type: 'preference' }], signals: [{ kind: 'friction', label: '希望保留思考空间', confidence: 0.95, confirmed: false }] });
for (const key of ['思想主权契约', '查事实、找资料、要操作步骤时准确直答', '直接给答案、给示范、赶时间', '不替主人虚构', '最小反例', '去机械化准则', '已锁定', '行为推断，待验证', '背景资料']) assert.ok(chat.includes(key), `chat prompt missing ${key}`);
assert.ok(chat.includes('不加任何思考阶段标签') && chat.includes('不编造书名、作者、页码、引文') && chat.includes('未经核验的口语频率'), '必须禁止内部阶段标签与伪造出处');
assert.ok(chat.includes('啊') === false);
const classroom = buildClassroomPersona({ persona: p, goal: '法语笔译' });
for (const key of ['课堂模式', '禁止趁机代讲一整段答案', '保持安静', '思想主权契约']) assert.ok(classroom.includes(key), `classroom prompt missing ${key}`);

const direct = feedbackToSignal('too_direct', '', 'msg-1', '这段参考译文如下');
assert.equal(direct.kind, 'friction'); assert.equal(direct.confirmed, true); assert.match(direct.detail, /先问我的判断/); assert.equal(direct.evidence_ref.messageId, 'msg-1');
assert.equal(feedbackToSignal('off_tone', '少用感叹号', '', '').kind, 'format');
assert.equal(feedbackToSignal('helpful', '', '', '').kind, 'feedback');
assert.equal(feedbackToSignal('wrong', '时态说错', '', '').kind, 'feedback');
assert.equal(feedbackToSignal('made_up', '', '', ''), null);
assert.equal(feedbackToSignal('too_vague', 'x'.repeat(800), '', '').detail.length, 500);

const q = { id: 'foundation-4', module: 'foundation', kind: 'objective', prompt: '哪一项体现归化？', correctOption: 1 };
assert.equal(practiceMistakeSignal(q, '1'), null);
const miss = practiceMistakeSignal(q, '0');
assert.equal(miss.kind, 'level'); assert.equal(miss.confirmed, false); assert.match(miss.label, /翻译基础/); assert.equal(miss.evidence_ref.questionId, 'foundation-4');
assert.equal(practiceMistakeSignal({ ...q, kind: 'translate' }, '任意'), null);
const fm = feedbackEvidenceMemory('too_direct', direct, 'msg-1'); assert.equal(fm.type, 'preference'); assert.equal(fm.label, '希望保留更多思考空间'); assert.equal(fm.evidenceRef.messageId, 'msg-1');
assert.equal(feedbackEvidenceMemory('wrong', feedbackToSignal('wrong', '有错', '', ''), ''), null, '事实纠错不自动固化为方法记忆');
const mm = mistakeEvidenceMemory(miss); assert.equal(mm.type, 'learning'); assert.equal(mm.label, '待巩固：翻译基础'); assert.equal(mm.evidenceRef.source, 'practice_attempt');
assert.equal(cleanPersonaReply('（先确认判断）你觉得卡在哪？（等回答后给缺口）先说你的译法。'), '你觉得卡在哪？先说你的译法。');
assert.equal(cleanPersonaReply('这里有两种译法（口语里常见省略主语），你选哪一种？'), '这里有两种译法（口语里常见省略主语），你选哪一种？', '正常括注不受影响');
console.log('persona selftest PASS · cognitive contract · legacy migration · Socratic fallback · explicit feedback · mistake signals');
