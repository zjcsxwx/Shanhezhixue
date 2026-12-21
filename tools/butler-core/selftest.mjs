import assert from 'node:assert/strict';
import { createInitialButlerState } from '../../src/lib/butlerSeed.ts';
import {
  formatTokens,
  generateDailyBundle,
  handleButlerCommand,
  resolveApproval,
  submitPractice,
} from '../../src/lib/butlerEngine.ts';

const state = createInitialButlerState();
assert.equal(state.goal.title, '法语笔译理论与实践考试');
assert.equal(state.resources.length, 4);
assert.ok(state.practice.questions.some((q) => q.module === 'fr_zh'));
assert.ok(state.practice.questions.some((q) => q.module === 'zh_fr'));
assert.ok(state.practice.questions.some((q) => q.module === 'appreciation'));

// 预算：降额即时生效，提额二次确认
const lowered = handleButlerCommand(state, '这个月每天 token 上限降到 8 万');
assert.equal(state.budget.dailyCap, 80_000);
assert.match(lowered.reply, /已把每日上限/);
const usedBefore = state.budget.dailyUsed;
const raised = handleButlerCommand(state, '把每日上限提高到 20 万');
assert.equal(state.budget.dailyCap, 80_000, '未确认前不能提高上限');
assert.ok(raised.approval);
assert.equal(state.pendingApprovals.length, 1);
assert.ok(state.budget.dailyUsed > usedBefore, '对话调用应进入模拟账本');
const approved = resolveApproval(state, raised.approval.id, true);
assert.equal(approved.ok, true);
assert.equal(state.budget.dailyCap, 200_000);
assert.equal(state.pendingApprovals.length, 0);

// 暂停、恢复、限定模块
handleButlerCommand(state, '暂停所有自动检索和推送');
assert.equal(state.paused, true);
const blocked = generateDailyBundle(state, 'manual');
assert.equal(blocked.ok, false);
handleButlerCommand(state, '今天只看翻译赏析');
assert.equal(state.onlyModule, 'appreciation');
handleButlerCommand(state, '恢复全部模块');
assert.equal(state.onlyModule, null);
handleButlerCommand(state, '恢复自动任务');
assert.equal(state.paused, false);
const generated = generateDailyBundle(state, 'manual');
assert.equal(generated.ok, true);
assert.ok(state.budget.byFeature['资源总结'] > 0);

// 删除记忆需要确认
const forget = handleButlerCommand(state, '忘掉我不喜欢长视频这件事');
assert.ok(forget.approval);
const memId = String(forget.approval.payload.memoryId);
assert.ok(state.memories.some((m) => m.id === memId));
resolveApproval(state, forget.approval.id, true);
assert.equal(state.memories.some((m) => m.id === memId), false);

// 目标修改需要确认
const goal = handleButlerCommand(state, '把目标改成下月法语笔译考试，每天 30 分钟');
assert.ok(goal.approval);
resolveApproval(state, goal.approval.id, true);
assert.match(state.goal.title, /下月法语笔译考试/);
assert.equal(state.goal.dailyMinutes, 30);

// 练习三模块与客观题本地判分
state.practice.questions.forEach((q) => {
  state.practice.attempts[q.id] = { answer: q.kind === 'objective' ? String(q.correctOption) : '本地演示作答', submittedAt: '', referenceSeen: false };
});
submitPractice(state);
assert.equal(state.practice.submitted, true);
const objective = state.practice.questions.find((q) => q.kind === 'objective');
assert.equal(state.practice.attempts[objective.id].localScore, objective.maxScore);

assert.equal(formatTokens(120000), '12 万');
assert.match(handleButlerCommand(state, '查一下今天花了多少 token').reply, /今日已用/);
console.log('butler-engine selftest PASS · budget/approval/persona-memory/practice/commands');
