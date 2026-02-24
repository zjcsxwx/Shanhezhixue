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
    <div className="relative w-36 h-36 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#1f2937" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-3xl font-bold text-white">{score}</span>
        <span className="block text-xs text-gray-400 mt-0.5">/ 100</span>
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
  return { label: language === 'zh' ? '需要提升' : 'Needs Work', color: 'text-red-400' };
}

function getFeedback(score: number, wordsPerMinute: number, sentenceCount: number, language: 'zh' | 'en'): string[] {
  const feedback: string[] = [];

  if (wordsPerMinute < 80) {
    feedback.push(language === 'zh' ? '尝试以更自然的语速讲话 — 目标为每分钟 100-150 字。' : 'Try speaking at a more natural pace — aim for 100-150 words per minute.');
  } else if (wordsPerMinute > 160) {
    feedback.push(language === 'zh' ? '很有活力，但请尝试稍稍放慢语速，以便听众跟上节奏。' : 'Great energy, but try slowing down slightly so your student can follow along.');
  } else {
    feedback.push(language === 'zh' ? '您的语速非常适中，容易理解。' : 'Your speaking pace was well-balanced and easy to follow.');
  }

  if (sentenceCount < 5) {
    feedback.push(language === 'zh' ? '您的解释比较简短。尝试使用更多示例和细节来丰富内容。' : 'Your explanation was quite brief. Try elaborating more with examples and details.');
  } else if (sentenceCount >= 15) {
    feedback.push(language === 'zh' ? '解释非常深入！您对该主题进行了全面的阐述。' : 'Impressive depth of explanation! You covered the topic thoroughly.');
  } else {
    feedback.push(language === 'zh' ? '解释长度适中。下次可以考虑加入更多实际例子。' : 'Good explanation length. Consider adding more real-world examples next time.');
  }

  if (score >= 70) {
    feedback.push(language === 'zh' ? '您展示了对费曼技巧的扎实掌握。继续保持！' : 'You demonstrated solid command of the Feynman Technique. Keep it up!');
  } else {
    feedback.push(language === 'zh' ? '练习脱稿讲解 — 费曼技巧在自然发挥时效果最好。' : 'Practice explaining the topic without notes — the Feynman Technique works best when spontaneous.');
  }

  return feedback;
}

interface DbSessionRow {
  id?: string;
  topic?: string;
  transcript?: string;
  ai_questions?: string;
  media_url?: string;
}

export default function ReportPage() {
  const { navigate, sessionData, topic, language } = useSession();
  const [dbData, setDbData] = useState<DbSessionRow | null>(null);
  const [playbackLoading, setPlaybackLoading] = useState(true);
  const [playbackError, setPlaybackError] = useState('');

  useEffect(() => {
    const fetchPlayback = async () => {
      if (!sessionData?.id) {
        setPlaybackLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('study_sessions')
          .select('*')
          .eq('id', sessionData.id)
          .single();

        if (error) throw error;
        setDbData(data);
      } catch (err) {
        console.error('获取回放数据失败:', err);
        setPlaybackError(language === 'zh' ? '无法加载云端视频，将显示本地记录' : 'Cloud video failed to load, showing local record');
      } finally {
        setPlaybackLoading(false);
      }
    };

    fetchPlayback();
  }, [sessionData?.id, language]);

  if (!sessionData) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400 mb-4">{language === 'zh' ? '未找到课程数据。' : 'No session data found.'}</p>
          <button onClick={() => navigate('home')} className="text-teal-400 hover:text-teal-300">
            {language === 'zh' ? '返回大厅' : 'Go back home'}
          </button>
        </div>
      </div>
    );
  }

  const { transcript, duration, aiInteractions, score = 0, wordsPerMinute = 0, sentenceCount = 0 } = sessionData;
  const { label: scoreLabel, color: scoreColor } = getScoreLabel(score, language);
  const feedback = getFeedback(score, wordsPerMinute, sentenceCount, language);
  const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;

  const mediaUrl = dbData?.media_url;
  const displayTranscript = dbData?.transcript ?? transcript;

  let parsedQuestions: { question: string; context?: string }[] = [];
  if (dbData?.ai_questions && dbData.ai_questions !== 'AI认为讲解完美，未提问' && dbData.ai_questions !== 'Perfect logic, no questions') {
    try {
      parsedQuestions = JSON.parse(dbData.ai_questions);
    } catch {
      parsedQuestions = aiInteractions;
    }
  } else {
    parsedQuestions = aiInteractions.map((a: any) => ({ question: a.question, context: a.context }));
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="flex items-center justify-between px-8 py-5 border-b border-gray-800/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center">
            <Brain className="w-4 h-4 text-teal-400" />
          </div>
          <span className="font-bold text-white text-lg tracking-tight">
            {language === 'zh' ? '山河大学' : 'FeynmanAI'}
          </span>
        </div>
        <span className="text-sm text-gray-400">{language === 'zh' ? '课程报告' : 'Session Report'}</span>
        <div className="w-28" />
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 overflow-y-auto pb-20">
        <button
          onClick={() => navigate('recording')}
          className="flex items-center gap-2 text-teal-400 hover:text-teal-300 mb-6 transition-colors font-medium"
        >
          <ArrowLeft className="w-5 h-5" />
          {language === 'zh' ? '返回录制舱' : 'Back to Recording'}
        </button>

        <div className="mb-8">
          <p className="text-gray-400 text-sm mb-1">{language === 'zh' ? '课题' : 'Topic'}</p>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <span className="bg-teal-500/20 text-teal-400 px-3 py-1 rounded-lg text-sm uppercase tracking-wide border border-teal-500/30">
              {language === 'zh' ? '课程回放' : 'Playback'}
            </span>
            {topic}
          </h1>
        </div>

        {/* 回放区域：左侧视频+字幕，右侧 AI 灵魂拷问 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-2xl">
              <div className="p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80">
                <Play className="w-5 h-5 text-teal-400" />
                <h2 className="text-white font-semibold">{language === 'zh' ? '云端讲解视频' : 'Cloud Video'}</h2>
              </div>
              {playbackLoading ? (
                <div className="aspect-video flex flex-col items-center justify-center bg-gray-800 text-gray-500 gap-3">
                  <Loader2 className="w-10 h-10 animate-spin text-teal-500" />
                  <p className="text-sm">{language === 'zh' ? '正在从云端调取课程回放...' : 'Loading video from cloud...'}</p>
                </div>
              ) : mediaUrl ? (
                <video
                  src={mediaUrl}
                  controls
                  className="w-full aspect-video bg-black outline-none"
                  playsInline
                />
              ) : (
                <div className="aspect-video flex flex-col items-center justify-center bg-gray-800 text-gray-500 gap-2">
                  <p className="text-sm">{playbackError || (language === 'zh' ? '无视频源' : 'No Video Source')}</p>
                  <p className="text-xs text-gray-600">{language === 'zh' ? '仅录制了画面时将显示视频' : 'Video will show here if recorded'}</p>
                </div>
              )}
            </div>

            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-xl">
              <div className="p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80">
                <FileText className="w-5 h-5 text-teal-400" />
                <h2 className="text-white font-semibold">{language === 'zh' ? '讲解原声字幕提取' : 'Transcription'}</h2>
              </div>
              <div className="p-6 text-gray-300 leading-relaxed max-h-48 overflow-y-auto">
                {displayTranscript || (language === 'zh' ? '暂无字幕记录' : 'No transcript recorded')}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 shadow-xl h-full flex flex-col">
              <div className="p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80">
                <MessageCircle className="w-5 h-5 text-amber-400" />
                <h2 className="text-white font-semibold">{language === 'zh' ? 'AI 导师灵魂拷问记录' : 'AI Q&A History'}</h2>
                <span className="ml-auto bg-amber-500/20 text-amber-400 text-xs px-2 py-1 rounded-full font-bold">
                  {parsedQuestions.length} {language === 'zh' ? '问' : 'Qs'}
                </span>
              </div>
              <div className="p-6 flex-1 bg-gray-900/40 overflow-y-auto">
                {parsedQuestions.length > 0 ? (
                  <div className="space-y-4">
                    {parsedQuestions.map((q, i) => (
                      <div key={i} className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 shadow-inner">
                        <p className="text-amber-300 text-base leading-relaxed font-medium mb-3">"{q.question}"</p>
                        {q.context && (
                          <div className="bg-gray-950/50 p-3 rounded-lg border border-gray-800">
                            <p className="text-gray-500 text-xs font-semibold mb-1 uppercase tracking-wider">
                              {language === 'zh' ? '触发该问题的讲解片段：' : 'Triggering context:'}
                            </p>
                            <p className="text-gray-400 text-sm italic">
                              "...{q.context.length > 80 ? q.context.substring(0, 80) + '...' : q.context}..."
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-32 text-center">
                    <p className="text-gray-500 text-sm">
                      🎯 {language === 'zh' ? '本次讲解逻辑非常严密，AI 导师未找到漏洞！' : 'Your explanation was flawless, AI found no loopholes!'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 原有成绩与反馈区域 */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-white mb-4 border-b border-gray-700 pb-2">
            {language === 'zh' ? '成绩单' : 'Scorecard'}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-8">
          <div className="col-span-1 bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col items-center justify-center gap-3">
            <ScoreRing score={score} />
            <div className="text-center">
              <p className={`font-bold text-lg ${scoreColor}`}>{scoreLabel}</p>
              <p className="text-gray-500 text-xs mt-0.5">{language === 'zh' ? '讲解得分' : 'Teaching Score'}</p>
            </div>
          </div>

          <div className="col-span-2 grid grid-cols-2 gap-4">
            {[
              { icon: <Clock className="w-5 h-5 text-blue-400" />, label: language === 'zh' ? '总时长' : 'Duration', value: formatDuration(duration), bg: 'bg-blue-500/10 border-blue-500/20' },
              { icon: <FileText className="w-5 h-5 text-teal-400" />, label: language === 'zh' ? '讲话字数' : 'Words Spoken', value: wordCount.toString(), bg: 'bg-teal-500/10 border-teal-500/20' },
              { icon: <Star className="w-5 h-5 text-amber-400" />, label: language === 'zh' ? '字数/分钟' : 'Words / Min', value: wordsPerMinute.toString(), bg: 'bg-amber-500/10 border-amber-500/20' },
              { icon: <MessageSquare className="w-5 h-5 text-purple-400" />, label: language === 'zh' ? 'AI 提问数' : 'AI Questions', value: aiInteractions.length.toString(), bg: 'bg-purple-500/10 border-purple-500/20' },
            ].map((stat) => (
              <div key={stat.label} className={`${stat.bg} border rounded-xl p-4 flex items-center gap-3`}>
                <div className="flex-shrink-0">{stat.icon}</div>
                <div>
                  <p className="text-white text-xl font-bold">{stat.value}</p>
                  <p className="text-gray-500 text-xs">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full">
            <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400" />
              {language === 'zh' ? '表现反馈' : 'Performance Feedback'}
            </h2>
            <div className="flex flex-col gap-3">
              {feedback.map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <ChevronRight className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                  <p className="text-gray-300 text-sm leading-relaxed">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-4 justify-center">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-8 py-3 rounded-full shadow-lg shadow-teal-500/25 transition-all duration-200 active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            {language === 'zh' ? '开始新录制' : 'New Session'}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              navigate('dashboard');
            }}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-gray-600 text-white font-semibold px-8 py-3 rounded-full transition-all duration-200 active:scale-95"
          >
            <BarChart2 className="w-4 h-4" />
            {language === 'zh' ? '个人主页' : 'Dashboard'}
          </button>

          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-gray-600 text-white font-semibold px-8 py-3 rounded-full transition-all duration-200 active:scale-95"
          >
            <Home className="w-4 h-4" />
            {language === 'zh' ? '大厅' : 'Home'}
          </button>
        </div>
      </main>
    </div>
  );
}