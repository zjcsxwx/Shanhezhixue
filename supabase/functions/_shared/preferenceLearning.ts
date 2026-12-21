/** 轻量用户模型：从明确反馈、行为结果与练习失分生成可追溯信号。模型权重保持不变。 */
export type FeedbackVerdict = 'helpful' | 'too_direct' | 'too_vague' | 'off_tone' | 'wrong';

export interface PreferenceSignalDraft {
  kind: 'feedback' | 'friction' | 'format' | 'level';
  label: string;
  detail: string;
  confidence: number;
  confirmed: boolean;
  evidence_ref: Record<string, unknown>;
}

const clean = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function feedbackToSignal(verdict: unknown, note: unknown, messageId: unknown, excerpt: unknown): PreferenceSignalDraft | null {
  const v = String(verdict ?? '') as FeedbackVerdict;
  const why = clean(note, 500);
  const ref = { source: 'explicit_feedback', verdict: v, messageId: clean(messageId, 80) || null, excerpt: clean(excerpt, 180) };
  if (v === 'helpful') return { kind: 'feedback', label: '认可这种推进方式', detail: why || '这次回答帮助我想清楚了，继续保留这种节奏。', confidence: 0.78, confirmed: true, evidence_ref: ref };
  if (v === 'too_direct') return { kind: 'friction', label: '希望保留更多思考空间', detail: why || '这次直接给了结论。下次先问我的判断与理由，再分层给提示，等我回应后增加信息。', confidence: 0.95, confirmed: true, evidence_ref: ref };
  if (v === 'too_vague') return { kind: 'friction', label: '提示需要更具体', detail: why || '提示太泛。下次指出具体句、具体概念或可操作的一步。', confidence: 0.9, confirmed: true, evidence_ref: ref };
  if (v === 'off_tone') return { kind: 'format', label: '交流方式需要调整', detail: why || '不喜欢的表达方式，按备注调整语气与篇幅。', confidence: 0.9, confirmed: true, evidence_ref: ref };
  if (v === 'wrong') return { kind: 'feedback', label: '指出回答有误', detail: why || '主人指出这次回答存在错误；后续涉及同一事实必须重新核验并说明更正。', confidence: 0.95, confirmed: true, evidence_ref: ref };
  return null;
}

const MODULE_NAME: Record<string, string> = { fr_zh: '法译汉', zh_fr: '汉译法', appreciation: '翻译赏析', foundation: '翻译基础' };

export function practiceMistakeSignal(question: Record<string, unknown>, answer: string): PreferenceSignalDraft | null {
  if (question.kind !== 'objective' || !Number.isInteger(Number(question.correctOption))) return null;
  const correct = Number(question.correctOption);
  const wrong = answer !== String(correct);
  if (!wrong) return null;
  const module = clean(question.module, 24) || 'foundation';
  return {
    kind: 'level',
    label: `待巩固：${MODULE_NAME[module] ?? module}`,
    detail: `客观题失分（题目 ${clean(question.id, 60)}）：${clean(question.prompt, 180)}。下次先复习对应判据，再给同技能变式题。`,
    confidence: 0.82,
    confirmed: false,
    evidence_ref: { source: 'practice_attempt', verdict: 'objective_miss', questionId: clean(question.id, 60), module },
  };
}

export interface EvidenceMemoryDraft { type: 'preference' | 'learning'; label: string; detail: string; source: string; confidence: number; evidenceRef: Record<string, unknown> }

/** 显式纠正/认可转成可强化的短期记忆；指出事实错误只保留为反馈信号，不沉淀成长期方法。 */
export function feedbackEvidenceMemory(verdict: unknown, signal: PreferenceSignalDraft, messageId?: unknown): EvidenceMemoryDraft | null {
  if (verdict === 'wrong' || verdict === 'helpful' && !signal.detail) return null;
  if (!['helpful', 'too_direct', 'too_vague', 'off_tone'].includes(String(verdict))) return null;
  return { type: 'preference', label: signal.label, detail: signal.detail, source: '大肥鱼反馈按钮 · 自动沉淀为短期记忆', confidence: 0.78, evidenceRef: { ...signal.evidence_ref, messageId: clean(messageId, 80) || null } };
}

/** 客观题错题转成学习型短期记忆；同一模块标签重复出现时由调用方增加证据强度。 */
export function mistakeEvidenceMemory(signal: PreferenceSignalDraft): EvidenceMemoryDraft {
  return { type: 'learning', label: signal.label, detail: signal.detail, source: '每日练习错题 · 自动沉淀为短期记忆', confidence: signal.confidence, evidenceRef: signal.evidence_ref };
}
