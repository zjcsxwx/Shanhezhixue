import { invoke } from './butlerCloud';
import type { LearningCard } from '../lib/butlerTypes';

export interface MemoryCard extends LearningCard { id: string; studySeconds: number; wrongCount: number; sources: string[]; kind: string }
export interface MemoryOriginalQuestion { id: string; sourceType: 'exam' | 'practice'; sourceTitle: string; sourceDate?: string; type: string; prompt: string; sourceText?: string; options?: string[] | null; correctOption?: number | null; reference: string; rubric: string[]; maxScore: number; userAnswer: string; userScore: number; wrongReason: string; flashcardId: string; flashcardTitle: string }
export interface ExamMemoryPack { durationSeconds: number; generatedAt: string; source: { submittedPapers: number; practiceAttempts: number; wrongOriginalQuestions: number }; cards: MemoryCard[]; questions: MemoryOriginalQuestion[]; rules: string[] }
export const examMemoryPackCloud = () => invoke<ExamMemoryPack>('exam_memory_pack');
