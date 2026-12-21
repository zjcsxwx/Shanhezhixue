import assert from 'node:assert/strict';
import { BiliReadOnlyClient, deriveInterestSignals, extractWbiKeys, normalizeFavorite, signWbi } from './lib/bili-readonly.mjs';
import { BiliRiskError, ReadGuard, assertReadOnlyAction, backoffMs, credentialSummary, redactSecrets, riskCodeOf } from './lib/safety.mjs';

// 1. 写操作在能力边界之外
assert.equal(assertReadOnlyAction('favoriteItems'), 'favoriteItems');
for (const bad of ['comment', 'dm', 'dynamic', 'like', 'coin', 'follow', 'favorite-add', 'live-send']) {
  assert.throws(() => assertReadOnlyAction(bad), /BLOCKED_NON_READ_ONLY_ACTION/);
}
const protoMethods = Object.getOwnPropertyNames(BiliReadOnlyClient.prototype);
for (const forbidden of ['comment', 'sendDm', 'postDynamic', 'like', 'follow', 'addFavorite', 'deleteFavorite']) {
  assert.equal(protoMethods.includes(forbidden), false);
}

// 2. 日志与错误绝不带出秘密
const sample = {
  cookie: 'SESSDATA=abcd1234567890secret; bili_jct=0123456789abcdef0123456789abcdef; buvid3=xyz',
  authorization: 'Bearer super-secret-token',
  message: 'SESSDATA=abcd1234567890secret failed',
};
const redacted = redactSecrets(sample);
assert.equal(redacted.includes('abcd1234567890secret'), false);
assert.equal(redacted.includes('super-secret-token'), false);
const summary = credentialSummary({ sessdata: 'a'.repeat(40), bili_jct: 'b'.repeat(32), buvid3: 'c' });
assert.deepEqual(summary.sessdata, { present: true, length: 40 });
assert.equal(JSON.stringify(summary).includes('a'.repeat(40)), false);

// 3. 风控退避与只读预算
assert.equal(riskCodeOf(-352), -352);
assert.equal(riskCodeOf(-412), -412);
assert.equal(riskCodeOf(0), null);
assert.ok(backoffMs('HTTP_412', 1) > backoffMs('HTTP_429', 1));
let clock = 1_000_000;
const waits = [];
const guard = new ReadGuard({ minGapMs: 1500, hourly: 3, daily: 5, now: () => clock, sleep: async (ms) => { waits.push(ms); clock += ms; } });
await guard.schedule(async () => { clock += 10; return 'a'; });
await guard.schedule(async () => { clock += 10; return 'b'; });
await guard.schedule(async () => { clock += 10; return 'c'; });
assert.equal(waits.length, 2);
assert.equal(waits[0], 1490);
assert.ok(waits[1] >= 1480 && waits[1] <= 1500);
await assert.rejects(() => guard.schedule(async () => 'd'), (e) => e instanceof BiliRiskError && e.code === 'local_hourly_cap' && /READ_HOURLY_BUDGET_EXHAUSTED/.test(e.message));

// 4. 收藏与画像证据归一化
const item = normalizeFavorite({ bvid: 'BV1xx411c7mD', title: '法译汉长句拆解', upper: { name: '示例老师' }, duration: '12:34', tname: '法语', fav_time: 1795340000 });
assert.equal(item.durationMinutes, 13);
assert.equal(item.creator, '示例老师');
const signals = deriveInterestSignals([
  { ...item, intro: '法语长句与法译汉技巧' },
  { bvid: 'BVdemo2', title: '汉译法时态与搭配', intro: '', tags: ['汉译法'] },
  { bvid: 'BVdemo3', title: '两句译本对比赏析', intro: '归化与异化', tags: [] },
]);
assert.equal(signals.length, 3);
assert.ok(signals.find((s) => s.label === '法译汉技巧与长句拆解').evidence[0].bvid.startsWith('BV'));
assert.ok(signals.every((s) => s.confidence <= 0.95));

// 5. WBI 签名纯函数
const fakeKeys = '0'.repeat(32) + '1'.repeat(32);
const keys = extractWbiKeys(`https://i0.hdslb.com/bfs/wbi/${fakeKeys.slice(0, 32)}.png`, `https://i0.hdslb.com/bfs/wbi/${fakeKeys.slice(32)}.png`);
assert.equal(keys.mixinKey.length, 32);
const signed = signWbi({ search_type: 'video', keyword: '法语笔译' }, keys.mixinKey, 1700000000);
assert.match(signed, /wts=1700000000/);
assert.match(signed, /&w_rid=[0-9a-f]{32}$/);

console.log(`bili-node selftest PASS · ${protoMethods.length} prototype members · zero write methods · ${signals.length} profile signals`);
