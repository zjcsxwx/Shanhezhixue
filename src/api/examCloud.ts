import { supabase } from '../lib/supabase';
export interface ExamQuestion { id: string; type: string; module: string; knowledgePointId: string; prompt: string; options?: string[]; correctOption?: number; reference: string; rubric: string[]; maxScore: number; sourceText?: string; objective: boolean }
export interface ExamPoint { id: string; title: string; summary: string; module: string; sourceTitle: string; evidenceQuote: string }
export interface ExamGrade { questionId: string; score: number|null; maxScore: number; objective: boolean; verdict: string; feedback: string }
export interface ExamPaper { id: string; title: string; exam_type: string; duration_minutes: number; status: string; blueprint: { type: string; count: number; score: number; objective: boolean }[]; source_docs: { id: string; title: string; kind: string }[]; knowledge_points: ExamPoint[]; questions: ExamQuestion[]; answers: Record<string,string>; analysis: any; total_score: number; earned_score: number; created_at: string; submitted_at?: string; reused?: boolean }
export interface ExamDoc { id: string; title: string; kind: string; tags?: string[]; updated_at: string }
export interface ExamInsight { title: string; paperId: string | null; occurrences: number; avgErrorRate: number; advice: string[]; papers: string[]; examples: { question_id: string; paper: string; why_wrong: string; correct_approach: string; variant_hint: string }[]; diagnosisLevel?: 'knowledge_point' | 'module'; source?: string }
export interface ExamMastery { title: string; summary?: string; module?: string; sourceTitle?: string; evidenceQuote?: string; attempts: number; earned: number; total: number; accuracy: number; status: string; level?: 'foundation' | 'key' | 'challenge'; label?: string; order?: number; levelOrder?: number; basis?: string }
export interface ExamBootstrap { papers: ExamPaper[]; docs: ExamDoc[]; defaultBlueprint: string; insights?: ExamInsight[]; mastery?: ExamMastery[]; styleProfile?: { active: boolean; source: string; summary: string; boundary: string } }
async function invoke<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('exam-core', { body: { action, ...payload } });
  if (error) { let msg = error.message; try { const ctx = (error as any).context; if (ctx) { const b = await ctx.clone().json().catch(() => null); if (b?.error) msg = String(b.error); } } catch {} throw new Error(msg); }
  if (!data?.ok) throw new Error(String(data?.error ?? 'exam_core_error')); return data.data as T;
}
export const examBootstrapCloud = () => invoke<ExamBootstrap>('exam_bootstrap');
export const examGenerateCloud = (input: { title: string; examType: string; durationMinutes: number; materialIds: string[]; blueprintText: string; preferUncovered?: boolean }) => invoke<ExamPaper>('exam_generate', input);
export const examSubmitCloud = (id: string, answers: Record<string, string>) => invoke<ExamPaper>('exam_submit', { id, answers });
export const examFollowupCloud = (paperId: string) => invoke<ExamPaper>('exam_followup', { paperId });
export const examDrillCloud = (paperId: string, title: string) => invoke<ExamPaper>('exam_drill', { paperId, title });
export const examArchiveCloud = (paperId: string, restore = false) => invoke<{ id: string; title: string; status: string }>('exam_archive', { paperId, restore });
export interface CoveragePage { page_no: number; status: 'mastered' | 'weak' | 'prepared' | 'uncovered'; knowledgePoints: string[]; summary?: string }
export interface CoverageDoc { docId: string; title: string; kind: string; totalPages: number; testedPages: number; masteredPages: number; weakPages: number; preparedPages?: number; uncoveredPages: number; coveragePct: number; contentCoveragePct?: number; pages: CoveragePage[] }
export interface VideoCoverage { id: string; title: string; creator: string; module: string; status: 'mastered' | 'weak' | 'uncovered'; label: string; evidence: string; evidenceVerified: boolean; summary: string; sourceUrl: string }
export interface FlashcardCoverage { id: string; title: string; summary: string; evidenceQuote: string; sourceTitle: string; module: string; level: 'foundation' | 'key' | 'challenge'; levelLabel: string; levelOrder: number; levelBasis: string; paperIds: string[]; paperTitles: string[]; accuracy: number | null; status: 'mastered' | 'weak' | 'uncovered'; statusLabel: string }
export interface CoverageSummary { textbooks: { total: number; pages: number; tested: number; mastered: number; weak: number; uncovered: number }; videos: { total: number; mastered: number; weak: number; uncovered: number; metadataOnly: number }; flashcards: { total: number; mastered: number; weak: number; uncovered: number; foundation: number; key: number; challenge: number }; byLevel: { level: string; label: string; total: number; mastered: number; weak: number; uncovered: number }[]; text: string }
export const examCoverageCloud = () => invoke<{ docs: CoverageDoc[]; videos: VideoCoverage[]; flashcards: FlashcardCoverage[]; summary: CoverageSummary; generatedAt: string; note: string }>('exam_coverage');
export interface ReviewQueueItem { memoryId: string; title: string; strength: number; evidenceCount: number; lastEvidenceAt: string; accuracy: number | null; mastered: boolean; intervalDays: number; dueAt: string; due: boolean; hoursLeft: number; overdueDays: number }
export const examReviewQueueCloud = () => invoke<{ generatedAt: string; items: ReviewQueueItem[]; dueCount: number; upcomingCount: number; rule: string }>('exam_review_queue');
