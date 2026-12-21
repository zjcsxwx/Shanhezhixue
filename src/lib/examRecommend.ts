export interface RecommendPaper { id: string; title: string; status: string; exam_type: string; created_at?: string; analysis?: any; knowledge_points?: { id: string; title: string }[] }
export interface RecommendMastery { title: string; accuracy: number; attempts: number; earned: number; total: number; status: string }
export interface NextExamRecommendation { kind: 'existing_micro' | 'existing_variant' | 'generate_micro' | 'existing_paper' | 'generate_paper'; title: string; reason: string; paperId?: string; knowledgePoint?: string; accuracy?: number }

/** 可解释的下一步推荐：优先最低掌握度的待巩固考点，已有同目标 ready 卷直接复用。 */
export function recommendNextExam(papers: RecommendPaper[], mastery: RecommendMastery[]): NextExamRecommendation {
  const ready = papers.filter((p) => p.status === 'ready');
  const weakest = [...mastery].filter((m) => Number(m.accuracy) < 65 && Number(m.total) > 0).sort((a, b) => a.accuracy - b.accuracy || (b.total - b.earned) - (a.total - a.earned))[0];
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
