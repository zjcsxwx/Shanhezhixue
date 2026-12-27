/** 高级法语期末：客观题本地判分（选择题 + 填空/变位题）。纯函数，可被离线冲刺页复用。 */
export interface GradableQuestion {
  id: string;
  objective?: boolean;
  answerMode?: 'choice' | 'fill' | 'subjective';
  options?: string[];
  correctOption?: number;
  acceptedAnswers?: string[];
  maxScore: number;
  reference?: string;
}

export interface GaofaGradeRow {
  questionId: string;
  score: number | null;
  maxScore: number;
  objective: boolean;
  verdict: 'correct' | 'partial' | 'wrong' | 'ungraded';
  feedback: string;
  correctText: string;
}

/** 判分时统一大小写、重音、撇号、标点和首尾冠词/主语，避免因输入格式误判。 */
export function normalizeFrAnswer(raw: unknown): string {
  const text = String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-z0-9' -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.]/g, '');
  return text
    .replace(/^(des|les|un|une|le|la|du|de la)\s+/, '')
    .replace(/^(je|tu|il|elle|on|nous|vous|ils|elles)\s+/, '')
    .trim();
}

export function isFillQuestion(q: GradableQuestion): boolean {
  return q.answerMode === 'fill' || (Boolean(q.objective) && !(Array.isArray(q.options) && q.options.length > 0));
}

export function correctTextOf(q: GradableQuestion): string {
  if (Array.isArray(q.options) && typeof q.correctOption === 'number' && q.options[q.correctOption] !== undefined) {
    return `${String.fromCharCode(65 + q.correctOption)}. ${q.options[q.correctOption]}`;
  }
  if (Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length) return q.acceptedAnswers[0];
  return q.reference ?? '';
}

export function gradeGaofaQuestions(questions: GradableQuestion[], answers: Record<string, string>): GaofaGradeRow[] {
  return questions.map((q) => {
    const raw = String(answers?.[q.id] ?? '').trim();
    const mode = q.answerMode ?? (Array.isArray(q.options) && q.options.length ? 'choice' : q.objective ? 'fill' : 'subjective');
    if (mode === 'subjective' || !q.objective && mode !== 'fill' && mode !== 'choice') {
      return { questionId: q.id, score: null, maxScore: q.maxScore, objective: false, verdict: 'ungraded', feedback: '请对照参考答案与给分点自评。', correctText: correctTextOf(q) };
    }
    if (mode === 'choice') {
      const ok = raw !== '' && raw === String(q.correctOption);
      return {
        questionId: q.id, score: ok ? q.maxScore : 0, maxScore: q.maxScore, objective: true,
        verdict: ok ? 'correct' : 'wrong', feedback: ok ? '回答正确。' : `回答错误，正确答案：${correctTextOf(q)}`, correctText: correctTextOf(q),
      };
    }
    const accepted = (q.acceptedAnswers ?? []).map((x) => normalizeFrAnswer(x));
    const ok = raw !== '' && accepted.includes(normalizeFrAnswer(raw));
    return {
      questionId: q.id, score: ok ? q.maxScore : 0, maxScore: q.maxScore, objective: true,
      verdict: ok ? 'correct' : 'wrong', feedback: ok ? '回答正确。' : `回答有误，参考答案：${correctTextOf(q)}`, correctText: correctTextOf(q),
    };
  });
}

export function summarizeGrades(rows: GaofaGradeRow[]): { earned: number; total: number; correct: number; wrong: number; graded: number; pending: number } {
  const objective = rows.filter((r) => r.objective);
  const earned = objective.reduce((sum, r) => sum + Number(r.score ?? 0), 0);
  const total = objective.reduce((sum, r) => sum + r.maxScore, 0);
  return {
    earned: Math.round(earned * 100) / 100,
    total, correct: objective.filter((r) => r.verdict === 'correct').length,
    wrong: objective.filter((r) => r.verdict === 'wrong').length,
    graded: objective.length,
    pending: rows.filter((r) => !r.objective).length,
  };
}
