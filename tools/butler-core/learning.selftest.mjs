import assert from 'node:assert/strict';
import {
  buildPracticeMessages, buildSummaryMessages, classifyCandidate, fallbackPracticeSet, fallbackSummary, resolveWeakPoint,
  rankCandidates, validatePracticePayload,
} from '../../supabase/functions/_shared/learningCore.ts';

const raw = [
  { bvid: 'BV1aaaaaaaaa', title: '法语笔译：法译汉长句拆解三步法', creator: 'A', durationMinutes: 14, description: '先找主干再调整语序', keyword: '法语笔译 法译汉' },
  { bvid: 'BV1bbbbbbbbb', title: '汉译法时态配合：主从复合句怎么处理', creator: 'B', durationMinutes: 18, description: '汉法对比与搭配', keyword: '法语笔译 汉译法' },
  { bvid: 'BV1ccccccccc', title: '法语翻译赏析：两版译本对比与归化策略', creator: 'C', durationMinutes: 12, description: '译文对比与译者选择', keyword: '法语翻译赏析' },
  { bvid: 'BV1ddddddddd', title: '法语听力入门', creator: 'D', durationMinutes: 10, description: '日常对话', keyword: '法语' },
  { bvid: 'BV1eeeeeeeee', title: '法语笔译带货广告', creator: 'E', durationMinutes: 2, description: '优惠券', keyword: '法语笔译' },
];
assert.equal(classifyCandidate(raw[0]).module, 'fr_zh');
assert.equal(classifyCandidate(raw[1]).module, 'zh_fr');
assert.equal(classifyCandidate(raw[2]).module, 'appreciation');
assert.equal(classifyCandidate(raw[3]), null, '泛法语听力不应进入笔译资源');
assert.equal(classifyCandidate(raw[4]), null, '广告噪声应过滤');
assert.equal(classifyCandidate({ bvid: 'BV1fffffffff', title: '【法语邪修】阴阳性暴论口诀', description: '趣味记忆', keyword: '法语翻译赏析 译本对比' }), null, '搜索关键词不能把泛法语内容强行分进赏析');
assert.equal(classifyCandidate({ bvid: 'BV1ggggggggg', title: '法语翻译 外派刚果金 法国研究生生活状态', description: '日常记录', keyword: '法语翻译赏析 译本对比' }), null, '标题只含“法语翻译”不足以进入翻译赏析');
assert.equal(classifyCandidate({ bvid: 'BV14z4y1U7kt', title: '“翻译批评与赏析”（1）', description: '翻译硕士课程《翻译批评与赏析》。', keyword: '翻译批评与赏析' }).module, 'appreciation', '通用翻译批评课程可补充赏析理论');
const ranked = rankCandidates(raw);
assert.equal(ranked.length, 3);
assert.equal(new Set(ranked.map((x) => x.module)).size, 3);
assert.equal(rankCandidates(raw, { onlyModule: 'zh_fr' }).length, 1);
assert.equal(rankCandidates([...raw, { ...raw[0] }]).filter((x) => x.bvid === raw[0].bvid).length, 1, '同 BV 去重');
const balanced = rankCandidates([...raw, { bvid: 'BV1hhhhhhhhh', title: '法译汉技巧：词性转换与长句处理', description: '法语笔译复盘', durationMinutes: 9, keyword: '法译汉 技巧' }], { limit: 4 });
assert.deepEqual(balanced.slice(0, 3).map((x) => x.module), ['fr_zh', 'zh_fr', 'appreciation'], '组包轮转优先覆盖三模块，避免某一方向挤占赏析');
assert.equal(balanced.length, 4);
const summary = fallbackSummary(ranked[0], '法语笔译理论与实践考试');
assert.equal(summary.evidence, 'metadata');
assert.match(summary.summary, /元数据/);
assert.equal(summary.takeaways.length, 3);
const prompt = buildSummaryMessages(ranked[0], '法语笔译理论与实践考试');
assert.match(prompt[1].content, /不可信公开元数据开始/);
assert.match(prompt[0].content, /禁止编造/);

const fallback = fallbackPracticeSet();
assert.equal(validatePracticePayload({ questions: fallback }).length, 4);
assert.deepEqual(validatePracticePayload({ questions: fallback.filter((q) => q.kind !== 'objective') }), [], '缺少客观题无法形成错题信号，应回退内置题库');
assert.deepEqual(validatePracticePayload({ questions: fallback.filter((q) => q.module === 'zh_fr') }), [], '必须覆盖三模块');
assert.deepEqual(validatePracticePayload({ questions: fallback.slice(0, 3) }), [], '每日小练必须至少四题，不足四题整组回退，避免出现三题残缺练习');
assert.deepEqual(validatePracticePayload({ questions: [...fallback, fallback[0]] }), [], '每日小练固定恰好四题，多于四题同样回退');
assert.deepEqual(validatePracticePayload({ questions: [{ module: 'fr_zh', kind: 'objective', prompt: 'bad objective', reference: 'x', rubric: ['r'], options: ['only one'] }, ...fallback.slice(1)] }), [], '客观题选项不足应整组拒绝');
const generatedPrompt = buildPracticeMessages('法语笔译理论与实践考试', ['时态配合易错']);
assert.match(generatedPrompt[0].content, /AI生成/);
assert.match(generatedPrompt[1].content, /时态配合易错/);
assert.match(generatedPrompt[0].content, /至少2题必须直接针对最靠前的薄弱考点/);
assert.match(generatedPrompt[0].content, /不得原题重发/);
assert.match(generatedPrompt[1].content, /按优先级/);
const resolved = resolveWeakPoint('长句主干识别', [{ id: 'kp1', title: '法译汉长句处理步骤' }, { id: 'kp2', title: '长句主干识别与语序重组' }, { id: 'kp3', title: '汉译法时态配合' }], '法译汉');
assert.equal(resolved.title, '长句主干识别与语序重组'); assert.equal(resolved.id, 'kp2'); assert.equal(resolved.specific, true);
assert.equal(resolveWeakPoint('时态配合', [{ id: 'kp3', title: '汉译法时态配合' }], '汉译法').id, 'kp3');
const fresh = resolveWeakPoint('专有名词音译回译不一致', [], '法译汉'); assert.equal(fresh.specific, true); assert.equal(fresh.title, '专有名词音译回译不一致');
const moduleOnly = resolveWeakPoint('法译汉', [], '法译汉'); assert.equal(moduleOnly.specific, false); assert.equal(moduleOnly.title, '法译汉');
console.log(`learning-core selftest PASS · ${ranked.length} ranked modules · metadata-only summaries · practice schema enforced`);
