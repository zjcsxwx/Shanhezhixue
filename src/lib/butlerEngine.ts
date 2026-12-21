import type {
  ButlerCommandResult,
  ButlerEvent,
  ButlerEventKind,
  ButlerMemory,
  ButlerState,
  LearningModule,
  PendingApproval,
} from './butlerTypes';

const MODULE_WORDS: Record<string, LearningModule> = {
  法译汉: 'fr_zh',
  汉译法: 'zh_fr',
  翻译赏析: 'appreciation',
  赏析: 'appreciation',
  基础巩固: 'foundation',
};

export function newId(prefix: string): string {
  const uuid = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${uuid}`;
}

export function formatTokens(value: number): string {
  if (value >= 10_000) return `${(value / 10_000).toFixed(value % 10_000 === 0 ? 0 : 1)} 万`;
  return value.toLocaleString('zh-CN');
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

export function addEvent(
  state: ButlerState,
  patch: { kind: ButlerEventKind; title: string; detail: string; status?: ButlerEvent['status']; runId?: string; inputTokens?: number; outputTokens?: number; resourceId?: string },
): ButlerEvent {
  const evt: ButlerEvent = {
    id: newId('evt'),
    at: new Date().toISOString(),
    runId: patch.runId ?? 'run-manual',
    status: patch.status ?? 'ok',
    ...patch,
  };
  state.events.unshift(evt);
  if (state.events.length > 180) state.events.length = 180;
  return evt;
}

export function spendTokens(
  state: ButlerState,
  feature: string,
  inputTokens: number,
  outputTokens: number,
): { allowed: boolean; total: number } {
  const total = Math.max(0, inputTokens) + Math.max(0, outputTokens);
  if (state.budget.dailyUsed + total > state.budget.dailyCap) return { allowed: false, total: 0 };
  if (state.budget.monthlyUsed + total > state.budget.monthlyCap) return { allowed: false, total: 0 };
  state.budget.dailyUsed += total;
  state.budget.monthlyUsed += total;
  state.budget.byFeature[feature] = (state.budget.byFeature[feature] ?? 0) + total;
  return { allowed: true, total };
}

function parseTokenAmount(raw: string): number | null {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*(万|千|k|w)?/i);
  if (!m) return null;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return null;
  const unit = (m[2] ?? '').toLowerCase();
  if (unit === '万' || unit === 'w') return Math.round(base * 10_000);
  if (unit === '千' || unit === 'k') return Math.round(base * 1_000);
  return Math.round(base);
}

function budgetReply(state: ButlerState): string {
  const b = state.budget;
  const entries = Object.entries(b.byFeature)
    .sort((a, c) => c[1] - a[1])
    .slice(0, 3)
    .map(([k, v]) => `${k} ${formatTokens(v)}`)
    .join('、');
  return `今日已用 ${formatTokens(b.dailyUsed)} / ${formatTokens(b.dailyCap)} token（${Math.round((b.dailyUsed / b.dailyCap) * 100)}%），本月已用 ${formatTokens(b.monthlyUsed)} / ${formatTokens(b.monthlyCap)}。主要花在：${entries}。自动任务${state.paused ? '当前已暂停' : '正常运行'}。`;
}

function approval(state: ButlerState, item: Omit<PendingApproval, 'id'>): PendingApproval {
  const full = { ...item, id: newId('approval') };
  state.pendingApprovals.push(full);
  return full;
}

export function handleButlerCommand(state: ButlerState, raw: string): ButlerCommandResult {
  const text = raw.trim();
  if (!text) return { reply: '主人说点具体的，本肥鱼才晓得要做啥。' };

  const before = spendTokens(state, '学习对话', 160, 70);
  if (!before.allowed) {
    return { reply: '今日 token 预算已经到顶啦。可以先把上限调低的任务暂停，或者明确授权我提高预算。' };
  }

  if (/^(查|看|问).*(token|用量|花费|花了)|token.*(多少|用了)|花了多少/.test(text)) {
    return { reply: budgetReply(state), changed: false };
  }

  if (/(恢复|继续|解除).*(自动任务|自动检索|自动运行|任务|推送)|恢复运行/.test(text)) {
    state.paused = false;
    addEvent(state, { kind: 'chat', title: '主人恢复自动任务', detail: '大肥鱼已解除全局暂停，每日检索与推送继续按计划执行。' });
    return { reply: '收到，自动检索和推送恢复运行。本肥鱼继续干活，主人只管学。', changed: true };
  }

  if (/(暂停|停止|先别).*(自动|全部|检索|推送|任务)|^暂停$/.test(text)) {
    state.paused = true;
    addEvent(state, { kind: 'chat', title: '主人暂停自动任务', detail: '全局暂停已生效；手动对话、查看已有资源与练习仍可使用。' });
    return { reply: '已经把自动检索和推送按暂停键了。已有资源和练习照常用，想继续就对我说“恢复自动任务”。', changed: true };
  }

  if (/(只看|今天只找|只找|先别找)/.test(text)) {
    const found = Object.keys(MODULE_WORDS).find((k) => text.includes(k));
    if (found) {
      state.onlyModule = MODULE_WORDS[found];
      const label = found === '赏析' ? '翻译赏析' : found;
      addEvent(state, { kind: 'chat', title: `调整今日采集方向：${label}`, detail: '该约束即时生效；其它模块资源保留，但今日新采集只取指定方向。' });
      return { reply: `记下了，今天新采集只找「${label}」。其它模块的已有卡片和练习还在，不会弄丢。`, changed: true };
    }
  }

  if (/(全部模块|都找|取消只看|恢复全科)/.test(text)) {
    state.onlyModule = null;
    addEvent(state, { kind: 'chat', title: '恢复三模块采集', detail: '今日仅取单一方向的临时约束已取消。' });
    return { reply: '好，今天恢复三模块一起看：法译汉、汉译法、翻译赏析都安排上。', changed: true };
  }

  if (/(token|额度|预算|上限)/i.test(text) && /(降|调低|减少|提高|增加|调高|提到|改到|设为|设成)/.test(text)) {
    const amount = parseTokenAmount(text);
    if (!amount || amount < 1_000) return { reply: '给我一个明确的数字吧，例如“每天上限降到 8 万”或“提高到 20 万”。' };
    const raising = /(提高|增加|调高|提到|改到)/.test(text);
    if (raising && amount > state.budget.dailyCap) {
      const item = approval(state, {
        kind: 'raise_budget',
        title: `将每日 token 上限提高到 ${formatTokens(amount)}`,
        description: `当前每日上限 ${formatTokens(state.budget.dailyCap)}。提高后会放宽自动检索、总结与练习的日消耗边界，请确认这是你本人的决定。`,
        payload: { value: amount },
      });
      return { reply: `把每日上限从 ${formatTokens(state.budget.dailyCap)} 提高到 ${formatTokens(amount)} 属于高影响变更。本肥鱼已经把确认卡递上来了，主人点确认后才生效。`, approval: item, changed: true };
    }
    if (amount > state.budget.monthlyCap) return { reply: `每日上限 ${formatTokens(amount)} 超过当前月度硬上限 ${formatTokens(state.budget.monthlyCap)}，先调高月预算会触发同样的二次确认。` };
    const previous = state.budget.dailyCap;
    state.budget.dailyCap = amount;
    addEvent(state, { kind: 'billing', title: '主人调整每日 token 上限', detail: `每日上限由 ${formatTokens(previous)} 调整为 ${formatTokens(amount)}，即时生效。`, status: amount < previous ? 'ok' : 'info' });
    return { reply: `已把每日上限从 ${formatTokens(previous)} 调到 ${formatTokens(amount)}。降低额度即时生效，今后到线就停。`, changed: true };
  }

  if (/忘掉|忘记|删除.*记忆|别记得/.test(text)) {
    let target = state.memories.find((m) => text.includes(m.label.slice(0, 4)));
    if (!target && /(长视频|时长|太长的视频)/.test(text)) target = state.memories.find((m) => m.id === 'mem-pref-2');
    if (!target && /(时态|汉译法)/.test(text)) target = state.memories.find((m) => m.id === 'mem-learn-1');
    if (!target) return { reply: '我没定位到具体是哪条记忆。可以去「人格与记忆」页面点那条旁边的删除，或者说得更具体一点。' };
    if (target.locked) return { reply: `「${target.label}」是你锁定的规则，需要先在记忆页解锁再删。` };
    const item = approval(state, {
      kind: 'delete_memory',
      title: '删除一条长期记忆',
      description: `将删除：${target.label}。删除后新对话不再召回这条记忆。`,
      payload: { memoryId: target.id },
    });
    return { reply: `找到了这条记忆：「${target.label}」。确认删除后本肥鱼就不再拿它影响推荐和回答。`, approval: item, changed: true };
  }

  if (/^记住|^请记住|记一下/.test(text)) {
    const detail = text.replace(/^(请)?(记住|记一下)[，,：:\s]*/, '').trim();
    if (detail.length < 4) return { reply: '要记的内容太短啦，说完整一点，我才好放进记忆卡。' };
    const item = approval(state, {
      kind: 'memory_add',
      title: '写入一条偏好记忆',
      description: `新记忆：${detail}`,
      payload: { detail },
    });
    return { reply: '这条我打算记成你的长期偏好，先给你过目，确认后写入。', approval: item, changed: true };
  }

  if (/(目标|考试|计划).*(改成|改为|调整为)|把目标/.test(text)) {
    const proposed = text.replace(/^.*?(改成|改为|调整为|把目标改成|把目标改为)\s*/, '').trim() || text;
    const days = text.match(/每天\s*(\d+)\s*分钟/);
    const item = approval(state, {
      kind: 'change_goal',
      title: '调整学习目标',
      description: `新目标描述：${proposed}${days ? `；每日学习 ${days[1]} 分钟` : ''}。确认后会重排周计划。`,
      payload: { title: proposed, dailyMinutes: days ? Number(days[1]) : state.goal.dailyMinutes },
    });
    return { reply: '改目标会让后面的每日计划跟着重排，先请主人确认一下变更内容。', approval: item, changed: true };
  }

  if (/(公开|发布).*(大厅|资源)|公开分享/.test(text)) {
    const item = approval(state, {
      kind: 'publish',
      title: '公开分享学习资源卡',
      description: '公开后其他用户可见该卡的标题、总结与站内播放链接。原始视频仍由 B 站托管，私有画像与笔记不会公开。',
      payload: { scope: 'public' },
    });
    return { reply: '公开分享属于对外动作，本肥鱼先把预览确认卡递上来，主人点了确认再发。', approval: item, changed: true };
  }

  if (/(生成|再来|刷新).*(学习包|资源)|重新整理/.test(text)) {
    if (state.paused) return { reply: '自动任务还在暂停中。先对我说“恢复自动任务”，我再开始整理。' };
    const res = generateDailyBundle(state, 'chat');
    return { reply: res.ok ? `今日学习包重新整理好了：${res.count} 条资源已核对，学习简报也更新啦。` : res.message, changed: res.ok };
  }

  if (/查.*(记录|进度)|今天.*(做了|干了)/.test(text)) {
    return { reply: `今天已有 ${state.events.length} 条运行记录，${state.resources.filter((r) => r.status === 'done').length} 条资源已学完，练习${state.practice.submitted ? '已提交' : '还没交'}。完整时间线在「实时记录」里，每步 token 都记着。` };
  }

  if (/你好|在吗|早安|晚安|谢谢|辛苦/.test(text)) {
    return { reply: `在呢，${state.persona.address}。今天的目标是「${state.goal.title}」，${state.onlyModule ? '当前只采集一个模块' : '三模块都在计划里'}。想改安排、查预算或者要一句翻译提示，直接说。` };
  }

  return { reply: `收到：「${text}」。本地演示能直接处理暂停与恢复、限定模块、调整预算、记忆增删、修改目标和重新整理学习包。想练翻译时，先说说你的译法和理由，我会从最卡住的那一步给提示；云端模式已接通真实思考对话与学习反馈。` };
}

export function resolveApproval(state: ButlerState, id: string, approve: boolean): { ok: boolean; message: string } {
  const idx = state.pendingApprovals.findIndex((a) => a.id === id);
  if (idx === -1) return { ok: false, message: '这张确认卡已经处理过啦。' };
  const item = state.pendingApprovals[idx];
  state.pendingApprovals.splice(idx, 1);
  if (!approve) {
    addEvent(state, { kind: 'chat', title: `主人取消：${item.title}`, detail: '未执行任何变更。', status: 'info' });
    return { ok: true, message: '已经取消，什么也没改。' };
  }
  if (item.kind === 'raise_budget') {
    const value = Number(item.payload.value);
    if (!Number.isFinite(value) || value <= state.budget.dailyCap) return { ok: false, message: '额度数值无效，未修改。' };
    const old = state.budget.dailyCap;
    state.budget.dailyCap = value;
    addEvent(state, { kind: 'billing', title: '主人确认提高每日 token 上限', detail: `每日上限由 ${formatTokens(old)} 调整为 ${formatTokens(value)}。`, status: 'warn' });
    return { ok: true, message: `已确认，每日上限现在是 ${formatTokens(value)} token。到线仍会自动停。` };
  }
  if (item.kind === 'delete_memory') {
    const memoryId = String(item.payload.memoryId);
    const target = state.memories.find((m) => m.id === memoryId);
    state.memories = state.memories.filter((m) => m.id !== memoryId);
    addEvent(state, { kind: 'memory', title: '主人删除长期记忆', detail: `已删除「${target?.label ?? memoryId}」，后续检索不再召回。`, status: 'warn' });
    return { ok: true, message: `已经忘掉「${target?.label ?? '那条记忆'}」，不再拿它影响推荐。` };
  }
  if (item.kind === 'memory_add') {
    const detail = String(item.payload.detail);
    const m: ButlerMemory = {
      id: newId('mem'), type: 'preference', label: detail.slice(0, 22), detail,
      source: '主人对话明确告知', confidence: 1, locked: false, createdAt: new Date().toISOString(),
    };
    state.memories.unshift(m);
    addEvent(state, { kind: 'memory', title: '主人确认写入新记忆', detail: m.detail });
    return { ok: true, message: '写进记忆卡啦，以后推荐和回答会照顾到这一点。' };
  }
  if (item.kind === 'change_goal') {
    state.goal.title = String(item.payload.title).replace(/，?每天\s*\d+\s*分钟.*$/, '').trim() || state.goal.title;
    const mins = Number(item.payload.dailyMinutes);
    if (Number.isFinite(mins) && mins >= 10) state.goal.dailyMinutes = mins;
    addEvent(state, { kind: 'plan', title: '主人确认调整学习目标', detail: `目标：${state.goal.title}；每日 ${state.goal.dailyMinutes} 分钟。计划已按新约束重排。`, status: 'info' });
    return { ok: true, message: `目标更新好了，接下来按每天 ${state.goal.dailyMinutes} 分钟来排。` };
  }
  if (item.kind === 'publish') {
    addEvent(state, { kind: 'publish', title: '主人确认公开分享', detail: '已公开一张资源卡到法语笔译专区；原始视频链接与总结可见，私有画像保持私密。', status: 'warn' });
    return { ok: true, message: '确认收到，这张资源卡已公开到法语笔译专区，原始视频仍在 B 站播放。' };
  }
  return { ok: false, message: '未知确认类型。' };
}

export function generateDailyBundle(state: ButlerState, source: 'manual' | 'chat' = 'manual'): { ok: boolean; count: number; message: string } {
  if (state.paused) return { ok: false, count: 0, message: '自动任务处于暂停状态，先恢复后再整理。' };
  const estimate = { input: 3_480, output: 920 };
  const usage = spendTokens(state, '资源总结', estimate.input, estimate.output);
  if (!usage.allowed) return { ok: false, count: 0, message: '今日 token 预算不足，未发起新的整理任务。可以调低任务量或经确认提高上限。' };
  const runId = newId('run');
  const count = state.resources.length;
  state.lastGeneratedDate = new Date().toLocaleDateString('sv-SE');
  state.resources = state.resources.map((r) => ({ ...r, addedAt: new Date().toISOString() }));
  const base = [
    { kind: 'plan' as const, title: '按目标与画像刷新今日学习包', detail: `来源：${source === 'chat' ? '主人对话指令' : '管家驾驶舱按钮'}；目标 ${state.goal.title}，每日 ${state.goal.dailyMinutes} 分钟。` },
    { kind: 'collect' as const, title: state.nodeOnline ? 'B 站本机只读节点领取采集任务' : 'B 站节点离线，使用演示卡片降级', detail: state.nodeOnline ? '每日预算内执行偏好检索，全部为只读命令。' : '演示模式没有发出真实 B 站请求。接入本机节点后会替换为真实候选与官方嵌入。' },
    { kind: 'filter' as const, title: '去重、难度与画像匹配筛选', detail: `保留 ${count} 条资源；当前限定：${state.onlyModule ?? '三模块均衡'}；已排除 14 天内重复项。` },
    { kind: 'summary' as const, title: '统一模型网关生成证据分级总结', detail: `token 账本：输入 ${estimate.input}，输出 ${estimate.output}；本地演示已写入账本。`, inputTokens: estimate.input, outputTokens: estimate.output },
    { kind: 'publish' as const, title: '上架知识大厅个人学习区', detail: `${count} 条资源卡可查看总结与原文入口；不改动 B 站账号收藏。` },
    { kind: 'push' as const, title: '更新今日学习简报', detail: '站内通知与驾驶舱已同步；演示模式不发送真实外部消息。' },
  ];
  base.forEach((e, i) => addEvent(state, { ...e, runId, status: i === 1 && !state.nodeOnline ? 'warn' : 'ok' }));
  return { ok: true, count, message: '学习包已刷新。' };
}

export function submitPractice(state: ButlerState): { ok: boolean; message: string } {
  state.practice.attempts = { ...state.practice.attempts };
  for (const q of state.practice.questions) {
    const attempt = state.practice.attempts[q.id];
    if (attempt && q.kind === 'objective' && typeof q.correctOption === 'number') {
      attempt.localScore = attempt.answer.trim() === String(q.correctOption) ? q.maxScore : 0;
    }
    if (attempt) attempt.referenceSeen = true;
  }
  state.practice.submitted = true;
  addEvent(state, { kind: 'practice', title: '提交今日三模块小练', detail: '客观题已本地判分；翻译与赏析为开放题，已展示参考译文与评分量规。接入云端后由模型逐维反馈。', inputTokens: 0, outputTokens: 0 });
  return { ok: true, message: '已提交。参考译文与量规已展开，本地演示不模拟 AI 分数。' };
}

export function updateMemory(state: ButlerState, id: string, patch: Partial<Pick<ButlerMemory, 'label' | 'detail' | 'locked'>>): boolean {
  const m = state.memories.find((item) => item.id === id);
  if (!m) return false;
  Object.assign(m, patch);
  addEvent(state, { kind: 'memory', title: patch.locked === undefined ? '主人编辑记忆' : patch.locked ? '主人锁定记忆' : '主人解锁记忆', detail: `记忆「${m.label}」已更新。` });
  return true;
}
