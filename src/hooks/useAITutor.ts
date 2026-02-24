import { useState, useRef, useCallback } from 'react';
import { AIInteraction } from '../types';
import { generateAIQuestion, countSentences, getLastNSentences } from '../lib/aiQuestions';

interface UseAITutorReturn {
  aiInteractions: AIInteraction[];
  isAISpeaking: boolean;
  currentAIQuestion: string;
  checkAndAsk: (transcript: string) => void;
  resetTutor: () => void;
}

const SENTENCE_TRIGGER = 3;
const SILENCE_TIMEOUT_MS = 3500;

export function useAITutor(): UseAITutorReturn {
  const [aiInteractions, setAIInteractions] = useState<AIInteraction[]>([]);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentAIQuestion, setCurrentAIQuestion] = useState('');

  const lastSentenceCountRef = useRef(0);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSpeakingRef = useRef(false);

  const speakQuestion = useCallback((question: string, context: string) => {
    if (isSpeakingRef.current) return;

    isSpeakingRef.current = true;
    setIsAISpeaking(true);
    setCurrentAIQuestion(question);

    const interaction: AIInteraction = {
      timestamp: Date.now(),
      question,
      context,
    };
    setAIInteractions((prev) => [...prev, interaction]);

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(question);
      utterance.rate = 0.95;
      utterance.pitch = 1.1;
      utterance.volume = 1;

      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(
        (v) => v.name.includes('Google') || v.name.includes('Natural') || v.lang === 'en-US'
      );
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => {
        setIsAISpeaking(false);
        isSpeakingRef.current = false;
      };

      utterance.onerror = () => {
        setIsAISpeaking(false);
        isSpeakingRef.current = false;
      };

      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => {
        setIsAISpeaking(false);
        isSpeakingRef.current = false;
      }, 4000);
    }
  }, []);

  const checkAndAsk = useCallback(
    (transcript: string) => {
      if (isSpeakingRef.current) return;

      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }

      const currentCount = countSentences(transcript);
      const newSentences = currentCount - lastSentenceCountRef.current;

      if (newSentences >= SENTENCE_TRIGGER) {
        lastSentenceCountRef.current = currentCount;
        const context = getLastNSentences(transcript, SENTENCE_TRIGGER);
        const question = generateAIQuestion(context);
        speakQuestion(question, context);
        return;
      }

      silenceTimerRef.current = setTimeout(() => {
        if (isSpeakingRef.current) return;
        const words = transcript.trim().split(/\s+/).filter(Boolean);
        if (words.length < 10) return;

        const currentCountNow = countSentences(transcript);
        if (currentCountNow > lastSentenceCountRef.current) {
          lastSentenceCountRef.current = currentCountNow;
          const context = getLastNSentences(transcript, 2);
          const question = generateAIQuestion(context);
          speakQuestion(question, context);
        }
      }, SILENCE_TIMEOUT_MS);
    },
    [speakQuestion]
  );

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel();
    setAIInteractions([]);
    setIsAISpeaking(false);
    setCurrentAIQuestion('');
    lastSentenceCountRef.current = 0;
    isSpeakingRef.current = false;
  }, []);

  return {
    aiInteractions,
    isAISpeaking,
    currentAIQuestion,
    checkAndAsk,
    resetTutor,
  };
}
