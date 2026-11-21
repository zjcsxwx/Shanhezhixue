'use client';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Mic, Square, Circle, Volume2, AlertCircle, Loader2, Upload, UserCog, CheckSquare, Square as SquareIcon, Crown, Lock, X, Info, Sprout, BookOpen, Heart, Globe, LockKeyhole, CheckCircle2, Hand, Tag, Plus, CheckCircle, PenTool, LayoutTemplate, Columns, MonitorPlay, Eraser, Wand2, Fish } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSession } from '../context/SessionContext';
import { calculateScore } from '../lib/aiQuestions';
import { supabase } from '../lib/supabase';
import { generatePersonaAvatarViaEdge, getDefaultPersonaStorageUrl } from '../lib/personaAvatars';
import { getAITutorQuestion, isAIConfigured } from '../api/aiTutor';
import AuthPage from './AuthPage';
import { useAuth } from '../context/AuthContext';
import AIAvatar from './AIAvatar';

interface TeachingRecorderProps { topic: string; }
const PERSONA_ORDER = ['xiaoshan', 'lihua', 'liping', 'dafeiyu'];
const AVAILABLE_TAGS = ['理工', '人文', '社科', '编程', '职场', '生活'];

// 预设头像：上传到 Supabase Storage `persona_avatars/defaults/{id}.png`；未上传时 AIAvatar 自动降级为占位
const BASE_PERSONA_DATA: any = {
  xiaoshan: { id: 'xiaoshan', icon: <Sprout className="w-4 h-4" />, label: '小山 (基础)', color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/40', bio: '来自乡村的留守儿童，渴望用常识理解世界。', voice: { rate: 1.15, pitch: 1.6, type: 'female' }, avatarUrl: getDefaultPersonaStorageUrl('xiaoshan') },
  lihua: { id: 'lihua', icon: <BookOpen className="w-4 h-4" />, label: '李华 (逻辑)', color: 'text-blue-400', bg: 'bg-blue-500/20', border: 'border-blue-500/40', bio: '县中理科生，寻找逻辑漏洞。', voice: { rate: 1.0, pitch: 0.8, type: 'male' }, avatarUrl: getDefaultPersonaStorageUrl('lihua') },
  liping: { id: 'liping', icon: <Heart className="w-4 h-4" />, label: '莉萍 (人文)', color: 'text-pink-400', bg: 'bg-pink-500/20', border: 'border-pink-500/40', bio: '社会学本科生，关注知识的社会价值。', voice: { rate: 0.9, pitch: 1.1, type: 'female' }, avatarUrl: getDefaultPersonaStorageUrl('liping') },
  ielts_tutor: { id: 'ielts_tutor', icon: <Globe className="w-4 h-4" />, label: '雅思导师', color: 'text-indigo-400', bg: 'bg-indigo-500/20', border: 'border-indigo-500/40', bio: '你是一位严苛但鼓励人的雅思前考官。请指出用户的语法错误、发音问题或逻辑断层，并用英文进行追问。', voice: { rate: 1.0, pitch: 1.0, type: 'female' }, avatarUrl: getDefaultPersonaStorageUrl('ielts_tutor') },
  dafeiyu: { id: 'dafeiyu', icon: <Fish className="w-4 h-4" />, label: '大肥鱼 (摸鱼)', color: 'text-sky-400', bg: 'bg-sky-500/20', border: 'border-sky-500/40', bio: 'DeepSeek 图标上那条蓝色小鲸鱼，嘴馋、爱摸鱼、有点傲娇；听不懂会老实举手，问题问得很具体，句子短。', voice: { rate: 1.05, pitch: 1.35, type: 'female' }, avatarUrl: getDefaultPersonaStorageUrl('dafeiyu') }
};

// 内嵌简易白板组件，补充了 style 类型声明修复报错
function Whiteboard({ className, style }: { className?: string, style?: React.CSSProperties }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        ctx.fillStyle = '#1e293b'; 
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  },[]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    isDrawing.current = true;
    draw(e);
  };

  const stopDrawing = () => {
    isDrawing.current = false;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) ctx.beginPath();
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#14b8a6'; 

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearBoard = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
    }
  };

  return (
    <div className={`relative ${className} bg-slate-800 overflow-hidden rounded-2xl border border-gray-700 shadow-inner`} style={style}>
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-crosshair touch-none"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseOut={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
      />
      <button onClick={clearBoard} className="absolute bottom-4 left-4 bg-gray-900/80 hover:bg-gray-800 text-gray-300 p-2 rounded-xl backdrop-blur-sm border border-gray-700 transition-colors shadow-lg z-10 flex items-center gap-2 text-sm">
        <Eraser className="w-4 h-4" /> 清空黑板
      </button>
    </div>
  );
}

export default function TeachingRecorder({ topic }: TeachingRecorderProps) {
  const { navigate, setSessionData, language } = useSession();
  const { user } = useAuth();
  
  const [selectedPersonas, setSelectedPersonas] = useState<string[]>(['xiaoshan']); 
  const [activeTutor, setActiveTutor] = useState<string | null>(null); 
  const [customStudents, setCustomStudents] = useState<any[]>([]);
  
  const [showCustomModal, setShowCustomModal] = useState(false);
  const[customName, setCustomName] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const[isGeneratingAvatar, setIsGeneratingAvatar] = useState(false);
  const [generatedAvatarUrl, setGeneratedAvatarUrl] = useState('');

  const [layoutStyle, setLayoutStyle] = useState<'casual' | 'balanced' | 'strict'>('casual');
  const [splitRatio, setSplitRatio] = useState(50); 
  const [showFloatingCam, setShowFloatingCam] = useState(true);
  const [floatingCamPos, setFloatingCamPos] = useState({ x: 20, y: 20 });

  const personaData = useMemo(() => {
    const merged = { ...BASE_PERSONA_DATA };
    customStudents.forEach(cs => { merged[cs.id] = cs; });
    return merged;
  }, [customStudents]);

  const[isRecording, setIsRecording] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const[duration, setDuration] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const[pendingPublishData, setPendingPublishData] = useState<{ blob: Blob, duration: number, isPublic: boolean, isPaid: boolean, tags: string[] } | null>(null);
  const [pendingUpgrade, setPendingUpgrade] = useState(false); 
  const [showPublishDialog, setShowPublishDialog] = useState(false);
  const[tempVideoData, setTempVideoData] = useState<{ blob: Blob, duration: number } | null>(null);

  const [isPro, setIsPro] = useState(user?.user_metadata?.is_pro || false);
  const [showPricingModal, setShowPricingModal] = useState(false); 
  const[isSimulatingPayment, setIsSimulatingPayment] = useState(false);

  const[showBioModal, setShowBioModal] = useState<string | null>(null);
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [kbFileName, setKbFileName] = useState('');

  const lastGeneratedQuestionRef = useRef<string | null>(null);
  const lastProcessedTextRef = useRef<string>('');
  
  const[resolvedCount, setResolvedCount] = useState(0);
  const [raisedHand, setRaisedHand] = useState<{ persona: string, question: string, context: string } | null>(null);
  const[resolvedToast, setResolvedToast] = useState<string | null>(null);
  
  const[selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');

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
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentSpeakingPersona, setCurrentSpeakingPersona] = useState('xiaoshan');
  const isAISpeakingRef = useRef(false);

  const { transcript, interimText, isListening, isSupported: speechSupported, startListening, stopListening, resetTranscript } = useSpeechRecognition({ isRecordingRef, language });

  useEffect(() => {
    let restartTimer: NodeJS.Timeout;
    if (isRecording && !isListening && !isAISpeakingRef.current) {
      restartTimer = setTimeout(() => {
        if (isRecordingRef.current) startListening();
      }, 500); 
    }
    return () => clearTimeout(restartTimer);
  }, [isRecording, isListening, startListening]);

  useEffect(() => { setIsPro(user?.user_metadata?.is_pro || false); }, [user]);

  /** 通义万相（国内）→ Edge Function → Supabase Storage */
  const handleGenerateAIAvatar = async () => {
    if (!customPrompt.trim()) {
      alert(language === 'zh' ? '请先填写提示词/人设' : 'Please enter a prompt.');
      return;
    }
    if (!user) {
      alert(language === 'zh' ? '请先登录后再生成头像' : 'Please sign in first.');
      return;
    }
    setIsGeneratingAvatar(true);
    try {
      const namePart = customName.trim() ? `${customName.trim()}，` : '';
      const { publicUrl } = await generatePersonaAvatarViaEdge(`${namePart}${customPrompt.trim()}`);
      setGeneratedAvatarUrl(publicUrl);
    } catch (e) {
      console.error(e);
      alert(
        language === 'zh'
          ? '生成失败：请确认已部署 Edge Function「generate-persona-avatar」、已在 Supabase 配置密钥 DASHSCOPE_API_KEY，并重试。'
          : 'Avatar generation failed. Check Edge Function and DASHSCOPE_API_KEY.'
      );
    } finally {
      setIsGeneratingAvatar(false);
    }
  };

  const handlePickLocalAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!user) {
      alert(language === 'zh' ? '请先登录后再上传头像' : 'Please sign in first.');
      return;
    }
    const ext = (file.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png';
    const path = `${user.id}/manual_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('persona_avatars').upload(path, file, {
      contentType: file.type || 'image/png',
      upsert: false,
    });
    if (error) {
      alert(language === 'zh' ? '上传失败，请检查是否已创建 Storage 桶 persona_avatars' : 'Upload failed.');
      return;
    }
    const { data } = supabase.storage.from('persona_avatars').getPublicUrl(path);
    setGeneratedAvatarUrl(data.publicUrl);
  };

  const toggleStudent = (personaId: string) => {
    if (activeTutor) setActiveTutor(null);
    if (selectedPersonas.includes(personaId)) {
      if (selectedPersonas.length === 1) return; 
      setSelectedPersonas(selectedPersonas.filter(p => p !== personaId));
    } else {
      if (!isPro && !customStudents.find(c => c.id === personaId) && personaId !== 'xiaoshan') { 
        setShowPricingModal(true); return; 
      }
      setSelectedPersonas([...selectedPersonas, personaId]);
    }
  };

  const toggleTutor = (tutorId: string) => {
    if (activeTutor === tutorId) {
      setActiveTutor(null);
      setSelectedPersonas(['xiaoshan']); 
    } else {
      setSelectedPersonas([]); 
      setActiveTutor(tutorId);
    }
  };

  const handleSaveCustomStudent = () => {
    if (!customName.trim() || !customPrompt.trim()) return;
    const newId = `custom_${Date.now()}`;
    const newStudent = {
      id: newId,
      icon: <UserCog className="w-4 h-4" />,
      label: customName.trim(),
      color: 'text-purple-400',
      bg: 'bg-purple-500/20',
      border: 'border-purple-500/40',
      bio: customPrompt.trim(),
      voice: { rate: 1.0, pitch: 1.0, type: 'male' },
      avatarUrl: generatedAvatarUrl || ''
    };
    setCustomStudents(prev => [...prev, newStudent]);
    setActiveTutor(null); 
    setSelectedPersonas(prev =>[...prev, newId]);
    setShowCustomModal(false);
    setCustomName('');
    setCustomPrompt('');
    setGeneratedAvatarUrl('');
  };

  const handlePayment = async (plan: 'monthly' | 'yearly') => {
    if (!user) { setShowPricingModal(false); setPendingUpgrade(true); setShowAuthModal(true); return; }
    setIsSimulatingPayment(true);
    setTimeout(async () => {
      try {
        await supabase.auth.updateUser({ data: { is_pro: true } });
        setIsPro(true); setShowPricingModal(false);
        alert(language === 'zh' ? `支付成功！` : `Payment successful!`);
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

  const SILENCE_MS = 2000; 
  const LAST_CHARS = 400;

  const speakQuestionAndPauseRecognition = useCallback((question: string, context: string, activePersona: string) => {
    isAISpeakingRef.current = true; setIsAISpeaking(true); setCurrentSpeakingPersona(activePersona);
    setAIInteractions((prev) =>[...prev, { timestamp: Date.now(), question, context, persona: activePersona }]);
    
    stopListening();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(question);
      const vSettings = personaData[activePersona]?.voice || personaData['xiaoshan'].voice;
      utterance.rate = vSettings.rate; utterance.pitch = vSettings.pitch; utterance.lang = 'zh-CN';
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(v => (v.lang.startsWith('zh')) && (vSettings.type === 'male' ? (v.name.includes('Male') || v.name.includes('Yun')) : (v.name.includes('Female') || v.name.includes('Xiaoxiao')))) || voices.find(v => v.lang.startsWith('zh'));
      if (preferred) utterance.voice = preferred;
      
      utterance.onend = () => { setIsAISpeaking(false); isAISpeakingRef.current = false; if (isRecordingRef.current) startListening(); };
      utterance.onerror = () => { setIsAISpeaking(false); isAISpeakingRef.current = false; if (isRecordingRef.current) startListening(); };
      window.speechSynthesis.speak(utterance);
    } else {
      setIsAISpeaking(false); isAISpeakingRef.current = false; if (isRecordingRef.current) startListening();
    }
  }, [stopListening, startListening, personaData]);

  const handleCallOnStudent = () => {
    if (!raisedHand) return;
    speakQuestionAndPauseRecognition(raisedHand.question, raisedHand.context, raisedHand.persona);
    setRaisedHand(null);
  };

  const handleIgnoreHand = () => { setRaisedHand(null); };

  const resetTutor = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    window.speechSynthesis?.cancel(); 
    setAIInteractions([]); setRaisedHand(null); setResolvedToast(null); setResolvedCount(0); 
    lastGeneratedQuestionRef.current = null;
    lastProcessedTextRef.current = '';
    setIsAISpeaking(false); isAISpeakingRef.current = false; isRequestingRef.current = false; videoChunksRef.current =[]; 
  },[]);

  useEffect(() => {
    if (!isRecording || !transcript.trim() || isAISpeakingRef.current || isRequestingRef.current || raisedHand) {
      if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
      return;
    }
    
    const activeAgents = activeTutor ?[activeTutor] : selectedPersonas;
    if (activeAgents.length === 0) return;

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(async () => {
      silenceTimerRef.current = null;
      if (isAISpeakingRef.current || !isRecordingRef.current) return;
      
      const lastPart = transcript.slice(-LAST_CHARS).trim();
      if (lastPart.length < 8) return; 
      
      if (lastPart === lastProcessedTextRef.current) return; 
      
      isRequestingRef.current = true;
      lastProcessedTextRef.current = lastPart;

      try {
        const dynamicContext = activeAgents.map(id => ({
           id: id,
           label: personaData[id].label,
           bio: personaData[id].bio
        }));

        const res = await getAITutorQuestion({ 
          transcript: lastPart, 
          topic, 
          language, 
          personas: activeAgents as any,
          dynamicPersonas: dynamicContext as any, 
          knowledgeBase, 
          lastQuestion: lastGeneratedQuestionRef.current 
        });

        if (res.questions && res.questions.length > 0 && isRecordingRef.current) {
          const firstQ = res.questions[0];
          
          if (firstQ.is_resolved) {
             setResolvedCount(prev => prev + 1); 
             lastGeneratedQuestionRef.current = null; 
             const resolvedPersona = personaData[firstQ.persona] ? firstQ.persona : activeAgents[0];
             setResolvedToast(`✨ ${personaData[resolvedPersona].label.split(' ')[0]} 听懂了！`);
             setTimeout(() => setResolvedToast(null), 3000);
          }
          
          if (firstQ.question && firstQ.question !== 'PERFECT') {
            if (firstQ.question === lastGeneratedQuestionRef.current) return; 
            
            let validPersona = firstQ.persona;
            if (!activeAgents.includes(validPersona) || !personaData[validPersona]) {
               validPersona = activeAgents[0];
            }

            lastGeneratedQuestionRef.current = firstQ.question; 
            if (activeTutor) {
              speakQuestionAndPauseRecognition(firstQ.question, lastPart, validPersona);
            } else {
              setRaisedHand({ persona: validPersona, question: firstQ.question, context: lastPart });
            }
          }
        }
      } catch(err) {
        console.error("AI 提问失败", err);
      } finally { 
        isRequestingRef.current = false; 
      }
    }, SILENCE_MS);
    
    return () => { if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current); };
  },[transcript, isRecording, topic, language, selectedPersonas, activeTutor, knowledgeBase, raisedHand, personaData]);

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

  const startRecording = async () => {
    if (!isAIConfigured()) {
      alert(language === 'zh'
        ? '提示：没有读取到 Supabase 配置，本次课堂 AI 学生不会提问。\n请检查 Vercel 环境变量 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY，并确认已部署 ai-tutor 云函数。'
        : 'Supabase is not configured — AI students will stay silent.\nCheck VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY and deploy the ai-tutor function.');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.muted = true; }
      setCameraError(null);
    } catch { setCameraError(language === 'zh' ? '无法访问摄像头，但仍会录制声音。' : 'Camera not available.'); }

    resetTranscript(); resetTutor(); setDuration(0); startTimeRef.current = Date.now(); startListening();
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
    isRecordingRef.current = true; setIsRecording(true); setHasStarted(true);
  };

  const stopRecording = async () => {
    isRecordingRef.current = false;
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    stopListening(); setIsRecording(false);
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
    setTempVideoData({ blob: videoBlob, duration: finalDuration });
    setShowPublishDialog(true);
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      if (selectedTags.length >= 3) return;
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleAddCustomTag = () => {
    const cleanTag = customTagInput.trim().replace(/^#/, '');
    if (!cleanTag) return;
    if (selectedTags.includes(cleanTag)) { setCustomTagInput(''); return; }
    if (selectedTags.length >= 3) { alert('最多只能添加3个标签'); return; }
    setSelectedTags([...selectedTags, cleanTag]);
    setCustomTagInput('');
  };

  const handleConfirmPublish = async (isPublic: boolean, isPaid: boolean) => {
    setShowPublishDialog(false);
    if (!tempVideoData) return;
    if (!user) {
      setPendingPublishData({ blob: tempVideoData.blob, duration: tempVideoData.duration, isPublic, isPaid, tags: selectedTags });
      setShowAuthModal(true); return;
    }
    await publishSession(tempVideoData.blob, tempVideoData.duration, isPublic, isPaid, selectedTags);
  };

  const publishSession = async (videoBlob: Blob, finalDuration: number, isPublic: boolean, isPaid: boolean, tags: string[]) => {
    setShowAuthModal(false); setIsProcessing(true); 
    let publicVideoUrl = '';
    if (videoBlob.size > 0) {
      try {
        const fileName = `session_${Date.now()}.webm`;
        const { error: uploadError } = await supabase.storage.from('course_media').upload(fileName, videoBlob, { contentType: 'video/webm' });
        if (uploadError) throw uploadError; 
        const { data: { publicUrl } } = supabase.storage.from('course_media').getPublicUrl(fileName);
        publicVideoUrl = publicUrl;
      } catch (err: any) {
        alert(`视频上传失败！请检查网络设置。`);
        setIsProcessing(false); return; 
      }
    }
    const { score, wordsPerMinute, sentenceCount } = calculateScore(transcript, finalDuration, aiInteractions.length, resolvedCount);
    let savedId: string | undefined;
    try {
      const { data, error } = await supabase.from('study_sessions').insert({
          topic: topic, transcript,
          ai_questions: aiInteractions.length > 0 ? JSON.stringify(aiInteractions) : '讲解连贯，无须提问。',
          media_url: publicVideoUrl, user_id: user?.id,
          author_name: user?.user_metadata?.username || user?.email?.split('@')[0] || '匿名导师',
          is_published: isPublic, is_paid: isPaid, score: score, likes: 0, tags: tags 
        }).select().single();
      if (error) throw error;
      savedId = data?.id;
    } catch (err) {}
    setSessionData({ id: savedId, topic, transcript, duration: finalDuration, aiInteractions, score, wordsPerMinute, sentenceCount });
    setIsProcessing(false);
    navigate('report');
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60); const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const renderActiveAgentsList = activeTutor ?['ielts_tutor'] : [...PERSONA_ORDER, ...customStudents.map(c=>c.id)].filter(pId => selectedPersonas.includes(pId));

  const currentDisplayedAvatarId = isAISpeaking
    ? currentSpeakingPersona
    : (activeTutor ?? selectedPersonas[0] ?? 'xiaoshan');
  const activeAvatarData = personaData[currentDisplayedAvatarId];
  const displayAvatarRole = currentDisplayedAvatarId === 'ielts_tutor' ? 'tutor' : 'student';

  const renderVideoArea = (isFloating = false) => (
    <div className={`relative bg-gray-900 overflow-hidden border border-gray-700 shadow-2xl ${isFloating ? 'w-full h-full rounded-b-lg' : 'w-full h-full rounded-2xl aspect-video'}`}>
      <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
      
      {/* 真实 AI Avatar，动态传参 */}
      <div className="absolute top-4 right-4 z-40">
         <AIAvatar 
           role={displayAvatarRole} 
           topic={topic} 
           hasStarted={hasStarted} 
           avatarUrl={activeAvatarData?.avatarUrl || undefined}
           label={activeAvatarData?.label}
         />
      </div>

      {!isRecording && !hasStarted && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80 z-10 pointer-events-none">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-teal-500/20 border-2 border-teal-500/50 flex items-center justify-center mx-auto mb-3">
              <Mic className="w-6 h-6 text-teal-400" />
            </div>
            <p className="text-gray-400 text-xs">摄像头已就绪</p>
          </div>
        </div>
      )}
      
      {isRecording && (
        <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-xs font-medium shadow-lg z-20 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />REC {formatTime(duration)}
        </div>
      )}
      
      {raisedHand && !activeTutor && personaData[raisedHand.persona] && (
        <div className="absolute top-1/4 right-20 bg-gray-900/95 border border-amber-500/50 p-4 rounded-2xl flex flex-col items-center shadow-[0_0_30px_rgba(245,158,11,0.2)] animate-fade-in-down z-30 scale-90 origin-right">
          <div className="relative">
            <Hand className="w-8 h-8 text-amber-400 mb-2 animate-bounce" />
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">1</span>
          </div>
          <span className="text-white font-bold text-sm mb-1">{personaData[raisedHand.persona].label.split(' ')[0]} 正在举手</span>
          <div className="flex gap-2 w-full mt-2">
            <button onClick={handleCallOnStudent} className="flex-1 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold py-1.5 px-3 rounded-md transition-colors">点名</button>
            <button onClick={handleIgnoreHand} className="px-2 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white text-[10px] font-bold py-1.5 rounded-md transition-colors">忽略</button>
          </div>
        </div>
      )}

      {resolvedToast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-green-500/90 border border-green-400 backdrop-blur-md text-white px-4 py-1.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-2 z-30 animate-fade-in-down">
          <CheckCircle2 className="w-4 h-4" /> {resolvedToast}
        </div>
      )}

      {isAISpeaking && personaData[currentSpeakingPersona] && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gray-900/95 border border-gray-700 backdrop-blur-md text-white px-4 py-2 rounded-full text-xs font-medium shadow-2xl flex items-center gap-2 z-20 pointer-events-none">
          <div className="flex gap-1">
            <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          {personaData[currentSpeakingPersona].label.split(' ')[0]} 发言中
        </div>
      )}

      <div className="absolute bottom-16 right-4 flex flex-col gap-2 z-20">
        {renderActiveAgentsList.map(pId => {
          const p = personaData[pId]; 
          if (!p) return null;
          const isThisSpeaking = isAISpeaking && currentSpeakingPersona === pId; 
          const isThisRaising = raisedHand?.persona === pId;
          return (
            <div key={pId} className={`w-32 bg-gray-900/90 backdrop-blur-sm rounded-xl border p-2 flex items-center justify-between transition-all ${isThisSpeaking || isThisRaising ? `border-${p.color.split('-')[1]}-400 shadow-[0_0_15px_rgba(255,255,255,0.2)]` : 'border-gray-700 opacity-80'}`}>
              <div className="flex items-center gap-2 overflow-hidden">
                <div className={`w-6 h-6 rounded-full flex flex-shrink-0 items-center justify-center ${isThisSpeaking || isThisRaising ? p.bg : 'bg-gray-800'} ${p.color}`}>
                  {isThisRaising ? <Hand className="w-3 h-3" /> : p.icon}
                </div>
                <div className="text-left overflow-hidden">
                  <p className="text-white text-[10px] font-bold truncate">{p.label.split(' ')[0]}</p>
                  <p className={`text-[8px] ${isThisSpeaking || isThisRaising ? p.color : 'text-gray-500'}`}>
                    {isThisSpeaking ? '发言中' : isThisRaising ? '举手中...' : '专注听讲'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full relative">
      
      <div className="flex justify-between items-center mb-4 bg-gray-900/40 p-2 rounded-2xl border border-gray-800">
        <div className="flex bg-gray-950 rounded-xl p-1 border border-gray-800">
          <button onClick={() => setLayoutStyle('casual')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${layoutStyle === 'casual' ? 'bg-teal-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}>
            <LayoutTemplate className="w-4 h-4" /> 轻松直播
          </button>
          <button onClick={() => setLayoutStyle('balanced')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${layoutStyle === 'balanced' ? 'bg-teal-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}>
            <Columns className="w-4 h-4" /> 平衡交流风
          </button>
          <button onClick={() => setLayoutStyle('strict')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${layoutStyle === 'strict' ? 'bg-teal-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}>
            <MonitorPlay className="w-4 h-4" /> 严谨教学风
          </button>
        </div>

        <div className="flex gap-3 pr-2">
          {!isRecording ? (
            <button onClick={startRecording} disabled={isProcessing} className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold px-6 py-2 rounded-full shadow-lg shadow-teal-500/25 active:scale-95">
              <Circle className="w-4 h-4" /> {hasStarted ? '重新开始录制' : '开始录制'}
            </button>
          ) : (
            <button onClick={stopRecording} className="flex items-center gap-2 bg-red-500 hover:bg-red-400 text-white text-sm font-semibold px-6 py-2 rounded-full shadow-lg shadow-red-500/25 active:scale-95">
              <Square className="w-4 h-4 fill-current" /> 结束录制
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-4 flex-1 min-h-0 relative">
        <div className="flex-1 flex gap-4 min-w-0 relative">
          
          {layoutStyle === 'casual' && (
            <div className="w-full flex flex-col gap-4">
              {renderVideoArea(false)}
              <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4 min-h-[100px] overflow-y-auto">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-teal-400 animate-pulse' : 'bg-gray-600'}`} />
                  <span className="text-xs text-gray-500 font-medium">实时字幕生成中</span>
                </div>
                <p className="text-gray-200 text-sm leading-relaxed">{transcript}{interimText && <span className="text-gray-500 italic">{interimText}</span>}</p>
              </div>
            </div>
          )}

          {layoutStyle === 'balanced' && (
            <div className="flex w-full h-full bg-gray-950 rounded-2xl border border-gray-800 overflow-hidden">
              <Whiteboard className="h-full rounded-none" style={{ width: `${splitRatio}%` }} />
              
              <div 
                className="w-1.5 bg-gray-800 hover:bg-teal-500 cursor-col-resize transition-colors z-50 shadow-[0_0_10px_rgba(0,0,0,0.5)]"
                onMouseDown={(e) => {
                  const startX = e.clientX;
                  const startRatio = splitRatio;
                  const onMouseMove = (moveEvent: MouseEvent) => {
                    const delta = moveEvent.clientX - startX;
                    const newRatio = Math.max(30, Math.min(70, startRatio + (delta / window.innerWidth) * 100));
                    setSplitRatio(newRatio);
                  };
                  const onMouseUp = () => {
                    window.removeEventListener('mousemove', onMouseMove);
                    window.removeEventListener('mouseup', onMouseUp);
                  };
                  window.addEventListener('mousemove', onMouseMove);
                  window.addEventListener('mouseup', onMouseUp);
                }}
              />

              <div className="h-full flex flex-col gap-2 p-2 bg-gray-900" style={{ width: `${100 - splitRatio}%` }}>
                {renderVideoArea(false)}
                <div className="flex-1 bg-gray-900/60 border border-gray-700 rounded-xl p-3 overflow-y-auto">
                  <p className="text-gray-200 text-xs leading-relaxed">{transcript}{interimText && <span className="text-gray-500 italic">{interimText}</span>}</p>
                </div>
              </div>
            </div>
          )}

          {layoutStyle === 'strict' && (
            <div className="w-full h-full relative rounded-2xl overflow-hidden border border-gray-800 bg-gray-900">
              <Whiteboard className="absolute inset-0 rounded-none border-none" />
              
              {!showFloatingCam && (
                 <button onClick={() => setShowFloatingCam(true)} className="absolute top-4 left-4 bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-lg z-50 flex items-center gap-1 transition-colors">
                   <MonitorPlay className="w-4 h-4" /> 开启摄像头
                 </button>
              )}

              {showFloatingCam && (
                <div 
                  className="absolute z-50 shadow-[0_10px_40px_rgba(0,0,0,0.5)] bg-gray-900 rounded-lg flex flex-col"
                  style={{ left: floatingCamPos.x, top: floatingCamPos.y, width: '320px', height: '210px' }}
                >
                  <div 
                    className="h-7 bg-gray-800 cursor-move rounded-t-lg flex justify-between items-center px-3 border-b border-gray-700"
                    onMouseDown={(e) => {
                       const startX = e.clientX - floatingCamPos.x;
                       const startY = e.clientY - floatingCamPos.y;
                       const onMouseMove = (moveEvent: MouseEvent) => setFloatingCamPos({ x: moveEvent.clientX - startX, y: moveEvent.clientY - startY });
                       const onMouseUp = () => {
                         window.removeEventListener('mousemove', onMouseMove);
                         window.removeEventListener('mouseup', onMouseUp);
                       };
                       window.addEventListener('mousemove', onMouseMove);
                       window.addEventListener('mouseup', onMouseUp);
                    }}
                  >
                    <span className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Cam View</span>
                    <button onClick={() => setShowFloatingCam(false)} className="text-gray-400 hover:text-white transition-colors"><X className="w-3.5 h-3.5"/></button>
                  </div>
                  <div className="flex-1 relative">
                    {renderVideoArea(true)}
                  </div>
                </div>
              )}
              
              <div className="absolute bottom-0 left-0 w-full h-20 bg-gradient-to-t from-gray-950/80 to-transparent pointer-events-none z-10 flex items-end p-4">
                 <p className="text-white text-sm drop-shadow-md w-full truncate">{transcript}{interimText && <span className="text-gray-400 italic">{interimText}</span>}</p>
              </div>
            </div>
          )}
        </div>

        <div className="w-72 flex flex-col gap-4">
          {!hasStarted && (
            <div className="bg-gray-900/60 border border-teal-500/30 rounded-xl p-4 shadow-[0_0_15px_rgba(20,184,166,0.1)] overflow-y-auto max-h-[70vh]">
              <div className="mb-4">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2 mb-3">
                  <UserCog className="w-4 h-4 text-teal-400" /> AI 学生
                </h3>
                <div className="space-y-2">
                  {[...PERSONA_ORDER, ...customStudents.map(c => c.id)].map(pId => {
                    const p = personaData[pId]; 
                    const isChecked = selectedPersonas.includes(pId);
                    const isDisabled = activeTutor !== null; 
                    
                    return (
                      <button key={pId} onClick={() => toggleStudent(pId)} disabled={isDisabled} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-all ${isDisabled ? 'opacity-40 cursor-not-allowed bg-gray-900 border-gray-800' : isChecked ? `bg-gray-800 ${p.border} ${p.color}` : 'bg-gray-900 border-gray-800 text-gray-500 hover:bg-gray-800'}`}>
                        <span className="flex items-center gap-2">
                          {isChecked ? <CheckSquare className="w-4 h-4" /> : <SquareIcon className="w-4 h-4" />}
                          {p.label}
                        </span>
                        {!isPro && pId !== 'xiaoshan' && !customStudents.find(c => c.id === pId) && <Lock className="w-3.5 h-3.5 text-gray-600" />}
                      </button>
                    );
                  })}
                  
                  <button onClick={() => setShowCustomModal(true)} disabled={activeTutor !== null} className="w-full border border-dashed border-gray-700 text-gray-500 hover:text-teal-400 hover:border-teal-500/50 py-2 rounded-lg text-xs flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                    <Plus className="w-3 h-3" /> 自定义AI学生
                  </button>
                </div>
              </div>

              <div className="my-5 border-t border-gray-800" />

              <div className="mb-4">
                <h3 className="text-white font-semibold text-sm flex items-center justify-between mb-3">
                  <span className="flex items-center gap-2"><Crown className="w-4 h-4 text-indigo-400" /> AI 导师</span>
                  <span className="bg-indigo-500/20 text-indigo-400 text-[10px] px-2 py-0.5 rounded border border-indigo-500/30">测试</span>
                </h3>
                <div className="space-y-2">
                  <button onClick={() => toggleTutor('ielts_tutor')} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-all ${activeTutor === 'ielts_tutor' ? 'bg-indigo-900/40 border-indigo-500/50 text-indigo-300 shadow-[0_0_10px_rgba(99,102,241,0.2)]' : 'bg-gray-900 border-gray-800 text-gray-500 hover:bg-gray-800'}`}>
                    <span className="flex items-center gap-2">
                      {activeTutor === 'ielts_tutor' ? <CheckCircle className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                      {personaData['ielts_tutor'].label}
                    </span>
                  </button>
                </div>
              </div>

              <div className="my-5 border-t border-gray-800" />

              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">上传参考教材/大纲 (.txt)</label>
                <label htmlFor="kb-upload" className="flex items-center justify-center gap-2 w-full bg-gray-800 border border-gray-700 hover:border-teal-500/50 border-dashed text-gray-400 text-sm rounded-lg px-3 py-2.5 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" />
                  <span className="truncate max-w-[150px]">{kbFileName || '点击上传文档'}</span>
                  <input id="kb-upload" name="kb-upload" type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            </div>
          )}

          <div className="bg-gray-900/60 border border-gray-700 rounded-xl p-4 flex-1 overflow-hidden flex flex-col">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" /> 课堂互动记录
            </h3>
            {aiInteractions.length === 0 ? (
              <p className="text-gray-600 text-xs italic">讲到痛点时，AI 会发声...</p>
            ) : (
              <div className="flex flex-col gap-3 overflow-y-auto pr-1">
                {aiInteractions.map((interaction, i) => {
                  const p = personaData[interaction.persona];
                  if(!p) return null;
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

      {showCustomModal && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-[250] p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <UserCog className="w-5 h-5 text-teal-400" /> 创建自定义 AI 学生
            </h3>
            
            <div className="flex flex-col items-center mb-5 relative group">
               <div className="w-24 h-24 rounded-full border-2 border-gray-700 overflow-hidden bg-gray-800 flex items-center justify-center mb-2 shadow-inner relative">
                  {generatedAvatarUrl ? (
                    <img src={generatedAvatarUrl} alt="生成的头像" className="w-full h-full object-cover" />
                  ) : (
                    <UserCog className="w-8 h-8 text-gray-500" />
                  )}
                  {isGeneratingAvatar && (
                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center">
                      <Loader2 className="w-6 h-6 text-teal-400 animate-spin mb-1" />
                      <span className="text-[10px] text-teal-400">绘制中</span>
                    </div>
                  )}
               </div>
               
               <div className="flex flex-wrap items-center justify-center gap-2">
                 <button 
                   type="button"
                   onClick={handleGenerateAIAvatar} 
                   disabled={isGeneratingAvatar || !customPrompt.trim()}
                   className="flex items-center gap-1 text-xs text-teal-400 hover:text-teal-300 disabled:opacity-40 disabled:cursor-not-allowed bg-teal-500/10 px-3 py-1.5 rounded-full border border-teal-500/30 transition-colors"
                 >
                   <Wand2 className="w-3 h-3" /> 通义万相生成头像
                 </button>
                 <label className="flex items-center gap-1 text-xs text-gray-400 hover:text-white cursor-pointer bg-gray-800 px-3 py-1.5 rounded-full border border-gray-600 transition-colors">
                   <Upload className="w-3 h-3" /> 本地上传
                   <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePickLocalAvatar} />
                 </label>
               </div>
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-xs text-gray-400 block mb-1">学生称呼</label>
                <input type="text" value={customName} onChange={e => setCustomName(e.target.value)} placeholder="例如：杠精老王" maxLength={10} className="w-full bg-gray-950 border border-gray-700 text-white px-3 py-2 rounded-lg text-sm outline-none focus:border-teal-500" />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">提示词 (影响对话和头像生成)</label>
                <textarea value={customPrompt} onChange={e => setCustomPrompt(e.target.value)} placeholder="例如：你是一个严谨的物理学霸，戴着眼镜，总是寻找逻辑漏洞..." rows={3} className="w-full bg-gray-950 border border-gray-700 text-white px-3 py-2 rounded-lg text-sm outline-none focus:border-teal-500 resize-none" />
              </div>
            </div>
            
            <div className="flex gap-3">
              <button onClick={() => setShowCustomModal(false)} className="flex-1 bg-gray-800 text-gray-400 hover:text-white py-2 rounded-lg text-sm font-bold transition-colors">取消</button>
              <button onClick={handleSaveCustomStudent} disabled={!customName.trim() || !customPrompt.trim()} className="flex-1 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2 rounded-lg text-sm font-bold transition-colors shadow-lg">保存并选中</button>
            </div>
          </div>
        </div>
      )}

      {showPublishDialog && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-[150] p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative">
            <h3 className="text-2xl font-bold text-white mb-2 text-center">🎉 授课录制完成！</h3>
            <p className="text-gray-400 text-center mb-6 text-sm">选择学科标签与发布方式，让知识传递更远。</p>
            
            <div className="mb-6">
              <label className="text-sm font-bold text-gray-300 mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2"><Tag className="w-4 h-4 text-teal-400" /> 课程标签</span>
                <span className="text-xs text-gray-500 font-normal">{selectedTags.length}/3</span>
              </label>
              
              <div className="flex flex-wrap gap-2 mb-3">
                {AVAILABLE_TAGS.map(tag => (
                  <button 
                    key={tag} 
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${selectedTags.includes(tag) ? 'bg-teal-500/20 text-teal-400 border-teal-500/50' : 'bg-gray-800 text-gray-400 border-gray-700 hover:border-gray-500'}`}
                  >
                    #{tag}
                  </button>
                ))}
                
                {selectedTags.filter(t => !AVAILABLE_TAGS.includes(t)).map(tag => (
                   <button 
                     key={tag} 
                     onClick={() => toggleTag(tag)}
                     className="px-3 py-1.5 rounded-full text-xs font-bold transition-all border bg-teal-500/20 text-teal-400 border-teal-500/50 flex items-center gap-1 group"
                   >
                     #{tag} <X className="w-3 h-3 group-hover:text-red-400" />
                   </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomTag(); } }}
                  placeholder="输入自定义标签(回车添加)"
                  maxLength={10}
                  className="flex-1 bg-gray-950 border border-gray-700 text-white px-3 py-2.5 rounded-xl text-sm outline-none focus:border-teal-500 transition-colors"
                />
                <button
                  onClick={handleAddCustomTag}
                  disabled={!customTagInput.trim() || selectedTags.length >= 3}
                  className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2.5 rounded-xl transition-colors border border-gray-700 flex-shrink-0"
                  title="添加自定义标签"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button onClick={() => handleConfirmPublish(true, false)} className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-teal-500/20 active:scale-95">
                <Globe className="w-5 h-5" /> 公开分享至大厅 (免费)
              </button>
              <button onClick={() => isPro ? handleConfirmPublish(true, true) : setShowPricingModal(true)} className={`w-full flex items-center justify-center gap-2 font-bold py-3 rounded-xl transition-all active:scale-95 ${isPro ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-gray-800 text-gray-500 border border-gray-700'}`}>
                <Crown className="w-5 h-5" /> 设为付费专属课程 {isPro ? '' : '(需 Pro)'}
              </button>
              <button onClick={() => handleConfirmPublish(false, false)} className="w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 hover:text-white font-bold py-3 rounded-xl transition-all active:scale-95 mt-2">
                <LockKeyhole className="w-5 h-5 text-gray-400" /> 仅存为个人复盘 (不公开)
              </button>
            </div>
          </div>
        </div>
      )}

      {showBioModal && personaData[showBioModal] && (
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
        <div className="fixed inset-0 bg-gray-950/90 backdrop-blur-sm flex items-center justify-center z-[250] p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col relative">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-900/80">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Crown className="w-6 h-6 text-amber-400" />升级至 Pro 教育版</h2>
              <button onClick={() => setShowPricingModal(false)} className="text-gray-500 hover:text-white transition-colors"><X className="w-6 h-6" /></button>
            </div>
            <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-6 bg-gray-950">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col">
                <h3 className="text-xl font-bold text-gray-300 mb-2">基础版</h3>
                <p className="text-3xl font-extrabold text-white mb-6">¥0<span className="text-sm text-gray-500 font-normal"> / 永久</span></p>
                <button disabled className="w-full bg-gray-800 text-gray-500 font-bold py-3 rounded-xl cursor-not-allowed mt-auto">当前版本</button>
              </div>
              <div className="bg-gradient-to-b from-amber-500/10 to-gray-900 border-2 border-amber-500/50 rounded-2xl p-6 flex flex-col relative transform md:scale-105 z-10">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-amber-500 text-black text-[10px] font-bold px-3 py-1 rounded-b-lg tracking-wider">最受欢迎</div>
                <h3 className="text-xl font-bold text-amber-400 mb-2 mt-2">月度 Pro</h3>
                <p className="text-3xl font-extrabold text-white mb-6">¥10<span className="text-sm text-gray-500 font-normal"> / 月</span></p>
                <button onClick={() => handlePayment('monthly')} disabled={isSimulatingPayment} className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-white font-bold py-3 rounded-xl shadow-lg transition-all flex justify-center mt-auto">
                  {isSimulatingPayment ? <Loader2 className="w-5 h-5 animate-spin" /> : '立即开通'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-[300]">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 text-center shadow-2xl">
            <Loader2 className="w-12 h-12 text-teal-400 animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">正在计算教学得分并生成报告...</p>
          </div>
        </div>
      )}

      {showAuthModal && (
        <AuthPage 
          onSuccess={() => { setShowAuthModal(false); if (pendingPublishData) publishSession(pendingPublishData.blob, pendingPublishData.duration, pendingPublishData.isPublic, pendingPublishData.isPaid, pendingPublishData.tags); else if (pendingUpgrade) { setPendingUpgrade(false); setShowPricingModal(true); } }} 
          onCancel={() => { setShowAuthModal(false); setPendingUpgrade(false); }} 
        />
      )}
    </div>
  );
}