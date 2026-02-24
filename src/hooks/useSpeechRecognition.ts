import { useState, useRef, useCallback, type MutableRefObject } from 'react';
import { SpeechRecognitionInstance } from '../types';

interface UseSpeechRecognitionOptions {
  isRecordingRef?: MutableRefObject<boolean>;
  language?: 'zh' | 'en';
}

interface UseSpeechRecognitionReturn {
  transcript: string;
  interimText: string;
  isListening: boolean;
  isSupported: boolean;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

export function useSpeechRecognition(
  options?: UseSpeechRecognitionOptions
): UseSpeechRecognitionReturn {
  const { isRecordingRef, language = 'zh' } = options ?? {};
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

  const startListening = useCallback(() => {
    if (!isSupported) return;

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    
    // 🚨 核心：根据语言状态切换语音识别内核引擎
    recognition.lang = language === 'zh' ? 'zh-CN' : 'en-US';

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: any) => {
      let finalText = '';
      let interimBuffer = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript + ' ';
        } else {
          interimBuffer += result[0].transcript;
        }
      }

      if (finalText) {
        setTranscript((prev) => prev + finalText);
      }
      setInterimText(interimBuffer);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      if (isRecordingRef?.current && recognitionRef.current === recognition) {
        try {
          recognition.start();
        } catch {
          // 忽略 restart 失败
        }
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isSupported, isRecordingRef, language]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimText('');
  }, []);

  return {
    transcript,
    interimText,
    isListening,
    isSupported,
    startListening,
    stopListening,
    resetTranscript,
  };
}