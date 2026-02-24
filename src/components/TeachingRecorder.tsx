'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, Circle, Brain, Volume2, AlertCircle, Loader2, Upload, UserCog } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSession } from '../context/SessionContext';
import { calculateScore } from '../lib/aiQuestions';
import { supabase } from '../lib/supabase';
import { getAITutorQuestion } from '../api/aiTutor';
import type { AIInteraction } from '../types';
import AuthPage from './AuthPage';
import { useAuth } from '../context/AuthContext';

interface TeachingRecorderProps {
  topic: string;
}

export default function TeachingRecorder({ topic }: TeachingRecorderProps) {
  const { navigate, setSessionData, language } = useSession();
  const { user } = useAuth();
  
  const [isRecording, setIsRecording] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [introSpoken, setIntroSpoken] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingPublishData, setPendingPublishData] = useState<{ blob: Blob, duration: number } | null>(null);

  // 🚨 新增：AI人设与知识库状态
  const [persona, setPersona] = useState<'strict' | 'curious' | 'challenger'>('strict');
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [kbFileName, setKbFileName] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAISpeakingRef = useRef(false);
  const isRequestingRef = useRef(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);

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
  } = useSpeechRecognition({ isRecordingRef, language });

  // 🚨 新增：解析本地 TXT 文本文件为知识库
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKbFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setKnowledgeBase(event.target.result as string);
        alert(language === 'zh' ? `知识库 [${file.name}] 加载成功！AI 将严格受此限制。` : 'Knowledge base loaded!');
      }
    };
    reader.readAsText(file);
  };

  const getVoiceSettings = () => {
    let rate = 0.95, pitch = 1.1;
    if (persona === 'strict') { rate = 0.85; pitch = 0.9; } // 教授：语速慢，低沉
    else if (persona === 'curious') { rate = 1.15; pitch = 1.4; } // 小白：语速快，调子高
    else if (persona === 'challenger') { rate = 1.05; pitch = 0.7; } // 刺客：语速适中，极其低沉
    return { rate, pitch };
  };

  const speakIntro = useCallback((topicName: string) => {
    if (!('speechSynthesis' in window) || introSpoken) return;
    const introText = language === 'zh' 
      ? `我准备好学习关于${topicName}的知识了。请开始讲课吧！`
      : `I'm ready to learn about ${topicName}. Please start teaching me!`;

    const utterance = new SpeechSynthesisUtterance(introText);
    const { rate, pitch } = getVoiceSettings();
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.lang = language === 'zh' ? 'zh-CN' : 'en-US';
    
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) => (utterance.lang.startsWith('zh') && v.lang.startsWith('zh')) || v.name.includes('Google') || v.lang === utterance.lang
    );
    if (preferred) utterance.voice = preferred;
    
    window.speechSynthesis.speak(utterance);
    setIntroSpoken(true);
  }, [introSpoken, language, persona]);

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
        
        // 应用性格专属音效
        const { rate, pitch } = getVoiceSettings();
        utterance.rate = rate;
        utterance.pitch = pitch;
        utterance.volume = 1;
        utterance.lang = language === 'zh' ? 'zh-CN' : 'en-US';
        
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(
          (v) =>
            (utterance.lang.startsWith('zh') && v.lang.startsWith('zh')) ||
            v.name.includes('Google') ||
            v.name.includes('Natural') ||
            v.lang === utterance.lang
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
    [stopListening, startListening, language, persona]
  );

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel();
    setAIInteractions([]);
    setIsAISpeaking(false);
    setCurrentAIQuestion('');
    isAISpeakingRef.current = false;
    isRequestingRef.current = false;
    videoChunksRef.current = []; 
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
        // 🚨 传入性格和知识库
        const { question } = await getAITutorQuestion({ transcript: lastPart, topic, language, persona, knowledgeBase });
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
  }, [transcript, isRecording, topic, speakQuestionAndPauseRecognition, language, persona, knowledgeBase]);

  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      stopListening();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopListening]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true; 
      }
      setCameraError(null);
    } catch {
      setCameraError(language === 'zh' ? '无法访问摄像头，但仍会录制声音。' : 'Camera not available. Your voice will be recorded.');
    }
  };

  const startRecording = async () => {
    await startCamera();
    resetTranscript();
    resetTutor();
    setDuration(0);
    startTimeRef.current = Date.now();

    startListening();

    if (streamRef.current) {
      const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType: 'video/webm' });
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) videoChunksRef.current.push(event.data);
      };
      mediaRecorder.start();
    }

    timerRef.current = setInterval(() => {
      setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);

    isRecordingRef.current = true;
    setIsRecording(true);
    setHasStarted(true);
  };

  const stopRecording = async () => {
    isRecordingRef.current = false;
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    stopListening();
    setIsRecording(false);

    const finalDuration = Math.floor((Date.now() - startTimeRef.current) / 1000);
    let videoBlob = new Blob();

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      videoBlob = await new Promise<Blob>((resolve) => {
        mediaRecorderRef.current!.onstop = () => resolve(new Blob(videoChunksRef.current, { type: 'video/webm' }));
        mediaRecorderRef.current!.stop();
      });
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;

    if (!user) {
      setPendingPublishData({ blob: videoBlob, duration: finalDuration });
      setShowAuthModal(true);
      return;
    }

    await publishSession(videoBlob, finalDuration);
  };

  const publishSession = async (videoBlob: Blob, finalDuration: number) => {
    setShowAuthModal(false);
    setIsProcessing(true);

    let publicVideoUrl = '';
    if (videoBlob.size > 0) {
      try {
        const fileName = `session_${Date.now()}.webm`;
        const { error: uploadError } = await supabase.storage.from('course_media').upload(fileName, videoBlob, { contentType: 'video/webm' });
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = supabase.storage.from('course_media').getPublicUrl(fileName);
        publicVideoUrl = publicUrl;
      } catch (err) {
        console.error("Upload failed:", err);
      }
    }

    const { score, wordsPerMinute, sentenceCount } = calculateScore(transcript, finalDuration, aiInteractions.length);

    let savedId: string | undefined;
    try {
      const { data, error } = await supabase.from('study_sessions').insert({
          topic: topic,
          transcript: transcript,
          ai_questions: aiInteractions.length > 0 ? JSON.stringify(aiInteractions) : 'AI认为讲解完美，未提问',
          media_url: publicVideoUrl, 
          user_id: user?.id,
          author_name: user?.user_metadata?.username || user?.email?.split('@')[0] || '匿名创作者',
          is_published: false
        }).select().single();

      if (error) throw error;
      savedId = data?.id;
    } catch (err) {}

    setSessionData({ id: savedId, topic, transcript, duration: finalDuration, aiInteractions, score, wordsPerMinute, sentenceCount });
    setIsProcessing(false);
    navigate('report');
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const personaLabel = language === 'zh' 
    ? (persona === 'strict' ? '严苛教授' : persona === 'curious' ? '好奇小白' : '抬杠刺客')
    : (persona === 'strict' ? 'Strict Prof' : persona === 'curious' ? 'Beginner' : 'Challenger');

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex gap-4 flex-1 min-h-0">
        <div className="flex-1 flex flex-col gap-4">
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden aspect-video shadow-2xl border border-gray-700">
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />

            {!isRecording && !hasStarted && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                <div className="text-center">
                  <div className="w-20 h-20 rounded-full bg-teal-500/20 border-2 border-teal-500/50 flex items-center justify-center mx-auto mb-4">
                    <Mic className="w-8 h-8 text-teal-400" />
                  </div>
                  <p className="text-gray-400 text-sm">{language === 'zh' ? '准备就绪' : 'Ready to record'}</p>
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
                {language === 'zh' ? `${personaLabel} 正在提问...` : `${personaLabel} is asking...`}
              </div>
            )}

            <div className="absolute top-4 right-4 w-44 h-32 bg-gray-800/90 backdrop-blur-sm rounded-xl border-2 border-teal-500/60 overflow-hidden shadow-lg">
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isAISpeaking ? 'bg-amber-500/20 border-2 border-amber-400 animate-pulse' : 'bg-teal-500/20 border-2 border-teal-500/40'}`}>
                  <Brain className={`w-5 h-5 ${isAISpeaking ? 'text-amber-400' : 'text-teal-400'}`} />
                </div>
                <div className="text-center">
                  <p className="text-white text-xs font-semibold">{personaLabel}</p>
                  <p className={`text-xs mt-0.5 ${isAISpeaking ? 'text-amber-400' : isRecording ? 'text-teal-400' : 'text-gray-500'}`}>
                    {isAISpeaking ? (language === 'zh' ? '说话中...' : 'Speaking...') : isRecording ? (language === 'zh' ? '聆听中' : 'Listening') : (language === 'zh' ? '就绪' : 'Ready')}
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
              {language === 'zh' ? '浏览器不支持语音识别，请使用 Chrome。' : 'Speech recognition not supported.'}
            </div>
          )}

          <div className="relative bg-gray-900/60 border border-gray-700 rounded-xl p-4 min-h-[100px] max-h-[160px] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-teal-400 animate-pulse' : 'bg-gray-600'}`} />
              <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">
                {isListening ? (language === 'zh' ? '实时字幕' : 'Live Transcription') : (language === 'zh' ? '字幕记录' : 'Transcription')}
              </span>
            </div>
            <p className="text-gray-200 text-sm leading-relaxed">
              {transcript}
              {interimText && <span className="text-gray-500 italic">{interimText}</span>}
              {!transcript && !interimText && <span className="text-gray-600 italic text-sm">{isRecording ? (language === 'zh' ? '请讲话...' : 'Start speaking...') : ''}</span>}
            </p>
          </div>

          <div className="flex gap-3 justify-center">
            {!isRecording ? (
              <button onClick={startRecording} disabled={isProcessing} className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-teal-500/25 transition-all duration-200 active:scale-95">
                <Circle className="w-4 h-4" />
                {hasStarted ? (language === 'zh' ? '重新录制' : 'Restart') : (language === 'zh' ? '开始讲课' : 'Start Teaching')}
              </button>
            ) : (
              <button onClick={stopRecording} className="flex items-center gap-2 bg-red-500 hover:bg-red-400 text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-red-500/25 transition-all duration-200 active:scale-95">
                <Square className="w-4 h-4 fill-current" />
                {language === 'zh' ? '结束录制' : 'End Session'}
              </button>
            )}
            {isRecording && (
              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-full px-4 py-3">
                <MicOff className="w-4 h-4 text-gray-500" />
                <span className="text-gray-400 text-sm">{isListening ? (language === 'zh' ? '麦克风开启' : 'Mic active') : (language === 'zh' ? '麦克风关闭' : 'Mic off')}</span>
              </div>
            )}
          </div>
        </div>

        <div className="w-72 flex flex-col gap-4">
          
          {/* 🚨 新增：AI 人设与知识库设置区域 (仅录制前可改) */}
          {!hasStarted && (
            <div className="bg-gray-900/60 border border-teal-500/30 rounded-xl p-4 shadow-[0_0_15px_rgba(20,184,166,0.1)]">
              <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
                <UserCog className="w-4 h-4 text-teal-400" />
                {language === 'zh' ? 'AI 导师定制' : 'AI Customization'}
              </h3>
              
              <div className="mb-4">
                <label className="text-xs text-gray-400 mb-1.5 block">{language === 'zh' ? '选择听众性格' : 'Select Persona'}</label>
                <select 
                  value={persona} 
                  onChange={(e) => setPersona(e.target.value as any)}
                  className="w-full bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-2 outline-none focus:border-teal-500 transition-colors"
                >
                  <option value="strict">{language === 'zh' ? '🧐 严苛教授 (语速慢/挑刺)' : '🧐 Strict Professor'}</option>
                  <option value="curious">{language === 'zh' ? '🥺 好奇小白 (语速快/要例子)' : '🥺 Curious Beginner'}</option>
                  <option value="challenger">{language === 'zh' ? '😈 抬杠刺客 (低沉/找漏洞)' : '😈 Aggressive Challenger'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">{language === 'zh' ? '上传参考知识库 (.txt)' : 'Reference Material (.txt)'}</label>
                <label className="flex items-center justify-center gap-2 w-full bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-teal-500/50 border-dashed text-gray-300 text-sm rounded-lg px-3 py-3 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-teal-500" />
                  <span className="truncate max-w-[150px]">{kbFileName || (language === 'zh' ? '点击上传文本' : 'Upload text file')}</span>
                  <input type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                </label>
                {knowledgeBase && <p className="text-[10px] text-teal-400 mt-1.5">✓ {language === 'zh' ? '知识库已装载，AI将受此限制' : 'KB Loaded. AI restricted.'}</p>}
              </div>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4">
            <h3 className="text-white font-semibold text-sm mb-2 flex items-center gap-2">
              <Brain className="w-4 h-4 text-teal-400" />
              {language === 'zh' ? '讲解主题' : 'Topic'}
            </h3>
            <p className="text-teal-400 font-medium text-sm leading-relaxed">{topic}</p>
          </div>

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4 flex-1 overflow-hidden flex flex-col">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              {language === 'zh' ? 'AI 追问记录' : 'AI Questions'}
              {aiInteractions.length > 0 && <span className="ml-auto bg-amber-500/20 text-amber-400 text-xs px-2 py-0.5 rounded-full">{aiInteractions.length}</span>}
            </h3>

            {aiInteractions.length === 0 ? (
              <p className="text-gray-600 text-xs italic">{language === 'zh' ? 'AI 将在您讲课时进行追问...' : 'AI will ask questions as you teach...'}</p>
            ) : (
              <div className="flex flex-col gap-2 overflow-y-auto pr-1">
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
                <span className="text-amber-400 text-xs font-bold uppercase tracking-wide">{language === 'zh' ? 'AI 正在提问:' : 'AI is asking:'}</span>
              </div>
              <p className="text-amber-200 text-sm leading-relaxed">"{currentAIQuestion}"</p>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-800/50 rounded-lg p-2 text-center">
                <p className="text-teal-400 text-lg font-bold">{formatTime(duration)}</p>
                <p className="text-gray-500 text-xs">{language === 'zh' ? '时长' : 'Duration'}</p>
              </div>
              <div className="bg-gray-800/50 rounded-lg p-2 text-center">
                <p className="text-teal-400 text-lg font-bold">{transcript.trim().split(/\s+/).filter(Boolean).length}</p>
                <p className="text-gray-500 text-xs">{language === 'zh' ? '字数' : 'Words'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isProcessing && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 text-center shadow-2xl">
            <Loader2 className="w-12 h-12 text-teal-400 animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">{language === 'zh' ? '正在生成分析报告...' : 'Generating report...'}</p>
          </div>
        </div>
      )}

      {showAuthModal && pendingPublishData && (
        <AuthPage onSuccess={() => publishSession(pendingPublishData.blob, pendingPublishData.duration)} onCancel={() => setShowAuthModal(false)} />
      )}
    </div>
  );
}