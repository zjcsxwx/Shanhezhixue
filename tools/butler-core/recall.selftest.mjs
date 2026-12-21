import assert from 'node:assert/strict';
import { buildCorpusContext, selectCorpusExcerpts } from '../../supabase/functions/_shared/corpusRecall.ts';
import { selectRelevantMemories } from '../../supabase/functions/_shared/memoryRecall.ts';
const docs = [
  { id: '1', title: '法译汉长句拆解方法', kind: 'method', tags: ['法译汉', '长句'], content: '先找谓语和主干，再识别关系从句、分词短语与插入语，最后重组汉语语序。', status: 'active' },
  { id: '2', title: '写作倾向与偏好', kind: 'method', tags: ['写作'], content: '结论先行，证据回原文，避免防御性语气。', status: 'active' },
  { id: '3', title: '归档文档', content: '法译汉长句', status: 'archived' },
  { id: '4', title: '美食记录', content: '今天吃了牛肉面，很香。', status: 'active' },
];
const r = selectCorpusExcerpts('我法译汉长句总是语序很乱，怎么办？', docs, 2);
assert.equal(r[0].id, '1'); assert.match(r[0].excerpt, /谓语和主干/); assert.equal(r.some((x) => x.id === '3'), false, '归档不召回'); assert.equal(r.some((x) => x.id === '4'), false);
assert.ok(r.length <= 2);
const block = buildCorpusContext(r); assert.match(block, /仅作背景证据/); assert.match(block, /不补造原文/); assert.match(block, /法译汉长句拆解方法/);
assert.equal(selectCorpusExcerpts('', docs).length, 0); assert.equal(buildCorpusContext([]), '');
assert.ok(selectCorpusExcerpts('la traduction exige comprendre', [{ title: 'Méthode', content: 'La traduction exige de comprendre le texte.', status: 'active' }]).length === 1, '拉丁词也可召回');
console.log('recall selftest PASS · Chinese bigram + Latin recall · ranking · archived filtered · bounded untrusted context');
const memories = [
  { id: 'a', label: '喜欢先自己判断', detail: '做翻译题前先写出理由', locked: false, confidence: 0.7, updated_at: '2026-12-20' },
  { id: 'b', label: '偏好短句冷幽默', detail: '不要客服腔', locked: true, confidence: 1, updated_at: '2026-12-01' },
  { id: 'c', label: '待巩固：法译汉', detail: '法译汉长句先找谓语主干', locked: false, confidence: 0.82, updated_at: '2026-12-21' },
  { id: 'd', label: '待巩固：汉译法', detail: '汉译法注意时态搭配', locked: false, confidence: 0.82, updated_at: '2026-12-21' },
];
const picked = selectRelevantMemories('法译汉长句我总找不准谓语，怎么办？', memories, 2);
assert.equal(picked[0].id, 'c', '应优先召回与问题相关的错题记忆'); assert.equal(picked.some((m) => m.id === 'd'), false);
const fallback = selectRelevantMemories('你好', memories, 2); assert.equal(fallback[0].id, 'b', '无词法命中时锁定高置信优先');
const deduped = selectRelevantMemories('', [...memories, { ...memories[0] }], 8); assert.equal(deduped.length, 4, '相同 id 的重复记忆只召回一次'); assert.equal(deduped.filter((m) => m.id === 'a').length, 1);
console.log('memory recall PASS · query relevance first · locked fallback · dedupe · bounded count');
const layeredExcerpt = selectCorpusExcerpts('法译汉长句步骤', [{ title: '教材 · 词语与语境', kind: 'method', content: '法译汉长句先找谓语主干。', layer: 'knowledge' }], 1);
assert.match(buildCorpusContext(layeredExcerpt), /知识层·教材/);
assert.match(buildCorpusContext([{ title: '我的自传', kind: 'note', excerpt: '真实经历', score: 1 }]), /自我层·个人资料/);
console.log('corpus layers PASS · self layer marked as personal profile, knowledge layer marked as textbook evidence');
