import type { RecommendMastery, RecommendPaper } from './examRecommend';

export interface SprintTask {
  id: string; startMin: number; endMin: number; duration: number; kind: 'diagnose' | 'paper' | 'review' | 'recall' | 'final' | 'generate_micro';
  title: string; detail: string; paperId?: string; knowledgePoint?: string; required: boolean;
}
export interface SprintPlan { totalMinutes: number; tasks: SprintTask[]; weakest: string[]; usedReadyMaterials: boolean; note: string }

/** 按剩余时间与真实掌握证据编排冲刺：优先复用已有待做卷，不自动调用模型；所有复习动作只有真实提交评分才改变证据。 */
export function buildSprintPlan(papers: RecommendPaper[], mastery: RecommendMastery[], insights: any[] = [], totalMinutes = 180): SprintPlan {
  const total = Math.max(30, Math.min(360, Math.floor(Number(totalMinutes) || 180))); const tasks: SprintTask[] = []; let cursor = 0;
  const add = (task: Omit<SprintTask, 'startMin' | 'endMin' | 'duration'> & { duration: number }) => { const duration = Math.max(1, Math.floor(task.duration)); if (cursor + duration > total) return false; tasks.push({ ...task, startMin: cursor, endMin: cursor + duration, duration }); cursor += duration; return true; };
  const ready = papers.filter((p) => p.status === 'ready'); const weak = [...mastery].filter((m) => Number(m.accuracy) < 65 && Number(m.total) > 0).sort((a, b) => (a.levelOrder ?? 1) - (b.levelOrder ?? 1) || a.accuracy - b.accuracy || (b.total - b.earned) - (a.total - a.earned));
  add({ id: 'diagnose-atlas', kind: 'diagnose', title: '先看失分地图：按基础→重点→重难点排序', detail: `只看真实失分点和错题例题，不重新通读整本书。当前补短顺序：${weak.slice(0, 5).map((m) => `${m.label ?? '考点'}·${m.title}(${m.accuracy}%)`).join(' → ') || '暂无整卷掌握度，先做诊断卷'}。把每个错因写成一句“我下次先做什么”。`, duration: 10, required: true });
  let used = 0;
  if (weak[0]) {
    const target = weak[0].title; const micro = ready.find((p) => p.exam_type === '错题专项' && p.analysis?.target_weak_point === target); const source = papers.find((p) => p.status === 'submitted' && Array.isArray(p.analysis?.weak_points) && p.analysis.weak_points.some((w: any) => w.title === target));
    if (micro) { const d = Math.min(30, Math.max(10, Number((micro as any).duration_minutes ?? 20))); if (add({ id: `micro-${micro.id}`, kind: 'paper', title: `精准补短：${target}`, detail: `完成已有专项微卷《${micro.title}》，约 ${(micro as any).questions?.length ?? 3} 题。先独立作答，再对照量规。`, paperId: micro.id, knowledgePoint: target, duration: d, required: true })) { add({ id: 'review-micro', kind: 'review', title: '微卷订正：把每个扣分点改成一条可执行判据', detail: '提交后逐题看模型反馈、关联考点与参考答案；用自己的话写出“下次遇到同类题先做哪一步”。不修改已提交答案。', paperId: micro.id, knowledgePoint: target, duration: 10, required: true }); used++; } }
    else if (source && cursor + 15 <= total) { add({ id: `micro-make-${source.id}`, kind: 'generate_micro', title: `生成并完成「${target}」专项微卷`, detail: '当前没有现成同目标微卷。生成约需等待且按真实预算计费；也可跳过生成，直接用下方整卷与速记卡。', paperId: source.id, knowledgePoint: target, duration: 15, required: false }); }
  }
  const variant = ready.filter((p) => p.exam_type !== '错题专项' && p.id !== tasks.find((t) => t.kind === 'paper')?.paperId).sort((a, b) => { const score = (p: RecommendPaper) => weak.some((w) => Array.isArray(p.analysis?.target_weak_points) && p.analysis.target_weak_points.includes(w.title)) ? 1 : 0; return score(b) - score(a); })[0];
  if (variant && cursor + 45 <= total) { const d = Math.min(90, Math.max(30, Number((variant as any).duration_minutes ?? 90))); if (add({ id: `variant-${variant.id}`, kind: 'paper', title: '整卷迁移：用完整题型检验是否真的会做', detail: `完成已有变式卷《${variant.title}》，按正式考试节奏一次做完。若时间不足，优先保证客观题＋最弱考点的题全部作答，其余题写要点。`, paperId: variant.id, duration: d, required: true })) { used++; add({ id: `review-${variant.id}`, kind: 'review', title: '整卷复盘：只重写最关键的错题思路', detail: '打开诊断报告，逐个看易错考点、错因与正确思路；从错题例题里选最可能再考的 3 个，遮住答案复述后再核对。', paperId: variant.id, duration: 25, required: true }); } }
  else if (!variant && cursor + 20 <= total) { add({ id: 'recall-from-error', kind: 'review', title: '错题回炉：遮住答案重做旧错题', detail: '当前没有待做整卷。打开已提交试卷的诊断报告，遮住参考答案重做最弱考点题，再对照反馈。', duration: 20, required: true }); }
  const remaining = total - cursor; const recall = Math.min(20, Math.max(0, remaining - 5)); if (recall >= 5) add({ id: 'high-yield-recall', kind: 'recall', title: '考前速记卡：高频考点、教材依据与正确思路', detail: '只看下方按掌握度排序的考前速记卡：每个考点记“核心判据 + 一个教材依据 + 一条答题动作”。192 页未覆盖面不适合此时硬刷，先保住已暴露的高频失分与已测基础。', duration: recall, required: true });
  const left = total - cursor; if (left > 0) add({ id: 'final-recall', kind: 'final', title: '闭卷回忆与考场策略定稿', detail: '合上资料，用 3 分钟默写最弱的 3 条判据，再写下时间分配、审题顺序与检查清单。想不起来的地方只回看对应速记卡，不再开新题。', duration: left, required: true });
  return { totalMinutes: total, tasks, weakest: weak.slice(0, 5).map((m) => m.title), usedReadyMaterials: used > 0, note: `共 ${total} 分钟。优先复用 ${used} 份现成材料；计划本身不调用模型、不改分数、掌握度或记忆强度，只有实际作答并提交评分才产生新证据。` };
}

export function sprintClock(startedAt: number, totalMinutes: number, now = Date.now()) {
  const totalMs = totalMinutes * 60_000; const elapsedMs = Math.max(0, now - startedAt); const remainMs = Math.max(0, totalMs - elapsedMs);
  const mm = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60; return h > 0 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; };
  return { elapsedMinutes: elapsedMs / 60_000, remainingMs: remainMs, remainingLabel: mm(remainMs), elapsedLabel: mm(elapsedMs), overtime: elapsedMs > totalMs, finished: elapsedMs >= totalMs };
}
