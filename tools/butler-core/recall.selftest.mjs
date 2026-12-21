import assert from 'node:assert/strict';
import { buildCorpusContext, selectCorpusExcerpts } from '../../supabase/functions/_shared/corpusRecall.ts';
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
