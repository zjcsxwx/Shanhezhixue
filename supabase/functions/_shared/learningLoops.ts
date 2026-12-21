export interface ParsedPage { page_no: number; content: string }
export function parseTextbookPages(content: string): ParsedPage[] {
  const out: ParsedPage[] = []; const rx = /【第\s*(\d+)\s*页】\s*([\s\S]*?)(?=【第\s*\d+\s*页】|$)/g; let m: RegExpExecArray | null;
  while ((m = rx.exec(String(content ?? '')))) { const page_no = Number(m[1]); const text = m[2].trim(); if (Number.isInteger(page_no) && page_no > 0 && text.length >= 4 && !out.some((p) => p.page_no === page_no)) out.push({ page_no, content: text }); }
  return out.sort((a, b) => a.page_no - b.page_no);
}

const INTERVAL_DAYS = [1, 3, 7, 14, 30, 60];
/** 真实失分证据次数决定下次复习间隔；时间流逝仅决定是否到期，不改变强度或掌握证据。 */
export function reviewSchedule(lastEvidenceAt: string, evidenceCount: number, now = Date.now()) {
  const last = Date.parse(lastEvidenceAt); const count = Math.max(1, Math.floor(Number(evidenceCount) || 1)); const intervalDays = INTERVAL_DAYS[Math.min(INTERVAL_DAYS.length - 1, count - 1)];
  const dueMs = (Number.isFinite(last) ? last : now) + intervalDays * 86400_000;
  return { intervalDays, dueAt: new Date(dueMs).toISOString(), due: now >= dueMs, hoursLeft: Math.max(0, Math.ceil((dueMs - now) / 3600_000)), overdueDays: Math.max(0, Math.floor((now - dueMs) / 86400_000)) };
}

/** 自我层只提供讲解口吻与反馈顺序；评分规则始终由知识层教材和量规决定。 */
export function buildStyleGuide(input: { tone?: string; preferences?: { label?: string; detail?: string }[]; excerpts?: { title?: string; excerpt?: string }[] }): string {
  const prefs = (input.preferences ?? []).filter((p) => p?.label).slice(0, 6).map((p) => `${String(p.label).slice(0, 60)}${p.detail ? `（${String(p.detail).slice(0, 120)}）` : ''}`);
  const tone = String(input.tone ?? '').trim().slice(0, 160); const ex = (input.excerpts ?? []).filter((e) => e?.excerpt).slice(0, 2).map((e) => `《${String(e.title ?? '').slice(0, 50)}》${String(e.excerpt).slice(0, 320)}`);
  return [`人设语气基线：${tone || '温和、直接、具体，保留思考空间'}`, `主人明确表达偏好：${prefs.length ? prefs.join('；') : '暂无额外明确偏好，保持简洁、有依据、去客服腔'}`, ex.length ? `自我层表达规则摘录（仅用于组织措辞）：${ex.join(' ')}` : '', '反馈顺序：先给得分结论与一项做对的量规证据，再指出最关键的一处缺失及原因，最后给一条可立即执行的修改；若主人偏好不同（如先问再讲、少安慰多具体），以主人偏好调整顺序与口吻。', '硬边界：以上只影响讲解口吻和呈现顺序，绝不改变分数、正确答案、量规权重、掌握证据或记忆强度；只依据知识层教材与量规评分，不复述无关隐私。'].filter(Boolean).join('\n');
}

export interface KnowledgeLevel { level: 'foundation' | 'key' | 'challenge'; label: '基础考点' | '重点考点' | '重难点'; order: 1 | 2 | 3; basis: string }
/** 稳定的难度分层：先保住可识记的基础判据，再练重点迁移，最后攻综合赏析/策略类重难点。 */
export function classifyKnowledgePoint(input: { title?: string; summary?: string; module?: string }): KnowledgeLevel {
  const title = String(input.title ?? ''); const text = `${title} ${input.summary ?? ''}`; const mod = String(input.module ?? '').toLowerCase();
  const challenge = /赏析|评价|批评|策略|移植|重构|风格|修辞|审美|创造性|文学翻译|文学意象|四字格|文体/.test(title);
  if (challenge) return { level: 'challenge', label: '重难点', order: 3, basis: '综合运用、策略选择或赏析评价，需多步迁移' };
  const basic = /定义|概念|特征|功能|类型|历史|原则|判据|作用|分类|概述|识记|识别|要素/.test(title) || ['foundation', 'vocab', 'grammar'].includes(mod);
  if (basic) return { level: 'foundation', label: '基础考点', order: 1, basis: '以识记、辨认和单条判据为主，适合先拿稳' };
  if (/应用|转换|技巧|方法|处理|分析|法译|汉译|翻译/.test(text) || ['fr_zh', 'zh_fr'].includes(mod)) return { level: 'key', label: '重点考点', order: 2, basis: '常规题型中的核心操作步骤，位于基础与综合难点之间' };
  return { level: 'foundation', label: '基础考点', order: 1, basis: '未识别到综合难点信号，按基础考点优先复习' };
}
