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
  score?: number;
  wordsPerMinute?: number;
  sentenceCount?: number;
}

export type AppPage = 'home' | 'recording' | 'report';

export interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

export interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

declare global {
  interface Window {
    webkitSpeechRecognition: new () => SpeechRecognitionInstance;
    SpeechRecognition: new () => SpeechRecognitionInstance;
  }
}

export interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
