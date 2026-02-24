'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, Circle, Brain, Volume2, AlertCircle, Loader2, Upload, UserCog, CheckSquare, Square as SquareIcon, Crown, Lock } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSession } from '../context/SessionContext';
import { calculateScore } from '../lib/aiQuestions';
import { supabase } from '../lib/supabase';
import { getAITutorQuestion } from '../api/aiTutor';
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

  const [isPro, setIsPro] = useState(user?.user_metadata?.is_pro || false);
  const [showProModal, setShowProModal] = useState(false);

  const [selectedPersonas, setSelectedPersonas] = useState<string[]>(['strict']);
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

  const [aiInteractions, setAIInteractions] = useState<any[]>([]);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentSpeakingPersona, setCurrentSpeakingPersona] = useState('strict');

  const {
    transcript,
    interimText,
    isListening,
    isSupported: speechSupported,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition({ isRecordingRef, language });

  const togglePersona = (personaId: string) => {
    if (selectedPersonas.includes(personaId)) {
      if (selectedPersonas.length === 1) return;
      setSelectedPersonas(selectedPersonas.filter(p => p !== personaId));
    } else {
      if (!isPro && selectedPersonas.length >= 1) {
        setShowProModal(true);
        return;
      }
      setSelectedPersonas([...selectedPersonas, personaId]);
    }
  };

  const handleUpgradePro = async () => {
    if (!user) {
      setShowProModal(false);
      setShowAuthModal(true);
      return;
    }
    try {
      await supabase.auth.updateUser({ data: { is_pro: true } });
      setIsPro(true);
      setShowProModal(false);
      alert(language === 'zh' ? '支付成功！您已解锁多人设 AI 矩阵！' : 'Payment successful! AI Matrix unlocked!');
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKbFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setKnowledgeBase(event.target.result as string);
        alert(language === 'zh' ? `知识库 [${file.name}] 加载成功！` : 'Knowledge base loaded!');
      }
    };
    reader.readAsText(file);
  };

  const getVoiceSettings = (personaId: string) => {
    let rate = 0.95, pitch = 1.1;
    if (personaId === 'strict') { rate = 0.85; pitch = 0.9; } 
    else if (personaId === 'curious') { rate = 1.15; pitch = 1.4; } 
    else if (personaId === 'challenger') { rate = 1.05; pitch = 0.7; } 
    return { rate, pitch };
  };

  const getPersonaLabel = (id: string) => {
    if (id === 'strict') return language === 'zh' ? '🧐 严苛教授' : '🧐 Strict Prof';
    if (id === 'curious') return language === 'zh' ? '🥺 好奇小白' : '🥺 Beginner';
    return language === 'zh' ? '😈 抬杠刺客' : '😈 Challenger';
  };

  const speakIntro = useCallback((topicName: string) => {
    if (!('speechSynthesis' in window) || introSpoken) return;
    const introText = language === 'zh' 
      ? `我们准备好听你讲解${topicName}了。请开始吧！`
      : `We are ready to learn about ${topicName}. Please start!`;

    const utterance = new SpeechSynthesisUtterance(introText);
    utterance.rate = 0.95;
    utterance.pitch = 1.1;
    utterance.lang = language === 'zh' ? 'zh-CN' : 'en-US';
    
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) => (utterance.lang.startsWith('zh') && v.lang.startsWith('zh')) || v.name.includes('Google') || v.lang === utterance.lang
    );
    if (preferred) utterance.voice = preferred;
    
    window.speechSynthesis.speak(utterance);
    setIntroSpoken(true);
  }, [introSpoken, language]);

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
    (question: string, context: string, activePersona: string) => {
      if (isAISpeakingRef.current) return;
      isAISpeakingRef.current = true;
      setIsAISpeaking(true);
      setCurrentSpeakingPersona(activePersona);

      const interaction = { timestamp: Date.now(), question, context, persona: activePersona };
      setAIInteractions((prev) => [...prev, interaction]);

      stopListening();

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(question);
        
        const { rate, pitch } = getVoiceSettings(activePersona);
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
    [stopListening, startListening, language]
  );

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel();
    setAIInteractions([]);
    setIsAISpeaking(false);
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
        const randomPersona = selectedPersonas[Math.floor(Math.random() * selectedPersonas.length)] as any;
        
        const { question } = await getAITutorQuestion({ 
          transcript: lastPart, 
          topic, 
          language, 
          persona: randomPersona, 
          knowledgeBase 
        });
        
        if (question && isRecordingRef.current && !isAISpeakingRef.current) {
          speakQuestionAndPauseRecognition(question, lastPart, randomPersona);
        }
      } finally {
        isRequestingRef.current = false;
      }
    }, SILENCE_MS);

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [transcript, isRecording, topic, speakQuestionAndPauseRecognition, language, selectedPersonas, knowledgeBase]);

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
      setCameraError(language === 'zh' ? '无法访问摄像头，但仍会录制声音。' : 'Camera not available. Voice will be recorded.');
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
      try {
        const options = {
          mimeType: 'video/webm;codecs=vp8,opus',
          videoBitsPerSecond: 500000, 
          audioBitsPerSecond: 64000
        };
        const mediaRecorder = new MediaRecorder(streamRef.current, options);
        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) videoChunksRef.current.push(event.data);
        };
        mediaRecorder.start();
      } catch (e) {
        const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType: 'video/webm' });
        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) videoChunksRef.current.push(event.data);
        };
        mediaRecorder.start();
      }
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
                {language === 'zh' ? `${getPersonaLabel(currentSpeakingPersona)} 正在提问...` : `${getPersonaLabel(currentSpeakingPersona)} is asking...`}
              </div>
            )}

            {/* 当前存活的 AI 矩阵展示 */}
            <div className="absolute top-4 right-4 flex flex-col gap-2">
              {selectedPersonas.map(p => (
                <div key={p} className={`w-32 bg-gray-800/90 backdrop-blur-sm rounded-xl border-2 overflow-hidden shadow-lg p-2 flex items-center gap-2 transition-all ${isAISpeaking && currentSpeakingPersona === p ? 'border-amber-400 animate-pulse bg-gray-800' : 'border-teal-500/40 opacity-70'}`}>
                  <div className={`w-8 h-8 rounded-full flex flex-shrink-0 items-center justify-center ${isAISpeaking && currentSpeakingPersona === p ? 'bg-amber-500/20 text-amber-400' : 'bg-teal-500/20 text-teal-400'}`}>
                    <Brain className="w-4 h-4" />
                  </div>
                  <div className="text-left overflow-hidden">
                    <p className="text-white text-[10px] font-bold truncate">{getPersonaLabel(p)}</p>
                    <p className={`text-[9px] ${isAISpeaking && currentSpeakingPersona === p ? 'text-amber-400' : 'text-gray-500'}`}>
                      {isAISpeaking && currentSpeakingPersona === p ? (language === 'zh' ? '发言中...' : 'Speaking') : (language === 'zh' ? '旁听中' : 'Listening')}
                    </p>
                  </div>
                </div>
              ))}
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
          
          {!hasStarted && (
            <div className="bg-gray-900/60 border border-teal-500/30 rounded-xl p-4 shadow-[0_0_15px_rgba(20,184,166,0.1)]">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-teal-400" />
                  {language === 'zh' ? '构建 AI 听众矩阵' : 'AI Matrix'}
                </h3>
                {isPro && <span title="Pro Active"><Crown className="w-4 h-4 text-amber-400" /></span>}
              </div>
              
              <div className="space-y-2 mb-4">
                {[
                  { id: 'strict', label: language === 'zh' ? '🧐 严苛教授' : '🧐 Strict Prof' },
                  { id: 'curious', label: language === 'zh' ? '🥺 好奇小白' : '🥺 Beginner' },
                  { id: 'challenger', label: language === 'zh' ? '😈 抬杠刺客' : '😈 Challenger' }
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => togglePersona(p.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-all ${selectedPersonas.includes(p.id) ? 'bg-teal-500/20 border-teal-500/50 text-teal-300' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'}`}
                  >
                    <span className="flex items-center gap-2">
                      {selectedPersonas.includes(p.id) ? <CheckSquare className="w-4 h-4" /> : <SquareIcon className="w-4 h-4" />}
                      {p.label}
                    </span>
                    {!isPro && p.id !== 'strict' && <Lock className="w-3 h-3 text-gray-500" />}
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">{language === 'zh' ? '上传参考知识库 (.txt)' : 'Reference Material (.txt)'}</label>
                <label className="flex items-center justify-center gap-2 w-full bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-teal-500/50 border-dashed text-gray-300 text-sm rounded-lg px-3 py-3 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-teal-500" />
                  <span className="truncate max-w-[150px]">{kbFileName || (language === 'zh' ? '点击上传文本' : 'Upload text file')}</span>
                  <input type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4 flex-1 overflow-hidden flex flex-col">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              {language === 'zh' ? '听众提问记录' : 'Audience Q&A'}
              {aiInteractions.length > 0 && <span className="ml-auto bg-amber-500/20 text-amber-400 text-xs px-2 py-0.5 rounded-full">{aiInteractions.length}</span>}
            </h3>

            {aiInteractions.length === 0 ? (
              <p className="text-gray-600 text-xs italic">{language === 'zh' ? 'AI 矩阵将在您讲课时进行追问...' : 'AI Matrix will ask questions...'}</p>
            ) : (
              <div className="flex flex-col gap-2 overflow-y-auto pr-1">
                {aiInteractions.map((interaction, i) => (
                  <div key={i} className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5">
                    <p className="text-amber-500 text-[10px] font-bold mb-1">{getPersonaLabel(interaction.persona)}</p>
                    <p className="text-amber-300 text-xs leading-relaxed">"{interaction.question}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showProModal && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-gray-900 border border-amber-500/30 rounded-2xl w-full max-w-md shadow-2xl p-6 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
            <Crown className="w-16 h-16 text-amber-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">{language === 'zh' ? '解锁 AI 听众矩阵' : 'Unlock AI Matrix'}</h2>
            <p className="text-gray-400 text-sm mb-6">{language === 'zh' ? '免费版仅支持单名 AI 学生。升级至 Pro，让不同性格的 AI 对你进行全方位灵魂拷问！' : 'Free tier allows 1 AI. Upgrade to Pro for multi-persona interrogations!'}</p>
            <div className="flex gap-3">
              <button onClick={() => setShowProModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-white font-bold py-3 rounded-xl transition-all">
                {language === 'zh' ? '暂不需要' : 'Maybe Later'}
              </button>
              <button onClick={handleUpgradePro} className="flex-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-bold py-3 rounded-xl shadow-lg transition-all">
                {language === 'zh' ? '¥9.9 立即解锁' : '$1.99 Unlock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 text-center shadow-2xl">
            <Loader2 className="w-12 h-12 text-teal-400 animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">{language === 'zh' ? '正在压缩并上传视频...' : 'Compressing and uploading...'}</p>
          </div>
        </div>
      )}

      {showAuthModal && pendingPublishData && (
        <AuthPage onSuccess={() => publishSession(pendingPublishData.blob, pendingPublishData.duration)} onCancel={() => setShowAuthModal(false)} />
      )}
    </div>
  );
}