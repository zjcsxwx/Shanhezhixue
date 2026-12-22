import { invoke } from './examCloud';
export interface LexPageRef { title: string; page: number }
export interface LexiconWord { id: string; fr: string; appearance?: string; pos: string; zh: string; exam_use: string; reason: string; pages: LexPageRef[]; recurrencePages: number; occurrences: number; example: string }
export interface LexiconExpression { id: string; fr: string; zh: string; exam_use: string; reason: string; pages: LexPageRef[]; recurrencePages: number; occurrences: number; example: string }
export interface FrenchLexicon { generatedAt: string; summary: string; source: { indexedPages: number; frenchPages: number; corpusChars: number; model: string; rawWords?: number; rawExpressions?: number }; words: LexiconWord[]; expressions: LexiconExpression[]; note: string }
export const frenchLexiconGetCloud = () => invoke<FrenchLexicon | null>('french_lexicon_get');
export const frenchLexiconBuildCloud = () => invoke<FrenchLexicon>('french_lexicon_build');
