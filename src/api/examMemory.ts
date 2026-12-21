import { invoke } from './butlerCloud';
import type { LearningCard } from '../lib/butlerTypes';

export interface MemoryCard extends LearningCard { id: string; studySeconds: number; wrongCount: number; sources: string[]; kind: string }
export interface MemoryOriginalQuestion { id: string; sourceType: 'textbook'; sourceTitle: string; pageNo?: number; type: string; prompt: string; sourceText?: string; reference: string; rubric: string[]; flashcardId: string; flashcardTitle: string; matchScore?: number }
export interface ExamMemoryPack { durationSeconds: number; generatedAt: string; source: { submittedPapers: number; practiceAttempts: number; textbookExamples: number; textbookPagesIndexed: number }; cards: MemoryCard[]; questions: MemoryOriginalQuestion[]; rules: string[] }
export const examMemoryPackCloud = () => invoke<ExamMemoryPack>('exam_memory_pack');
