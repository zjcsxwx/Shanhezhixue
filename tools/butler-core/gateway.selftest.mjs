import assert from 'node:assert/strict';
import { estimateInputTokens, estimateReservation, parseJsonObject, stripThink } from '../../supabase/functions/_shared/modelGateway.ts';

const cjk = estimateInputTokens([{ role: 'user', content: '请用法语翻译这段汉语。' }]);
const ascii = estimateInputTokens([{ role: 'user', content: 'bonjour' }]);
assert.ok(cjk > ascii, '中文 token 估算应高于短英文');
assert.ok(estimateReservation([{ role: 'system', content: '规则' }, { role: 'user', content: '问题' }], 500) > 500);
assert.equal(stripThink('<think>私有推理</think>最终答案'), '最终答案');
assert.deepEqual(parseJsonObject('```json\n{"ok":true,"n":3}\n```'), { ok: true, n: 3 });
assert.deepEqual(parseJsonObject('说明：{"summary":"test"} 以上'), { summary: 'test' });
assert.throws(() => parseJsonObject('no object'), /MODEL_JSON_OBJECT_MISSING/);
console.log('model-gateway selftest PASS · reservation/JSON parsing/think stripping');
