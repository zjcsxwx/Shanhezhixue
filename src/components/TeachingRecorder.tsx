'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, Circle, Volume2, AlertCircle, Loader2, Upload, UserCog, CheckSquare, Square as SquareIcon, Crown, Lock, X, Info, Sprout, BookOpen, Heart } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSession } from '../context/SessionContext';
import { calculateScore } from '../lib/aiQuestions';
import { supabase } from '../lib/supabase';
import { getAITutorQuestion } from '../api/aiTutor';
import AuthPage from './AuthPage';
import { useAuth } from '../context/AuthContext';

interface TeachingRecorderProps { topic: string; }
const PERSONA_ORDER = ['xiaoshan', 'lihua', 'liping'];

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
  const [pendingUpgrade, setPendingUpgrade] = useState(false); 

  const [isPro, setIsPro] = useState(user?.user_metadata?.is_pro || false);
  const [showPricingModal, setShowPricingModal] = useState(false); 
  const [isSimulatingPayment, setIsSimulatingPayment] = useState(false);

  const [selectedPersonas, setSelectedPersonas] = useState<string[]>(['xiaoshan']);
  const [showBioModal, setShowBioModal] = useState<string | null>(null);
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [kbFileName, setKbFileName] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRequestingRef = useRef(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);

  const [aiInteractions, setAIInteractions] = useState<any[]>([]);
  const [questionQueue, setQuestionQueue] = useState<any[]>([]); 
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentSpeakingPersona, setCurrentSpeakingPersona] = useState('xiaoshan');
  const isAISpeakingRef = useRef(false);

  const { transcript, interimText, isListening, isSupported: speechSupported, startListening, stopListening, resetTranscript } = useSpeechRecognition({ isRecordingRef, language });

  useEffect(() => { setIsPro(user?.user_metadata?.is_pro || false); }, [user]);

  const togglePersona = (personaId: string) => {
    if (selectedPersonas.includes(personaId)) {
      if (selectedPersonas.length === 1) return; 
      setSelectedPersonas(selectedPersonas.filter(p => p !== personaId));
    } else {
      if (!isPro && selectedPersonas.length >= 1) {
        setShowPricingModal(true); 
        return;
      }
      setSelectedPersonas([...selectedPersonas, personaId]);
    }
  };

  const handlePayment = async (plan: 'monthly' | 'yearly') => {
    if (!user) { setShowPricingModal(false); setPendingUpgrade(true); setShowAuthModal(true); return; }
    setIsSimulatingPayment(true);
    setTimeout(async () => {
      try {
        await supabase.auth.updateUser({ data: { is_pro: true } });
        setIsPro(true);
        setShowPricingModal(false);
        alert(language === 'zh' ? `支付成功！多元化虚拟课堂已解锁！` : `Payment successful!`);
      } catch (e) {} finally { setIsSimulatingPayment(false); }
    }, 1500); 
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKbFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => { if (e.target?.result) setKnowledgeBase(e.target.result as string); };
    reader.readAsText(file);
  };

  const personaData: any = {
    xiaoshan: {
      id: 'xiaoshan', icon: <Sprout className="w-4 h-4" />,
      label: language === 'zh' ? '小山 (基础)' : 'Xiaoshan (Base)',
      color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/40',
      bio: language === 'zh' ? '背景：来自偏远乡村的留守儿童，教育资源匮乏。\n特长：拥有对未知事物无限的好奇心，善于通过生活常识理解世界。\n梦想：成为一名大山里的乡村教师。' : 'Background: Rural child.\nSpecialty: Curious and grounded.\nDream: Rural teacher.',
      voice: { rate: 1.15, pitch: 1.6, type: 'female' } 
    },
    lihua: {
      id: 'lihua', icon: <BookOpen className="w-4 h-4" />,
      label: language === 'zh' ? '李华 (逻辑)' : 'Li Hua (Logic)',
      color: 'text-blue-400', bg: 'bg-blue-500/20', border: 'border-blue-500/40',
      bio: language === 'zh' ? '背景：背负全家期望的县中高三理科生。\n特长：思维缜密，拥有极强的底层逻辑探究能力与钻研精神。\n梦想：考上顶尖学府，通过知识改变命运。' : 'Background: High school senior.\nSpecialty: Deep logical thinking.\nDream: Top university.',
      voice: { rate: 1.0, pitch: 0.8, type: 'male' } 
    },
    liping: {
      id: 'liping', icon: <Heart className="w-4 h-4" />,
      label: language === 'zh' ? '莉萍 (人文)' : 'Liping (Social)',
      color: 'text-pink-400', bg: 'bg-pink-500/20', border: 'border-pink-500/40',
      bio: language === 'zh' ? '背景：重点大学社会学系本科生。\n特长：极强的共情能力与社会人文关怀，善于发掘知识背后的现实价值。\n梦想：成为一名关注社会现实的公益记者。' : 'Background: College student.\nSpecialty: Empathy & Humanities.\nDream: Social journalist.',
      voice: { rate: 0.9, pitch: 1.1, type: 'female' } 
    }
  };

  const SILENCE_MS = 2000; 
  const LAST_CHARS = 400;

  const speakQuestionAndPauseRecognition = useCallback((question: string, context: string, activePersona: string) => {
    isAISpeakingRef.current = true;
    setIsAISpeaking(true);
    setCurrentSpeakingPersona(activePersona);

    setAIInteractions((prev) => [...prev, { timestamp: Date.now(), question, context, persona: activePersona }]);
    stopListening();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(question);
      
      const vSettings = personaData[activePersona].voice;
      utterance.rate = vSettings.rate;
      utterance.pitch = vSettings.pitch;
      utterance.lang = language === 'zh' ? 'zh-CN' : 'en-US';
      
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(v => 
        (utterance.lang.startsWith('zh') && v.lang.startsWith('zh')) && 
        (vSettings.type === 'male' ? (v.name.includes('Male') || v.name.includes('Yun')) : (v.name.includes('Female') || v.name.includes('Xiaoxiao')))
      ) || voices.find(v => v.lang.startsWith('zh'));
      
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => { setIsAISpeaking(false); isAISpeakingRef.current = false; if (isRecordingRef.current) startListening(); };
      utterance.onerror = () => { setIsAISpeaking(false); isAISpeakingRef.current = false; if (isRecordingRef.current) startListening(); };
      window.speechSynthesis.speak(utterance);
    } else {
      setIsAISpeaking(false);
      isAISpeakingRef.current = false;
      if (isRecordingRef.current) startListening();
    }
  }, [stopListening, startListening, language]);

  useEffect(() => {
    if (!isAISpeaking && questionQueue.length > 0 && isRecording && !isRequestingRef.current) {
      const nextQ = questionQueue[0];
      setQuestionQueue(prev => prev.slice(1)); 
      speakQuestionAndPauseRecognition(nextQ.question, nextQ.context, nextQ.persona);
    }
  }, [isAISpeaking, questionQueue, isRecording, speakQuestionAndPauseRecognition]);

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel();
    setAIInteractions([]);
    setQuestionQueue([]);
    setIsAISpeaking(false);
    isAISpeakingRef.current = false;
    isRequestingRef.current = false;
    videoChunksRef.current = []; 
  }, []);

  // 🚨 革命性升级：单次请求，批量获取所有人设的问题，绝不被防火墙拦截！
  useEffect(() => {
    if (!isRecording || !transcript.trim() || isAISpeakingRef.current || isRequestingRef.current) {
      if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
      return;
    }

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(async () => {
      silenceTimerRef.current = null;
      if (isAISpeakingRef.current || !isRecordingRef.current) return;

      const lastPart = transcript.slice(-LAST_CHARS).trim();
      if (lastPart.length < 8) return; 

      isRequestingRef.current = true;
      try {
        // 🚨 仅发送一次网络请求，获取包含多个回答的 JSON 数组
        const res = await getAITutorQuestion({ transcript: lastPart, topic, language, personas: selectedPersonas as any, knowledgeBase });
        
        if (res.questions && res.questions.length > 0 && isRecordingRef.current) {
          const mappedQ = res.questions.map((q: any) => ({ question: q.question, persona: q.persona, context: lastPart }));
          setQuestionQueue(prev => [...prev, ...mappedQ]);
        }
      } catch(err) {
        console.error(err);
      } finally {
        isRequestingRef.current = false;
      }
    }, SILENCE_MS);

    return () => { if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current); };
  }, [transcript, isRecording, topic, language, selectedPersonas, knowledgeBase]);

  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      stopListening();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') mediaRecorderRef.current.stop();
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [stopListening]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.muted = true; }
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
        const options = { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 500000, audioBitsPerSecond: 64000 };
        const mediaRecorder = new MediaRecorder(streamRef.current, options);
        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.ondataavailable = (event) => { if (event.data.size > 0) videoChunksRef.current.push(event.data); };
        mediaRecorder.start();
      } catch (e) {
        const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType: 'video/webm' });
        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.ondataavailable = (event) => { if (event.data.size > 0) videoChunksRef.current.push(event.data); };
        mediaRecorder.start();
      }
    }

    timerRef.current = setInterval(() => { setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000)); }, 1000);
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

    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;

    if (!user) { setPendingPublishData({ blob: videoBlob, duration: finalDuration }); setShowAuthModal(true); return; }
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
      } catch (err) {}
    }

    const { score, wordsPerMinute, sentenceCount } = calculateScore(transcript, finalDuration, aiInteractions.length);

    let savedId: string | undefined;
    try {
      const { data, error } = await supabase.from('study_sessions').insert({
          topic: topic, transcript,
          ai_questions: aiInteractions.length > 0 ? JSON.stringify(aiInteractions) : '讲解思路连贯，课堂互动良好。',
          media_url: publicVideoUrl, user_id: user?.id,
          author_name: user?.user_metadata?.username || user?.email?.split('@')[0] || '匿名导师',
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
                  <div className="w-20 h-20 rounded-full bg-teal-500/20 border-2 border-teal-500/50 flex items-center justify-center mx-auto mb-4"><Mic className="w-8 h-8 text-teal-400" /></div>
                  <p className="text-gray-400 text-sm">{language === 'zh' ? '讲台已就绪' : 'Ready to record'}</p>
                </div>
              </div>
            )}

            {isRecording && (
              <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-sm font-medium shadow-lg z-20">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                REC {formatTime(duration)}
              </div>
            )}

            {isAISpeaking && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gray-900/95 border border-gray-700 backdrop-blur-md text-white px-6 py-3 rounded-full text-sm font-medium shadow-2xl flex items-center gap-3 z-20">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                {personaData[currentSpeakingPersona].label.split(' ')[0]} 正在举手提问...
              </div>
            )}

            <div className="absolute top-4 right-4 flex flex-col gap-2 z-20">
              {PERSONA_ORDER.filter(pId => selectedPersonas.includes(pId)).map(pId => {
                const p = personaData[pId];
                const isThisSpeaking = isAISpeaking && currentSpeakingPersona === pId;
                return (
                  <div key={pId} className={`w-36 bg-gray-900/90 backdrop-blur-sm rounded-xl border p-2 flex items-center justify-between transition-all ${isThisSpeaking ? `border-${p.color.split('-')[1]}-400 shadow-[0_0_15px_rgba(255,255,255,0.2)]` : 'border-gray-700 opacity-80'}`}>
                    <div className="flex items-center gap-2 overflow-hidden">
                      <div className={`w-7 h-7 rounded-full flex flex-shrink-0 items-center justify-center ${isThisSpeaking ? p.bg : 'bg-gray-800'} ${p.color}`}>
                        {p.icon}
                      </div>
                      <div className="text-left overflow-hidden">
                        <p className="text-white text-[11px] font-bold truncate">{p.label.split(' ')[0]}</p>
                        <p className={`text-[9px] ${isThisSpeaking ? p.color : 'text-gray-500'}`}>
                          {isThisSpeaking ? (language === 'zh' ? '发言中' : 'Speaking') : (language === 'zh' ? '专注听讲' : 'Listening')}
                        </p>
                      </div>
                    </div>
                    <button onClick={() => setShowBioModal(pId)} className="p-1 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white transition-colors" title="查看档案">
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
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
                {isListening ? (language === 'zh' ? '实时字幕生成中' : 'Live Transcription') : (language === 'zh' ? '授课字幕记录' : 'Transcription')}
              </span>
            </div>
            <p className="text-gray-200 text-sm leading-relaxed">
              {transcript}
              {interimText && <span className="text-gray-500 italic">{interimText}</span>}
            </p>
          </div>

          <div className="flex gap-3 justify-center">
            {!isRecording ? (
              <button onClick={startRecording} disabled={isProcessing} className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-teal-500/25 active:scale-95">
                <Circle className="w-4 h-4" /> {hasStarted ? (language === 'zh' ? '重新开始授课' : 'Restart') : (language === 'zh' ? '开始讲课' : 'Start Teaching')}
              </button>
            ) : (
              <button onClick={stopRecording} className="flex items-center gap-2 bg-red-500 hover:bg-red-400 text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-red-500/25 active:scale-95">
                <Square className="w-4 h-4 fill-current" /> {language === 'zh' ? '结束本次讲课' : 'End Session'}
              </button>
            )}
          </div>
        </div>

        <div className="w-72 flex flex-col gap-4">
          {!hasStarted && (
            <div className="bg-gray-900/60 border border-teal-500/30 rounded-xl p-4 shadow-[0_0_15px_rgba(20,184,166,0.1)]">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2"><UserCog className="w-4 h-4 text-teal-400" />{language === 'zh' ? '邀请虚拟听众' : 'Invite Audience'}</h3>
                {isPro && <span title="Pro Active"><Crown className="w-4 h-4 text-amber-400" /></span>}
              </div>
              
              <div className="space-y-2 mb-4">
                {PERSONA_ORDER.map(pId => {
                  const p = personaData[pId];
                  const isChecked = selectedPersonas.includes(pId);
                  return (
                    <button key={pId} onClick={() => togglePersona(pId)} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-all ${isChecked ? `bg-gray-800 ${p.border} ${p.color}` : 'bg-gray-900 border-gray-800 text-gray-500 hover:bg-gray-800'}`}>
                      <span className="flex items-center gap-2">{isChecked ? <CheckSquare className="w-4 h-4" /> : <SquareIcon className="w-4 h-4" />}{p.label}</span>
                      {!isPro && pId !== 'xiaoshan' && <Lock className="w-3.5 h-3.5 text-gray-600" />}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">{language === 'zh' ? '上传参考教材/大纲 (.txt)' : 'Knowledge Base (.txt)'}</label>
                <label htmlFor="kb-upload" className="flex items-center justify-center gap-2 w-full bg-gray-800 border border-gray-700 hover:border-teal-500/50 border-dashed text-gray-400 text-sm rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" /><span className="truncate max-w-[150px]">{kbFileName || (language === 'zh' ? '点击上传文档' : 'Upload File')}</span>
                  <input id="kb-upload" name="kb-upload" type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4 flex-1 overflow-hidden flex flex-col">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" /> {language === 'zh' ? '课堂互动记录' : 'Classroom Q&A'}
            </h3>
            {aiInteractions.length === 0 ? (
              <p className="text-gray-600 text-xs italic">{language === 'zh' ? '虚拟听众将在您讲解停顿时举手提问...' : 'Audience will ask questions...'}</p>
            ) : (
              <div className="flex flex-col gap-3 overflow-y-auto pr-1">
                {aiInteractions.map((interaction, i) => {
                  const p = personaData[interaction.persona];
                  return (
                    <div key={i} className={`bg-gray-800/50 border ${p.border} rounded-lg p-3 relative`}>
                      <div className={`flex items-center gap-1.5 mb-1 ${p.color}`}>
                        {p.icon} <span className="text-[10px] font-bold">{p.label.split(' ')[0]}</span>
                      </div>
                      <p className="text-gray-300 text-xs leading-relaxed">"{interaction.question}"</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {showBioModal && (
        <div className="fixed inset-0 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4" onClick={() => setShowBioModal(null)}>
          <div className={`bg-gray-900 border ${personaData[showBioModal].border} rounded-2xl p-6 max-w-sm w-full shadow-2xl relative`} onClick={e => e.stopPropagation()}>
            <button onClick={() => setShowBioModal(null)} className="absolute top-4 right-4 text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
            <div className={`w-12 h-12 rounded-full ${personaData[showBioModal].bg} ${personaData[showBioModal].color} flex items-center justify-center mb-4`}>
              {personaData[showBioModal].icon}
            </div>
            <h3 className="text-xl font-bold text-white mb-4">{personaData[showBioModal].label}</h3>
            <div className="space-y-3 text-sm text-gray-300">
              {personaData[showBioModal].bio.split('\n').map((line: string, i: number) => (
                <p key={i} className="leading-relaxed bg-gray-800/50 p-3 rounded-lg border border-gray-700/50">{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPricingModal && (
        <div className="fixed inset-0 bg-gray-950/90 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col relative">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-900/80">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Crown className="w-6 h-6 text-amber-400" />{language === 'zh' ? '升级至 Pro 教育版' : 'Upgrade to Pro'}</h2>
              <button onClick={() => setShowPricingModal(false)} className="text-gray-500 hover:text-white transition-colors"><X className="w-6 h-6" /></button>
            </div>
            <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-6 bg-gray-950">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col">
                <h3 className="text-xl font-bold text-gray-300 mb-2">{language === 'zh' ? '基础版' : 'Basic'}</h3>
                <p className="text-3xl font-extrabold text-white mb-6">¥0<span className="text-sm text-gray-500 font-normal"> / 永久</span></p>
                <ul className="space-y-4 mb-8 flex-1 text-sm text-gray-400"><li>✓ 基础求知者听众互动</li><li>✓ 无限次在线试讲录制</li></ul>
                <button disabled className="w-full bg-gray-800 text-gray-500 font-bold py-3 rounded-xl cursor-not-allowed">{language === 'zh' ? '当前版本' : 'Current Plan'}</button>
              </div>
              <div className="bg-gradient-to-b from-amber-500/10 to-gray-900 border-2 border-amber-500/50 rounded-2xl p-6 flex flex-col relative transform md:scale-105 z-10">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-amber-500 text-black text-[10px] font-bold px-3 py-1 rounded-b-lg tracking-wider">最受欢迎</div>
                <h3 className="text-xl font-bold text-amber-400 mb-2 mt-2">{language === 'zh' ? '月度 Pro' : 'Monthly Pro'}</h3>
                <p className="text-3xl font-extrabold text-white mb-6">¥10<span className="text-sm text-gray-500 font-normal"> / 月</span></p>
                <ul className="space-y-4 mb-8 flex-1 text-sm text-gray-300">
                  <li><span className="text-amber-400 font-bold">✓ 解锁多视角虚拟课堂互动</span></li>
                  <li>✓ 专属教材与知识库上传</li>
                  <li>✓ 优质课程视频云端存储</li>
                </ul>
                <button onClick={() => handlePayment('monthly')} disabled={isSimulatingPayment} className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-white font-bold py-3 rounded-xl shadow-lg transition-all flex justify-center">
                  {isSimulatingPayment ? <Loader2 className="w-5 h-5 animate-spin" /> : (language === 'zh' ? '立即开通 (模拟)' : 'Subscribe')}
                </button>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col">
                <h3 className="text-xl font-bold text-gray-300 mb-2">{language === 'zh' ? '年度 Pro' : 'Yearly Pro'}</h3>
                <p className="text-3xl font-extrabold text-white mb-6">¥100<span className="text-sm text-gray-500 font-normal"> / 年</span></p>
                <ul className="space-y-4 mb-8 flex-1 text-sm text-gray-400"><li>✓ 包含月度所有教育特权</li><li><span className="text-teal-400">✓ 节省 16% 的学习成本</span></li></ul>
                <button onClick={() => handlePayment('yearly')} disabled={isSimulatingPayment} className="w-full bg-gray-800 hover:bg-gray-700 text-white font-bold py-3 rounded-xl transition-all flex justify-center border border-gray-700">
                  {isSimulatingPayment ? <Loader2 className="w-5 h-5 animate-spin" /> : (language === 'zh' ? '按年开通 (模拟)' : 'Subscribe Yearly')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 text-center shadow-2xl">
            <Loader2 className="w-12 h-12 text-teal-400 animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">{language === 'zh' ? '正在整理课堂录像与分析报告...' : 'Generating Report...'}</p>
          </div>
        </div>
      )}
      {showAuthModal && <AuthPage onSuccess={() => { setShowAuthModal(false); if (pendingPublishData) publishSession(pendingPublishData.blob, pendingPublishData.duration); else if (pendingUpgrade) { setPendingUpgrade(false); setShowPricingModal(true); } }} onCancel={() => { setShowAuthModal(false); setPendingUpgrade(false); }} />}
    </div>
  );
}