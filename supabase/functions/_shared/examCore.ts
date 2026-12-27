export interface BlueprintRow { type: string; count: number; score: number; objective: boolean }
export interface KnowledgePoint { id: string; title: string; summary: string; module: string; sourceTitle: string; evidenceQuote: string }
export interface ExamQuestion { id: string; type: string; module: string; knowledgePointId: string; prompt: string; options?: string[]; correctOption?: number; acceptedAnswers?: string[]; answerMode?: 'choice' | 'fill'; reference: string; rubric: string[]; maxScore: number; sourceText?: string; objective: boolean }
export interface GradeRow { questionId: string; score: number | null; maxScore: number; objective: boolean; verdict: 'correct' | 'partial' | 'wrong' | 'ungraded'; feedback: string }

/** 在字符预算内均衡抽取长教材的开头、中段与结尾；短文本原样保留。 */
export function sampleText(content: string, maxChars: number): string {
  const text = String(content ?? ''); const limit = Math.max(120, Math.floor(maxChars)); if (text.length <= limit) return text;
  const window = Math.max(40, Math.floor((limit - 10) / 3)); const mid = Math.floor((text.length - window) / 2); const tail = text.length - window;
  return `${text.slice(0, window)}\n…\n${text.slice(mid, mid + window)}\n…\n${text.slice(tail)}`;
}

export function parseBlueprint(text: unknown): BlueprintRow[] {
  const out: BlueprintRow[] = [];
  for (const line of String(text ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 12)) {
    const p = line.split(/[|｜]/).map((x) => x.trim()); const type = p[0]?.slice(0, 40); const count = Math.max(1, Math.min(20, Number(p[1]) || 1)); const score = Math.max(1, Math.min(100, Number(p[2]) || 5));
    if (!type) continue; const objective = p[3] ? /客观|选择|判断|填空|单选|多选/.test(p[3]) : /选择|判断|单选|多选/.test(type);
    out.push({ type, count, score, objective });
  }
  if (out.reduce((n, x) => n + x.count, 0) > 80) throw new Error('blueprint_too_many_questions');
  return out;
}

export function validateExamPayload(payload: any, blueprint: BlueprintRow[]): { points: KnowledgePoint[]; questions: ExamQuestion[] } {
  const points: KnowledgePoint[] = (Array.isArray(payload?.knowledge_points) ? payload.knowledge_points : []).slice(0, 24).map((p: any, i: number) => ({
    id: String(p?.id || `kp${i + 1}`).slice(0, 40), title: String(p?.title ?? '').trim().slice(0, 120), summary: String(p?.summary ?? '').trim().slice(0, 500),
    module: String(p?.module ?? 'foundation').slice(0, 30), sourceTitle: String(p?.source_title ?? '').trim().slice(0, 160), evidenceQuote: String(p?.evidence_quote ?? '').trim().slice(0, 400),
  })).filter((p: KnowledgePoint) => p.title && p.summary);
  const pointIds = new Set(points.map((p) => p.id)); const questions: ExamQuestion[] = []; const seen = new Set<string>();
  for (const raw of (Array.isArray(payload?.questions) ? payload.questions : []).slice(0, 80)) {
    const prompt = String(raw?.prompt ?? '').trim().slice(0, 2500); const reference = String(raw?.reference ?? '').trim().slice(0, 4000); const type = String(raw?.type ?? '').trim().slice(0, 40);
    if (prompt.length < 4 || reference.length < 1 || !type) continue;
    let id = String(raw?.id || `q${questions.length + 1}`).slice(0, 40); if (seen.has(id)) id = `q${questions.length + 1}-${Date.now() % 1000}`; seen.add(id);
    const bp = blueprint.find((b) => b.type === type) ?? blueprint.find((b) => b.type === raw?.type);
    const options = Array.isArray(raw?.options) && raw.options.length >= 2 ? raw.options.slice(0, 6).map((x: any) => String(x).slice(0, 500)) : undefined;
    const correct = Number.isInteger(raw?.correctOption) && options && raw.correctOption >= 0 && raw.correctOption < options.length ? Number(raw.correctOption) : undefined;
    const acceptedSource = raw?.accepted_answers ?? raw?.acceptedAnswers;
    const acceptedAnswers = Array.isArray(acceptedSource) ? acceptedSource.map((x: any) => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 12) : [];
    const choiceMode = Boolean(options && correct !== undefined);
    const fillMode = !choiceMode && Boolean(bp?.objective) && acceptedAnswers.length > 0;
    const objective = choiceMode || fillMode;
    let rubric = Array.isArray(raw?.rubric) ? raw.rubric.map((x: any) => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 8) : [];
    if (!rubric.length) rubric = objective ? ['选出正确选项并说明依据'] : ['论点或译文准确，证据来自原文', '结构清楚，术语或表达得体'];
    const requestedPoint = raw?.knowledge_point_id ?? raw?.knowledgePointId;
    const q: ExamQuestion = { id, type: bp?.type ?? type, module: String(raw?.module ?? 'foundation').slice(0, 30), knowledgePointId: pointIds.has(String(requestedPoint)) ? String(requestedPoint) : (points[0]?.id ?? ''), prompt, reference, rubric, maxScore: bp ? bp.score : Math.max(1, Math.min(100, Number(raw?.maxScore) || 5)), objective };
    if (choiceMode) { q.options = options; q.correctOption = correct; q.answerMode = 'choice'; }
    if (fillMode) { q.acceptedAnswers = acceptedAnswers; q.answerMode = 'fill'; }
    if (typeof raw?.sourceText === 'string' && raw.sourceText.trim()) q.sourceText = raw.sourceText.trim().slice(0, 1800);
    questions.push(q);
  }
  if (!points.length || !questions.length) return { points: [], questions: [] };
  // 每种蓝图题型至少出现一次，防止模型只出选择题。
  for (const row of blueprint) if (!questions.some((q) => q.type === row.type)) return { points: [], questions: [] };
  return { points, questions };
}

export function gradeObjective(questions: ExamQuestion[], answers: Record<string, unknown>): GradeRow[] {
  return questions.map((q) => {
    const answer = String(answers?.[q.id] ?? '').trim();
    if (!q.objective) return { questionId: q.id, score: null, maxScore: q.maxScore, objective: false, verdict: 'ungraded', feedback: '等待量规评估' };
    const norm = (value: unknown) => String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(des|les|un|une|le|la|du|de la)\s+/, '').replace(/^(je|tu|il|elle|on|nous|vous|ils|elles)\s+/, '');
    const fillMode = q.answerMode === 'fill' || Boolean(q.acceptedAnswers?.length && !q.options);
    if (fillMode) {
      const ok = Boolean(answer) && (q.acceptedAnswers ?? []).some((x) => norm(x) === norm(answer));
      const expected = String(q.acceptedAnswers?.[0] ?? q.reference ?? '');
      return { questionId: q.id, score: ok ? q.maxScore : 0, maxScore: q.maxScore, objective: true, verdict: ok ? 'correct' : 'wrong', feedback: ok ? '回答正确。' : `回答有误。参考答案：${expected}` };
    }
    if (!answer) return { questionId: q.id, score: 0, maxScore: q.maxScore, objective: true, verdict: 'wrong', feedback: `未作答。正确选项：${String.fromCharCode(65 + Number(q.correctOption))}` };
    const ok = answer === String(q.correctOption); return { questionId: q.id, score: ok ? q.maxScore : 0, maxScore: q.maxScore, objective: true, verdict: ok ? 'correct' : 'wrong', feedback: ok ? '回答正确。' : `回答错误。正确选项：${String.fromCharCode(65 + Number(q.correctOption))}` };
  });
}

export function fallbackAnalysis(questions: ExamQuestion[], grades: GradeRow[], points: KnowledgePoint[]) {
  const weak: any[] = []; const examples: any[] = [];
  for (const g of grades) {
    if (g.verdict === 'correct') continue; const q = questions.find((x) => x.id === g.questionId)!; const kp = points.find((p) => p.id === q.knowledgePointId);
    weak.push({ knowledge_point_id: q.knowledgePointId, title: kp?.title || q.type, error_rate: g.maxScore ? Math.round((1 - Number(g.score ?? 0) / g.maxScore) * 100) : 100, diagnosis: g.verdict === 'ungraded' ? '开放题尚未完成量规评估，需复核。' : g.feedback, review_advice: `回到考点「${kp?.title || q.type}」核对判据，再完成一道同考点变式题。` });
    examples.push({ question_id: q.id, knowledge_point: kp?.title || q.type, my_answer: g.verdict === 'ungraded' ? '未评分' : (g.score ? '部分得分，见逐题反馈' : '答案错误或未作答'), why_wrong: g.feedback, correct_approach: q.reference.slice(0, 600), variant_hint: `换一个题干保留同一考点：${kp?.title || q.type}` });
  }
  const total = grades.reduce((n, g) => n + g.maxScore, 0); const earned = grades.reduce((n, g) => n + Number(g.score ?? 0), 0); const pending = grades.some((g) => g.verdict === 'ungraded');
  return { summary: `${pending ? '客观题已判分，开放题等待模型量规评估。' : '全部题目已按客观答案或量规评估。'}当前得分 ${earned}/${total}。${weak.length ? `优先复盘 ${weak.length} 个失分考点。` : '未发现失分点，可提高变式难度。'}`, weak_points: weak.slice(0, 10), mistake_examples: examples.slice(0, 10), next_actions: weak.length ? [`重做并口述 ${weak[0].title} 的判据`, '隔一天完成同考点变式题，再检查是否真正迁移'] : ['保持节奏，尝试限时综合卷'], generated_by: 'deterministic_fallback' };
}

/** 将模型诊断里的近义考点名归并到试卷知识点规范名，保证错题记忆与跨卷统计可稳定累计。 */
export function canonicalizeDiagnosis(analysis: any, questions: ExamQuestion[], points: KnowledgePoint[]): any {
  const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s·—\-_:：，。、“”"'（）()]/g, '');
  const resolve = (raw: any): KnowledgePoint | undefined => {
    const id = String(raw?.knowledge_point_id ?? raw?.knowledgePointId ?? ''); if (id && points.some((p) => p.id === id)) return points.find((p) => p.id === id);
    const title = norm(raw?.title ?? raw?.knowledge_point); if (!title) return undefined;
    return points.find((p) => norm(p.title) === title) ?? points.find((p) => { const t = norm(p.title); return t.length >= 3 && (t.includes(title) || title.includes(t)); });
  };
  const weakPoints = (Array.isArray(analysis?.weak_points) ? analysis.weak_points : []).map((w: any) => { const kp = resolve(w); return kp ? { ...w, title: kp.title, knowledge_point_id: kp.id } : w; });
  const canonicalTitles = new Set(weakPoints.map((w: any) => String(w.title ?? '')));
  const examples = (Array.isArray(analysis?.mistake_examples) ? analysis.mistake_examples : []).map((m: any) => { const q = questions.find((x) => x.id === String(m?.question_id)); const kp = q ? points.find((p) => p.id === q.knowledgePointId) : resolve({ title: m?.knowledge_point }); return kp && canonicalTitles.has(kp.title) ? { ...m, knowledge_point: kp.title } : m; });
  return { ...analysis, weak_points: weakPoints, mistake_examples: examples };
}
