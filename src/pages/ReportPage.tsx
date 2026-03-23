import { useEffect, useState } from 'react';
import { Brain, Clock, FileText, MessageSquare, Star, Home, BarChart2, RefreshCw, ChevronRight, Play, MessageCircle, Loader2, ArrowLeft } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';

function ScoreRing({ score }: { score: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? '#14b8a6' : score >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div className="relative w-32 h-32 md:w-36 md:h-36 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#1f2937" strokeWidth="10" />
        <circle cx="60" cy="60" r={radius} fill="none" stroke={color} strokeWidth="10" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
      </svg>
      <div className="absolute text-center">
        <span className="text-2xl md:text-3xl font-bold text-white">{score}</span>
        <span className="block text-[10px] md:text-xs text-gray-400 mt-0.5">/ 100</span>
      </div>
    </div>
  );
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function getScoreLabel(score: number, language: 'zh' | 'en') {
  if (score >= 90) return { label: language === 'zh' ? '极佳' : 'Excellent', color: 'text-teal-400' };
  if (score >= 75) return { label: language === 'zh' ? '优秀' : 'Great', color: 'text-teal-400' };
  if (score >= 60) return { label: language === 'zh' ? '良好' : 'Good', color: 'text-amber-400' };
  if (score >= 40) return { label: language === 'zh' ? '一般' : 'Fair', color: 'text-amber-400' };
  return { label: language === 'zh' ? '需提升' : 'Needs Work', color: 'text-red-400' };
}

function getFeedback(score: number, wordsPerMinute: number, sentenceCount: number, language: 'zh' | 'en'): string[] {
  const feedback: string[] = [];
  if (wordsPerMinute < 80) feedback.push(language === 'zh' ? '尝试以更自然的语速讲话 — 目标为每分钟 100-150 字。' : 'Try speaking at a natural pace.');
  else if (wordsPerMinute > 160) feedback.push(language === 'zh' ? '很有活力，但请尝试稍稍放慢语速，以便听众跟上节奏。' : 'Great energy, but try slowing down slightly.');
  else feedback.push(language === 'zh' ? '您的语速非常适中，容易理解。' : 'Your speaking pace was well-balanced.');

  if (sentenceCount < 5) feedback.push(language === 'zh' ? '您的解释比较简短。尝试使用更多示例和细节来丰富内容。' : 'Your explanation was brief. Try elaborating more.');
  else if (sentenceCount >= 15) feedback.push(language === 'zh' ? '解释非常深入！您对该主题进行了全面的阐述。' : 'Impressive depth of explanation!');
  else feedback.push(language === 'zh' ? '解释长度适中。下次可以考虑加入更多实际例子。' : 'Good explanation length.');

  if (score >= 70) feedback.push(language === 'zh' ? '您展示了对费曼技巧的扎实掌握。优质内容可发布至大厅！' : 'You demonstrated solid command. Keep it up!');
  else feedback.push(language === 'zh' ? '练习脱稿讲解 — 费曼技巧在自然发挥时效果最好。' : 'Practice explaining without notes.');
  return feedback;
}

const getPersonaLabel = (id: string, lang: 'zh' | 'en') => {
  if (id === 'xiaoshan') return lang === 'zh' ? '🌱 小山 (基础)' : '🌱 Xiaoshan';
  if (id === 'lihua') return lang === 'zh' ? '📚 李华 (逻辑)' : '📚 Li Hua';
  if (id === 'liping') return lang === 'zh' ? '☕ 莉萍 (人文)' : '☕ Liping';
  return lang === 'zh' ? '👨‍🎓 课堂听众' : '👨‍🎓 Student';
};

interface DbSessionRow { id?: string; topic?: string; transcript?: string; ai_questions?: string; media_url?: string; }

export default function ReportPage() {
  const { navigate, sessionData, topic, language } = useSession();
  const [dbData, setDbData] = useState<DbSessionRow | null>(null);
  const [playbackLoading, setPlaybackLoading] = useState(true);

  useEffect(() => {
    const fetchPlayback = async () => {
      if (!sessionData?.id) { setPlaybackLoading(false); return; }
      try {
        const { data } = await supabase.from('study_sessions').select('*').eq('id', sessionData.id).single();
        if (data) setDbData(data);
      } catch (err) {} finally { setPlaybackLoading(false); }
    };
    fetchPlayback();
  }, [sessionData?.id]);

  if (!sessionData) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4 text-center">
        <div><p className="text-gray-400 mb-4">{language === 'zh' ? '未找到课程数据。' : 'No session data found.'}</p><button onClick={() => navigate('home')} className="text-teal-400 hover:text-teal-300 font-bold">{language === 'zh' ? '返回大厅' : 'Go back home'}</button></div>
      </div>
    );
  }

  const { transcript, duration, aiInteractions, score = 0, wordsPerMinute = 0, sentenceCount = 0 } = sessionData;
  const { label: scoreLabel, color: scoreColor } = getScoreLabel(score, language);
  const feedback = getFeedback(score, wordsPerMinute, sentenceCount, language);
  const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
  const mediaUrl = dbData?.media_url;
  const displayTranscript = dbData?.transcript ?? transcript;

  let parsedQuestions: any[] = [];
  try { if (dbData?.ai_questions) parsedQuestions = JSON.parse(dbData.ai_questions); else parsedQuestions = aiInteractions; } catch { parsedQuestions = aiInteractions; }

  return (
    <div className="min-h-screen bg-gray-950 text-white pb-20">
      {/* 📱 Mobile Responsive Header */}
      <header className="flex items-center justify-between px-4 md:px-8 py-4 border-b border-gray-800/50 sticky top-0 bg-gray-950/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center"><Brain className="w-4 h-4 text-teal-400" /></div>
          <span className="font-bold text-white md:text-lg tracking-tight hidden sm:block">{language === 'zh' ? '山河大学' : 'Shanhe Uni'}</span>
        </div>
        <span className="text-sm font-bold text-teal-400 bg-teal-400/10 px-3 py-1 rounded-full">{language === 'zh' ? '课堂复盘报告' : 'Session Report'}</span>
        <button onClick={() => navigate('home')} className="text-gray-400 hover:text-white text-sm font-medium">{language === 'zh' ? '返回大厅' : 'Home'}</button>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10">
        <button onClick={() => navigate('recording')} className="flex items-center gap-2 text-teal-400 hover:text-teal-300 mb-6 transition-colors font-medium text-sm md:text-base">
          <ArrowLeft className="w-4 h-4 md:w-5 md:h-5" /> {language === 'zh' ? '返回录制舱' : 'Back to Recording'}
        </button>

        <div className="mb-6 md:mb-8">
          <p className="text-gray-400 text-xs md:text-sm mb-1 uppercase tracking-wider">{language === 'zh' ? '授课主题' : 'Topic'}</p>
          <h1 className="text-2xl md:text-4xl font-bold text-white leading-tight">
            {topic}
          </h1>
        </div>

        {/* 📱 手机端自动变为上下堆叠：grid-cols-1 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 mb-8 md:mb-10">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-2xl">
              <div className="p-3 md:p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80"><Play className="w-4 h-4 md:w-5 md:h-5 text-teal-400" /><h2 className="text-white font-semibold text-sm md:text-base">{language === 'zh' ? '课堂实录回放' : 'Video Record'}</h2></div>
              {playbackLoading ? <div className="aspect-video flex flex-col items-center justify-center bg-gray-800 text-teal-500 gap-3"><Loader2 className="w-8 h-8 animate-spin" /></div> : mediaUrl ? <video src={mediaUrl} controls className="w-full aspect-video bg-black outline-none" playsInline /> : <div className="aspect-video flex items-center justify-center bg-gray-800 text-gray-500 text-sm">无视频源</div>}
            </div>
            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-xl">
              <div className="p-3 md:p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80"><FileText className="w-4 h-4 md:w-5 md:h-5 text-teal-400" /><h2 className="text-white font-semibold text-sm md:text-base">{language === 'zh' ? '授课原声字幕' : 'Transcription'}</h2></div>
              <div className="p-4 md:p-6 text-gray-300 leading-relaxed text-sm md:text-base max-h-48 overflow-y-auto">{displayTranscript || '暂无字幕记录'}</div>
            </div>
          </div>

          <div className="space-y-6 h-auto lg:h-full">
            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-xl h-full flex flex-col min-h-[300px] max-h-[500px]">
              <div className="p-3 md:p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80"><MessageCircle className="w-4 h-4 md:w-5 md:h-5 text-amber-400" /><h2 className="text-white font-semibold text-sm md:text-base">{language === 'zh' ? '课堂互动记录' : 'Q&A History'}</h2><span className="ml-auto bg-amber-500/20 text-amber-400 text-[10px] md:text-xs px-2 py-0.5 rounded-full font-bold">{parsedQuestions.length} 问</span></div>
              <div className="p-4 md:p-6 flex-1 bg-gray-900/40 overflow-y-auto">
                {parsedQuestions.length > 0 ? (
                  <div className="space-y-4">
                    {parsedQuestions.map((q, i) => (
                      <div key={i} className="bg-gray-800/80 border border-gray-700 rounded-xl p-3 md:p-4 shadow-sm">
                        <p className="text-teal-400 text-[10px] md:text-xs font-bold mb-1.5">{getPersonaLabel(q.persona, language)}</p>
                        <p className="text-gray-200 text-sm md:text-base leading-relaxed font-medium">"{q.question}"</p>
                      </div>
                    ))}
                  </div>
                ) : <div className="flex items-center justify-center h-full text-gray-500 text-sm">🎯 讲解逻辑严密，无提问</div>}
              </div>
            </div>
          </div>
        </div>

        <h2 className="text-lg md:text-xl font-bold text-white mb-4 md:mb-6 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-blue-400"/> {language === 'zh' ? 'AI 智能评分板' : 'AI Scorecard'}</h2>

        {/* 📱 手机端自适应两列或单列 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-8">
          <div className="col-span-1 bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-row md:flex-col items-center justify-center gap-4 md:gap-3">
            <ScoreRing score={score} />
            <div className="text-left md:text-center">
              <p className={`font-bold text-xl md:text-lg ${scoreColor}`}>{scoreLabel}</p>
              <p className="text-gray-500 text-xs mt-0.5">{language === 'zh' ? '讲解综合得分' : 'Overall Score'}</p>
            </div>
          </div>
          <div className="col-span-1 md:col-span-2 grid grid-cols-2 gap-3 md:gap-4">
            {[
              { icon: <Clock className="w-5 h-5 text-blue-400" />, label: '总时长', value: formatDuration(duration), bg: 'bg-blue-500/10 border-blue-500/20' },
              { icon: <FileText className="w-5 h-5 text-teal-400" />, label: '讲话字数', value: wordCount.toString(), bg: 'bg-teal-500/10 border-teal-500/20' },
              { icon: <Star className="w-5 h-5 text-amber-400" />, label: '字数/分钟', value: wordsPerMinute.toString(), bg: 'bg-amber-500/10 border-amber-500/20' },
              { icon: <MessageSquare className="w-5 h-5 text-purple-400" />, label: '互动数', value: aiInteractions.length.toString(), bg: 'bg-purple-500/10 border-purple-500/20' },
            ].map((stat) => (
              <div key={stat.label} className={`${stat.bg} border rounded-xl p-3 md:p-4 flex flex-col md:flex-row items-start md:items-center gap-2 md:gap-3`}>
                <div className="flex-shrink-0">{stat.icon}</div>
                <div>
                  <p className="text-white text-lg md:text-xl font-bold">{stat.value}</p>
                  <p className="text-gray-500 text-[10px] md:text-xs">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8 md:mb-10">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 md:p-6 w-full">
            <h2 className="text-white font-semibold mb-4 flex items-center gap-2"><Star className="w-4 h-4 md:w-5 md:h-5 text-amber-400" />表现反馈</h2>
            <div className="flex flex-col gap-3 md:gap-4">
              {feedback.map((item, i) => (<div key={i} className="flex items-start gap-3"><ChevronRight className="w-4 h-4 md:w-5 md:h-5 text-teal-500 flex-shrink-0 mt-0.5" /><p className="text-gray-300 text-sm md:text-base leading-relaxed">{item}</p></div>))}
            </div>
          </div>
        </div>

        {/* 📱 手机端按钮竖向排布充满宽度 */}
        <div className="flex flex-col sm:flex-row gap-3 md:gap-4 justify-center">
          <button onClick={() => navigate('recording')} className="flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-500 text-white font-bold px-6 py-3.5 md:py-3 rounded-full shadow-lg transition-all active:scale-95 w-full sm:w-auto">
            <RefreshCw className="w-4 h-4" /> {language === 'zh' ? '再讲一次' : 'Teach Again'}
          </button>
          <button onClick={() => navigate('home')} className="flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white font-bold px-6 py-3.5 md:py-3 rounded-full transition-all active:scale-95 w-full sm:w-auto">
            <Home className="w-4 h-4" /> {language === 'zh' ? '前往大厅发布' : 'Go to Hall'}
          </button>
        </div>
      </main>
    </div>
  );
}