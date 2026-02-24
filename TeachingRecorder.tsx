'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, Circle, Brain, Volume2, AlertCircle } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSession } from '../context/SessionContext';
import { calculateScore } from '../lib/aiQuestions';
import { supabase } from '../lib/supabase';
import { getAITutorQuestion } from '../api/aiTutor';
import type { AIInteraction } from '../types';

interface TeachingRecorderProps {
  topic: string;
}

export default function TeachingRecorder({ topic }: TeachingRecorderProps) {
  const { navigate, setSessionData } = useSession();
  const [isRecording, setIsRecording] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [introSpoken, setIntroSpoken] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAISpeakingRef = useRef(false);
  const isRequestingRef = useRef(false);

  const [aiInteractions, setAIInteractions] = useState<AIInteraction[]>([]);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentAIQuestion, setCurrentAIQuestion] = useState('');

  const {
    transcript,
    interimText,
    isListening,
    isSupported: speechSupported,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition({ isRecordingRef });

  const speakIntro = useCallback((topicName: string) => {
    if (!('speechSynthesis' in window) || introSpoken) return;
    const utterance = new SpeechSynthesisUtterance(
      `I'm ready to learn about ${topicName}. Please start teaching me!`
    );
    utterance.rate = 0.95;
    utterance.pitch = 1.1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) => v.name.includes('Google') || v.lang === 'en-US'
    );
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
    setIntroSpoken(true);
  }, [introSpoken]);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      const timer = setTimeout(() => {
        if (topic) speakIntro(topic);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [topic, speakIntro]);

  const SILENCE_MS = 4000;
  const LAST_CHARS = 400;

  const speakQuestionAndPauseRecognition = useCallback(
    (question: string, context: string) => {
      if (isAISpeakingRef.current) return;
      isAISpeakingRef.current = true;
      setIsAISpeaking(true);
      setCurrentAIQuestion(question);

      const interaction: AIInteraction = { timestamp: Date.now(), question, context };
      setAIInteractions((prev) => [...prev, interaction]);

      stopListening();

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(question);
        utterance.rate = 0.95;
        utterance.pitch = 1.1;
        utterance.volume = 1;
        utterance.lang = /[\u4e00-\u9fa5]/.test(question) ? 'zh-CN' : 'en-US';
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(
          (v) =>
            (utterance.lang.startsWith('zh') && v.lang.startsWith('zh')) ||
            v.name.includes('Google') ||
            v.name.includes('Natural') ||
            v.lang === 'en-US'
        );
        if (preferred) utterance.voice = preferred;

        utterance.onend = () => {
          setIsAISpeaking(false);
          isAISpeakingRef.current = false;
          if (isRecordingRef.current) startListening();
        };
        utterance.onerror = () => {
          setIsAISpeaking(false);
          isAISpeakingRef.current = false;
          if (isRecordingRef.current) startListening();
        };
        window.speechSynthesis.speak(utterance);
      } else {
        setIsAISpeaking(false);
        isAISpeakingRef.current = false;
        if (isRecordingRef.current) startListening();
      }
    },
    [stopListening, startListening]
  );

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel();
    setAIInteractions([]);
    setIsAISpeaking(false);
    setCurrentAIQuestion('');
    isAISpeakingRef.current = false;
    isRequestingRef.current = false;
  }, []);

  useEffect(() => {
    if (!isRecording || !transcript.trim() || isAISpeakingRef.current || isRequestingRef.current) {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      return;
    }

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(async () => {
      silenceTimerRef.current = null;
      if (isAISpeakingRef.current || !isRecordingRef.current) return;

      const lastPart = transcript.slice(-LAST_CHARS).trim();
      if (lastPart.length < 20) return;

      isRequestingRef.current = true;
      try {
        const { question } = await getAITutorQuestion({ transcript: lastPart, topic });
        if (question && isRecordingRef.current && !isAISpeakingRef.current) {
          speakQuestionAndPauseRecognition(question, lastPart);
        }
      } finally {
        isRequestingRef.current = false;
      }
    }, SILENCE_MS);

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [transcript, isRecording, topic, speakQuestionAndPauseRecognition]);

  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      stopListening();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopListening]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraError(null);
    } catch {
      setCameraError('Camera not available. Your voice will still be recorded.');
    }
  };

  const startRecording = async () => {
    await startCamera();
    resetTranscript();
    resetTutor();
    setDuration(0);
    startTimeRef.current = Date.now();

    startListening();

    timerRef.current = setInterval(() => {
      setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);

    isRecordingRef.current = true;
    setIsRecording(true);
    setHasStarted(true);
  };

  const stopRecording = async () => {
    isRecordingRef.current = false;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    stopListening();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;

    setIsRecording(false);
    setIsProcessing(true);

    const finalDuration = Math.floor((Date.now() - startTimeRef.current) / 1000);
    
    // 报告计算逻辑保留
    const { score, wordsPerMinute, sentenceCount } = calculateScore(
      transcript,
      finalDuration,
      aiInteractions.length
    );

    // ==========================================
    // 核心新增：永久存入咱们刚刚建好的云端数据库
    // ==========================================
    let savedId: string | undefined;
    console.log("正在将数据写入山河大学知识库...");
    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .insert({
          topic: topic,
          transcript: transcript,
          // 将 AI 的所有提问打包成 JSON 字符串存入
          ai_questions: aiInteractions.length > 0 ? JSON.stringify(aiInteractions) : 'AI认为讲解完美，未提问',
        })
        .select()
        .single();

      if (error) throw error;
      
      savedId = data?.id;
      console.log("✅ 成功存入云端数据库！");
      alert("讲解记录已永久保存至山河大学知识库！");
    } catch (err) {
      console.error("保存数据库失败:", err);
      // 报错不阻断进程，依然允许用户查看本地生成的报告
    }

    // 保留原有的跳转报告页逻辑
    setSessionData({
      id: savedId,
      topic,
      transcript,
      duration: finalDuration,
      aiInteractions,
      score,
      wordsPerMinute,
      sentenceCount,
    });

    setIsProcessing(false);
    navigate('report');
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-4 flex-1 min-h-0">
        <div className="flex-1 flex flex-col gap-4">
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden aspect-video shadow-2xl border border-gray-700">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />

            {!isRecording && !hasStarted && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                <div className="text-center">
                  <div className="w-20 h-20 rounded-full bg-teal-500/20 border-2 border-teal-500/50 flex items-center justify-center mx-auto mb-4">
                    <Mic className="w-8 h-8 text-teal-400" />
                  </div>
                  <p className="text-gray-400 text-sm">Camera preview will appear here</p>
                </div>
              </div>
            )}

            {isRecording && (
              <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-sm font-medium shadow-lg">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                REC {formatTime(duration)}
              </div>
            )}

            {isAISpeaking && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-amber-500/90 backdrop-blur-sm text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg flex items-center gap-2 animate-bounce-gentle">
                <Volume2 className="w-4 h-4" />
                AI has a question...
              </div>
            )}

            <div className="absolute top-4 right-4 w-44 h-32 bg-gray-800/90 backdrop-blur-sm rounded-xl border-2 border-teal-500/60 overflow-hidden shadow-lg">
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isAISpeaking ? 'bg-amber-500/20 border-2 border-amber-400 animate-pulse' : 'bg-teal-500/20 border-2 border-teal-500/40'}`}>
                  <Brain className={`w-5 h-5 ${isAISpeaking ? 'text-amber-400' : 'text-teal-400'}`} />
                </div>
                <div className="text-center">
                  <p className="text-white text-xs font-semibold">AI Student</p>
                  <p className={`text-xs mt-0.5 ${isAISpeaking ? 'text-amber-400' : isRecording ? 'text-teal-400' : 'text-gray-500'}`}>
                    {isAISpeaking ? 'Speaking...' : isRecording ? 'Listening' : 'Ready'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {cameraError && (
            <div className="flex items-center gap-2 text-amber-400 text-sm bg-amber-400/10 rounded-lg px-4 py-2 border border-amber-400/20">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {cameraError}
            </div>
          )}

          {!speechSupported && (
            <div className="flex items-center gap-2 text-red-400 text-sm bg-red-400/10 rounded-lg px-4 py-2 border border-red-400/20">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              Speech recognition is not supported in this browser. Please use Chrome for real-time subtitles.
            </div>
          )}

          <div className="relative bg-gray-900/60 border border-gray-700 rounded-xl p-4 min-h-[100px] max-h-[160px] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-teal-400 animate-pulse' : 'bg-gray-600'}`} />
              <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">
                {isListening ? 'Live Transcription' : 'Transcription'}
              </span>
            </div>
            <p className="text-gray-200 text-sm leading-relaxed">
              {transcript}
              {interimText && (
                <span className="text-gray-500 italic">{interimText}</span>
              )}
              {!transcript && !interimText && (
                <span className="text-gray-600 italic text-sm">
                  {isRecording ? 'Start speaking...' : 'Transcript will appear here as you speak.'}
                </span>
              )}
            </p>
          </div>

          <div className="flex gap-3 justify-center">
            {!isRecording ? (
              <button
                onClick={startRecording}
                disabled={isProcessing}
                className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-teal-500/25 transition-all duration-200 active:scale-95"
              >
                <Circle className="w-4 h-4" />
                {hasStarted ? 'Start New Session' : 'Start Teaching'}
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="flex items-center gap-2 bg-red-500 hover:bg-red-400 text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-red-500/25 transition-all duration-200 active:scale-95"
              >
                <Square className="w-4 h-4 fill-current" />
                End Session
              </button>
            )}

            {isRecording && (
              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-full px-4 py-3">
                <MicOff className="w-4 h-4 text-gray-500" />
                <span className="text-gray-400 text-sm">{isListening ? 'Mic active' : 'Mic off'}</span>
              </div>
            )}
          </div>
        </div>

        <div className="w-72 flex flex-col gap-4">
          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Brain className="w-4 h-4 text-teal-400" />
              Topic
            </h3>
            <p className="text-teal-400 font-medium text-sm leading-relaxed">{topic}</p>
          </div>

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              AI Questions
              {aiInteractions.length > 0 && (
                <span className="ml-auto bg-amber-500/20 text-amber-400 text-xs px-2 py-0.5 rounded-full">
                  {aiInteractions.length}
                </span>
              )}
            </h3>

            {aiInteractions.length === 0 ? (
              <p className="text-gray-600 text-xs italic">
                AI will ask questions as you teach...
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {aiInteractions.map((interaction, i) => (
                  <div key={i} className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5">
                    <p className="text-amber-300 text-xs leading-relaxed">"{interaction.question}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isAISpeaking && currentAIQuestion && (
            <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-xl p-4 animate-pulse">
              <div className="flex items-center gap-2 mb-2">
                <Volume2 className="w-4 h-4 text-amber-400" />
                <span className="text-amber-400 text-xs font-bold uppercase tracking-wide">AI is asking:</span>
              </div>
              <p className="text-amber-200 text-sm leading-relaxed">"{currentAIQuestion}"</p>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4">
            <h3 className="text-white font-semibold text-sm mb-3">Stats</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-800/50 rounded-lg p-2 text-center">
                <p className="text-teal-400 text-lg font-bold">{formatTime(duration)}</p>
                <p className="text-gray-500 text-xs">Duration</p>
              </div>
              <div className="bg-gray-800/50 rounded-lg p-2 text-center">
                <p className="text-teal-400 text-lg font-bold">
                  {transcript.trim().split(/\s+/).filter(Boolean).length}
                </p>
                <p className="text-gray-500 text-xs">Words</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isProcessing && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 text-center shadow-2xl">
            <div className="w-12 h-12 border-2 border-teal-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">Generating your session report...</p>
            <p className="text-gray-400 text-sm mt-1">Analyzing your teaching performance</p>
          </div>
        </div>
      )}
    </div>
  );
}