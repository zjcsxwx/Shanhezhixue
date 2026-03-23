export type AppPage = 'home' | 'recording' | 'report' | 'dashboard';

export interface AIInteraction {
  timestamp: number;
  question: string;
  context: string;
}

export interface SessionData {
  id?: string;
  topic: string;
  transcript: string;
  duration: number;
  aiInteractions: AIInteraction[];
  score: number;
  wordsPerMinute: number;
  sentenceCount: number;
}