/** 大肥鱼脑图工作区纯规则：记忆层级进化、计划快照、自主推进与回退。 */
export type MemoryTier = 'short' | 'long' | 'foundation';
export const TIER_LABEL: Record<MemoryTier, string> = { short: '短期记忆', long: '长期记忆', foundation: '底层记忆' };

export function normalizeTier(value: unknown): MemoryTier {
  return value === 'short' || value === 'foundation' ? value : 'long';
}

/** 每次强化增加强度并处理晋升：短期→长期阈 .75；长期→底层阈 .90，晋升底层后锁定。 */
export function reinforceMemory(tierRaw: unknown, strengthRaw: unknown, amount = 0.15) {
  let tier = normalizeTier(tierRaw);
  let strength = Math.max(0, Math.min(1, Number.isFinite(Number(strengthRaw)) ? Number(strengthRaw) : 0.65));
  strength = Math.min(1, Math.round((strength + amount) * 1000) / 1000);
  let promoted = false;
  if (tier === 'short' && strength >= 0.75) { tier = 'long'; promoted = true; }
  else if (tier === 'long' && strength >= 0.9) { tier = 'foundation'; promoted = true; }
  return { tier, strength, promoted };
}

export interface PlanItemDraft { title: string; detail?: string; status?: 'pending' | 'in_progress' | 'done' | 'blocked'; result?: string; result_meta?: Record<string, unknown> }
export function normalizePlanItems(input: unknown, limit = 24): PlanItemDraft[] {
  if (!Array.isArray(input)) return [];
  const out: PlanItemDraft[] = [];
  for (const raw of input.slice(0, limit)) {
    if (typeof raw === 'string') { const title = raw.trim().slice(0, 160); if (title) out.push({ title, detail: '' }); continue; }
    const title = String((raw as any)?.title ?? '').trim().slice(0, 160);
    if (!title) continue;
    const detail = String((raw as any)?.detail ?? '').trim().slice(0, 800);
    const status = ['pending', 'in_progress', 'done', 'blocked'].includes((raw as any)?.status) ? (raw as any).status : 'pending';
    out.push({ title, detail, status, result: typeof (raw as any)?.result === 'string' ? (raw as any).result.slice(0, 2000) : '', result_meta: (raw as any)?.result_meta && typeof (raw as any).result_meta === 'object' ? (raw as any).result_meta : {} });
  }
  return out;
}

const TEMPLATES: Record<'owner' | 'autonomous', string[]> = {
  owner: ['明确本周要解决的一个具体问题', '精读一份材料并写下自己的判断与证据', '用法译汉检验一处理解偏差', '用汉译法复用一条表达策略', '复盘错题并用自己的话重写判据'],
  autonomous: ['扫描近期学习记录，定位最薄弱的一个环节', '检索并筛选一份适合当前水平的法语笔译资料', '对资料做证据分级摘要并生成迁移练习', '检查练习失分模式，更新待巩固信号', '复盘本轮方法是否改善，冻结有效策略并记录修订'],
};

export function planTemplate(planType: 'owner' | 'autonomous', goal = ''): PlanItemDraft[] {
  const label = goal.trim().slice(0, 80);
  return TEMPLATES[planType].map((title, i) => ({ title, detail: `${label ? `围绕「${label}」；` : ''}${planType === 'owner' ? '由主人亲自完成并提交证据。' : '由大肥鱼自主推进，每一步保留运行记录，可随时暂停或回退。'}`, status: 'pending' as const }));
}

export function parsePlanSteps(text: unknown): PlanItemDraft[] {
  return String(text ?? '').split(/\r?\n/).map((s) => s.replace(/^\s*(?:[-*•]|\d+[.、)])\s*/, '').trim()).filter(Boolean).slice(0, 24).map((title) => ({ title: title.slice(0, 160), detail: '', status: 'pending' }));
}

export interface PlanSnapshotItem { id?: string; title: string; detail: string; status: string; position: number; result?: string; result_meta?: Record<string, unknown> }
export function snapshotPlan(plan: any, items: PlanItemDraft[] | PlanSnapshotItem[]) {
  return { title: plan.title, goal: plan.goal, planType: plan.plan_type ?? plan.planType, status: plan.status, version: plan.version, items: items.map((it: any, i: number) => ({ title: it.title, detail: it.detail ?? '', status: it.status ?? 'pending', position: it.position ?? i, result: it.result ?? '', result_meta: it.result_meta ?? {} })) };
}

/** 自主计划每次 tick：先推进进行中的步骤，再开启下一步。返回更新后的状态及日志动作。 */
export function advanceAutonomousItems(items: PlanItemDraft[]): { items: PlanItemDraft[]; action: string; summary: string; finishedCycle: boolean } {
  const next = items.map((x) => ({ ...x }));
  const active = next.findIndex((x) => x.status === 'in_progress');
  if (active >= 0) {
    next[active].status = 'done';
    const pending = next.findIndex((x) => x.status === 'pending');
    if (pending >= 0) { next[pending].status = 'in_progress'; return { items: next, action: 'step_complete_next_started', summary: `完成「${items[active].title}」，开始「${next[pending].title}」。`, finishedCycle: false }; }
    return { items: next, action: 'cycle_completed', summary: `完成最后一步「${items[active].title}」，本轮自主学习闭环完成，准备生成下一轮迭代。`, finishedCycle: true };
  }
  const pending = next.findIndex((x) => x.status === 'pending');
  if (pending >= 0) { next[pending].status = 'in_progress'; return { items: next, action: 'step_started', summary: `自主开始「${next[pending].title}」。`, finishedCycle: false }; }
  return { items: next, action: 'idle', summary: '本轮没有待推进步骤。', finishedCycle: true };
}

/** 完成一轮后追加复盘迭代，不删除已完成证据。 */
export function appendIterationItems(items: PlanItemDraft[], cycle: number): PlanItemDraft[] {
  return [...items, { title: `第 ${cycle} 轮复盘：对照基线检查错误是否减少`, detail: '读取上一轮运行记录与薄弱点，保留有效策略，标记需要调整的一步。', status: 'in_progress' as const, result: '', result_meta: {} }, { title: `第 ${cycle} 轮迁移：换一个新语境复用本轮策略`, detail: '用不同主题的法译汉或汉译法题检验迁移，并记录证据。', status: 'pending' as const, result: '', result_meta: {} }];
}
