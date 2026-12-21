export interface RecommendPaper { id: string; title: string; status: string; exam_type: string; created_at?: string; analysis?: any; knowledge_points?: { id: string; title: string }[] }
export interface RecommendMastery { title: string; accuracy: number; attempts: number; earned: number; total: number; status: string; level?: 'foundation' | 'key' | 'challenge'; label?: string; levelOrder?: number; basis?: string }
export interface NextExamRecommendation { kind: 'existing_micro' | 'existing_variant' | 'generate_micro' | 'existing_paper' | 'generate_paper'; title: string; reason: string; paperId?: string; knowledgePoint?: string; accuracy?: number }

/** 可解释的下一步推荐：优先最低掌握度的待巩固考点，已有同目标 ready 卷直接复用。 */
export function recommendNextExam(papers: RecommendPaper[], mastery: RecommendMastery[]): NextExamRecommendation {
  const ready = papers.filter((p) => p.status === 'ready');
  const weakest = [...mastery].filter((m) => Number(m.accuracy) < 65 && Number(m.total) > 0).sort((a, b) => (a.levelOrder ?? 1) - (b.levelOrder ?? 1) || a.accuracy - b.accuracy || (b.total - b.earned) - (a.total - a.earned))[0];
  if (weakest) {
    const micro = ready.find((p) => p.exam_type === '错题专项' && p.analysis?.target_weak_point === weakest.title);
    if (micro) return { kind: 'existing_micro', paperId: micro.id, title: micro.title, knowledgePoint: weakest.title, accuracy: weakest.accuracy, reason: `「${weakest.title}」当前掌握度 ${weakest.accuracy}%，已有一张针对它的 3 题专项纠错微卷，直接重练，不重复消耗模型。` };
    const variant = ready.find((p) => p.exam_type !== '错题专项' && Array.isArray(p.analysis?.target_weak_points) && p.analysis.target_weak_points.includes(weakest.title));
    if (variant) return { kind: 'existing_variant', paperId: variant.id, title: variant.title, knowledgePoint: weakest.title, accuracy: weakest.accuracy, reason: `「${weakest.title}」当前掌握度 ${weakest.accuracy}%，已有覆盖它的待做变式整卷，先完成这一张。` };
    const source = papers.find((p) => p.status === 'submitted' && Array.isArray(p.analysis?.weak_points) && p.analysis.weak_points.some((w: any) => String(w?.title) === weakest.title));
    return { kind: 'generate_micro', paperId: source?.id, title: `针对「${weakest.title}」的专项纠错微卷`, knowledgePoint: weakest.title, accuracy: weakest.accuracy, reason: `「${weakest.title}」是当前掌握度最低的待巩固考点（${weakest.accuracy}%，累计 ${weakest.earned}/${weakest.total} 分）。${source ? '先做 3 题 30 分单点微卷，补最短的短板。' : '待有对应整卷失分来源后可生成单点微卷；先完成一张教材整卷。'}` };
  }
  const latest = [...ready].sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))[0];
  if (latest) return { kind: 'existing_paper', paperId: latest.id, title: latest.title, reason: '当前没有低于 65% 的待巩固知识点，继续完成已有待做卷，或提升变式难度检验迁移。' };
  return { kind: 'generate_paper', title: '从知识层教材生成新整卷', reason: '还没有待做试卷。选择知识层教材与题型蓝图，先做一次诊断性测评。' };
}

export interface NextExamOption {
  id: 'repair' | 'transfer' | 'diagnose';
  badge: string;
  title: string;
  goal: string;
  reason: string;
  minutes: number;
  questions?: number;
  totalScore?: number;
  action: 'open_paper' | 'generate_micro' | 'open_generator';
  paperId?: string;
  knowledgePoint?: string;
  recommended?: boolean;
}

/** 生成三条由主人选择的下一步方案：单点补短、整卷迁移、教材再诊断；不自动调用模型或改动试卷。 */
export function buildNextExamOptions(papers: RecommendPaper[], mastery: RecommendMastery[]): NextExamOption[] {
  const ready = papers.filter((p) => p.status === 'ready');
  const weakest = [...mastery].filter((m) => Number(m.accuracy) < 65 && Number(m.total) > 0).sort((a, b) => (a.levelOrder ?? 1) - (b.levelOrder ?? 1) || a.accuracy - b.accuracy || (b.total - b.earned) - (a.total - a.earned))[0];
  const options: NextExamOption[] = [];
  if (weakest) {
    const micro = ready.find((p) => p.exam_type === '错题专项' && p.analysis?.target_weak_point === weakest.title);
    const source = papers.find((p) => p.status === 'submitted' && Array.isArray(p.analysis?.weak_points) && p.analysis.weak_points.some((w: any) => String(w?.title) === weakest.title));
    options.push({ id: 'repair', badge: 'A · 精准补短', recommended: true, title: micro ? micro.title : `针对「${weakest.title}」的专项微卷`, goal: `先补【${weakest.label ?? '基础考点'}】，用最短时间修正一个明确失分点，再回到整卷检验。`, reason: `按易到难排序，当前最优先补强的是${weakest.label ?? '待巩固考点'}「${weakest.title}」，掌握度 ${weakest.accuracy}%（${weakest.earned}/${weakest.total} 分）。${micro ? '同目标待做微卷已存在，直接开始，不重复生成。' : source ? '可生成 3 题 20 分钟单点纠错卷。' : '暂无对应整卷失分来源，建议先做整卷。'}`, minutes: micro ? Number((micro as any).duration_minutes ?? 20) : 20, questions: micro ? (micro as any).questions?.length ?? (micro as any).questions_count ?? 3 : 3, totalScore: micro ? Number((micro as any).total_score ?? 30) : 30, action: micro ? 'open_paper' : source ? 'generate_micro' : 'open_generator', paperId: micro?.id ?? source?.id, knowledgePoint: weakest.title });
  }
  const variants = ready.filter((p) => p.exam_type !== '错题专项' && p.id !== options[0]?.paperId);
  const variant = variants.find((p) => weakest && Array.isArray(p.analysis?.target_weak_points) && p.analysis.target_weak_points.includes(weakest.title)) ?? variants[0];
  if (variant) options.push({ id: 'transfer', badge: 'B · 整卷迁移', title: variant.title, goal: '在完整题型与混合语境中检验同一能力能否稳定迁移。', reason: weakest ? `变式整卷覆盖「${weakest.title}」等真实失分点，并保留原教材与题型蓝图。适合在你补完单点后检验综合表现。` : '已有待做整卷，可直接完成一次综合迁移检验。', minutes: Number((variant as any).duration_minutes ?? 90), questions: (variant as any).questions?.length ?? (variant as any).questions_count, totalScore: Number((variant as any).total_score ?? 100), action: 'open_paper', paperId: variant.id, knowledgePoint: weakest?.title });
  else options.push({ id: 'transfer', badge: 'B · 整卷迁移', title: '用同题型蓝图出一张新变式整卷', goal: '换语境、换设问，检验整卷层面的迁移。', reason: '当前没有待做整卷。可先完成教材整卷，再据其真实失分生成同蓝图的变式整卷。', minutes: 90, questions: 9, totalScore: 100, action: 'open_generator', knowledgePoint: weakest?.title });
  options.push({ id: 'diagnose', badge: 'C · 教材再诊断', title: '重新覆盖知识层教材，打一张新的诊断整卷', goal: '扩大章节与题型覆盖，发现单点纠错之外的新盲区。', reason: `当前已完成 ${papers.filter((p) => p.status === 'submitted').length} 张整卷，掌握度记录 ${mastery.length} 个知识点。新卷可重新选择知识层教材、题型与题数，覆盖更广章节；适合时间充足时做全面体检。`, minutes: 90, questions: 9, totalScore: 100, action: 'open_generator' });
  return options;
}
