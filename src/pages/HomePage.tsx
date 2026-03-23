import React, { useEffect, useState } from 'react';
import { Brain, Mic, PlayCircle, Video, MessageCircle, Clock, Loader2, Globe, User, Star, Heart, Flame, Compass, Bell } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';
import { calculateScore } from '../lib/aiQuestions';
import { useAuth } from '../context/AuthContext'; // 🚨 引入 AuthContext 获取当前登录用户

export default function HomePage() {
  const { navigate, setTopic, setWatchSessionId, language } = useSession();
  const { user } = useAuth(); // 获取登录状态
  const [inputTopic, setInputTopic] = useState('');
  const [publicSessions, setPublicSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'top' | 'latest'>('top');
  
  // 🚨 新增：未读消息红点状态
  const [unreadCount, setUnreadCount] = useState(0);

  const recommendedTopics = language === 'zh' 
    ? ['量子力学', 'Vue3 响应式原理', '费曼学习法', '微积分基本定理']
    : ['Quantum Mechanics', 'React Hooks', 'Feynman Technique', 'Calculus'];

  useEffect(() => {
    fetchPublicSessions();
  }, [filter]);

  // 🚨 新增：拉取当前用户的未读消息数
  useEffect(() => {
    if (!user) return;
    const fetchUnreadMessages = async () => {
      try {
        const { count, error } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('receiver_id', user.id)
          .eq('is_read', false);
        
        if (!error && count !== null) {
          setUnreadCount(count);
        }
      } catch (e) {
        console.error('Failed to fetch messages');
      }
    };

    fetchUnreadMessages();

    // 可选的高阶功能：监听数据库变化，实现别人发私信时红点秒亮 (Realtime)
    const subscription = supabase
      .channel('public:messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${user.id}` }, payload => {
        setUnreadCount(prev => prev + 1);
      })
      .subscribe();

    return () => { supabase.removeChannel(subscription); };
  }, [user]);

  const fetchPublicSessions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('study_sessions').select('*').eq('is_published', true).order('created_at', { ascending: false }).limit(50); 
      if (error) throw error;
      let sessions = data || [];

      if (filter === 'top') {
        sessions.sort((a, b) => {
          const aiScoreA = a.score || calculateScore(a.transcript || '', 0, a.ai_questions && a.ai_questions !== '[]' && !a.ai_questions.includes('完美') ? 1 : 0, 0).score;
          const aiScoreB = b.score || calculateScore(b.transcript || '', 0, b.ai_questions && b.ai_questions !== '[]' && !b.ai_questions.includes('完美') ? 1 : 0, 0).score;
          const likesA = a.likes || 0; const likesB = b.likes || 0;
          const commentsA = a.comments ? a.comments.length : 0; const commentsB = b.comments ? b.comments.length : 0;
          const hotnessA = (aiScoreA * 0.5) + (likesA * 15) + (commentsA * 25);
          const hotnessB = (aiScoreB * 0.5) + (likesB * 15) + (commentsB * 25);
          return hotnessB - hotnessA; 
        });
      }
      setPublicSessions(sessions.slice(0, 16));
    } catch (err) { 
      console.error(err);
    } finally { 
      setLoading(false); 
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputTopic.trim()) { setTopic(inputTopic.trim()); navigate('recording'); }
  };

  const handleWatchVideo = (id: string) => {
    setWatchSessionId(id);
    navigate('watch');
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center shadow-[0_0_15px_rgba(20,184,166,0.2)]">
            <Brain className="w-5 h-5 md:w-6 md:h-6 text-teal-400" />
          </div>
          <span className="font-bold text-lg md:text-xl tracking-wide text-white">{language === 'zh' ? '山河大学' : 'Shanhe Uni'}</span>
        </div>
        <div className="flex items-center gap-3 md:gap-4">
          
          {/* 🚨 新增：带红点机制的消息中心入口铃铛 */}
          <button 
            onClick={() => navigate('notifications')} // 稍后我们要建立的通知中心页面
            className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-full transition-all"
            title={language === 'zh' ? '消息通知' : 'Notifications'}
          >
            <Bell className="w-5 h-5 md:w-6 md:h-6" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse border-2 border-gray-900"></span>
            )}
          </button>

          <button onClick={(e) => { e.preventDefault(); navigate('dashboard'); }} className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-teal-500/50 text-gray-300 hover:text-white text-sm font-semibold px-3 py-2 md:px-5 md:py-2.5 rounded-full transition-all duration-200">
            <User className="w-4 h-4 md:w-5 md:h-5" /><span className="hidden sm:inline">{language === 'zh' ? '个人主页' : 'Dashboard'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto pb-10">
        <div className="max-w-4xl mx-auto px-4 md:px-6 pt-12 md:pt-20 pb-10 md:pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs md:text-sm font-medium mb-6 md:mb-8"><span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>Feynman Technique + AI Tutor</div>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-4 md:mb-6 tracking-tight leading-tight">用教的方式 <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500">学透一切</span></h1>
          <p className="text-base md:text-xl text-gray-400 mb-8 md:mb-12 max-w-2xl mx-auto leading-relaxed px-4">开启摄像头，向极其严苛的 AI 导师讲解你刚学到的知识。录制完成后，一键发布至公共知识库。</p>

          <form onSubmit={handleStart} className="max-w-xl mx-auto relative group px-2">
            <div className="absolute -inset-1 bg-gradient-to-r from-teal-500 to-blue-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <div className="relative flex flex-col sm:flex-row items-center gap-2 sm:gap-0 bg-gray-900 border border-gray-700 rounded-2xl p-2 shadow-2xl">
              <input type="text" value={inputTopic} onChange={(e) => setInputTopic(e.target.value)} placeholder="今天你想给 AI 讲点什么？" className="flex-1 w-full bg-transparent border-none text-white px-4 py-3 focus:outline-none focus:ring-0 placeholder-gray-500 text-sm md:text-base" required />
              <button type="submit" className="w-full sm:w-auto bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2 active:scale-95 whitespace-nowrap"><Mic className="w-4 h-4" /> 开始录制</button>
            </div>
          </form>

          <div className="mt-6 md:mt-8 flex flex-wrap justify-center gap-2 md:gap-3 px-4">
            {recommendedTopics.map((topic) => (
              <button key={topic} onClick={() => setInputTopic(topic)} className="bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs md:text-sm px-3 md:px-4 py-1.5 md:py-2 rounded-full transition-colors border border-gray-700 hover:border-teal-500/50 whitespace-nowrap">{topic}</button>
            ))}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12 border-t border-gray-800/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 md:mb-8 gap-4">
            <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2"><Globe className="w-5 h-5 md:w-6 md:h-6 text-blue-400" /> 山河大厅：综合精选生态</h2>
            <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 p-1 rounded-lg">
              <button onClick={() => setFilter('top')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'top' ? 'bg-gray-800 text-amber-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}><Flame className="w-3.5 h-3.5" /> 大厅热门</button>
              <button onClick={() => setFilter('latest')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'latest' ? 'bg-gray-800 text-teal-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}><Compass className="w-3.5 h-3.5" /> 最新发布</button>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 text-teal-500"><Loader2 className="w-8 h-8 animate-spin mb-4" /><p>正在进行热度推荐运算...</p></div>
          ) : publicSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 bg-gray-900/30 rounded-2xl border border-gray-800 border-dashed"><Video className="w-10 h-10 text-gray-600 mb-4" /><p className="text-gray-400 text-sm md:text-base">目前该分类下没有视频</p></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
              {publicSessions.map((session) => {
                let qCount = 0; try { if (session.ai_questions && session.ai_questions !== '[]' && !session.ai_questions.includes('完美')) qCount = JSON.parse(session.ai_questions).length; } catch (e) {}
                const displayScore = session.score || calculateScore(session.transcript || '', 0, qCount, 0).score;

                return (
                  <div key={session.id} onClick={() => handleWatchVideo(session.id)} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-teal-500/50 transition-all group cursor-pointer shadow-lg flex flex-col relative">
                    <div className="aspect-video bg-gray-950 relative flex items-center justify-center border-b border-gray-800">
                      {session.media_url ? <video src={session.media_url} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" /> : <Video className="w-10 h-10 text-gray-700" />}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40"><PlayCircle className="w-12 h-12 md:w-14 md:h-14 text-teal-400 drop-shadow-lg" /></div>
                      {displayScore > 0 && (
                        <div className="absolute top-2 left-2 md:top-3 md:left-3 z-10">
                          <span className={`flex items-center gap-1 text-[10px] md:text-xs px-2.5 py-1 rounded-full font-bold shadow-lg backdrop-blur-md ${displayScore >= 85 ? 'bg-amber-500/90 text-black border border-amber-400' : 'bg-gray-800/90 text-gray-200 border border-gray-600'}`}>
                            <Star className="w-3 h-3 fill-current" /> {displayScore >= 85 ? `AI 极佳 ${displayScore}分` : `AI ${displayScore}分`}
                          </span>
                        </div>
                      )}
                      <div className="absolute top-2 right-2 md:top-3 md:right-3 z-10">
                        {session.is_paid ? <span className="bg-purple-500/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-lg backdrop-blur-sm">Pro 付费</span> : <span className="bg-teal-500/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-lg backdrop-blur-sm">免费</span>}
                      </div>
                    </div>
                    <div className="p-4 md:p-5 flex-1 flex flex-col">
                      <h3 className="text-base md:text-lg font-bold text-white mb-3 line-clamp-2 flex-1 group-hover:text-teal-400 transition-colors" title={session.topic}>{session.topic}</h3>
                      <div className="flex items-center justify-between text-[10px] md:text-xs text-gray-400 font-medium mt-auto pt-3 border-t border-gray-800">
                        <div className="flex items-center gap-2 md:gap-4">
                          <div className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-blue-400" /><span className="truncate max-w-[60px]">{session.author_name || '匿名'}</span></div>
                          <div className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5 text-amber-500" />{qCount + (session.comments ? session.comments.length : 0)} 互动</div>
                        </div>
                        <div className="flex items-center gap-1 text-red-400 font-bold bg-red-500/10 px-2 py-0.5 rounded-full"><Heart className="w-3.5 h-3.5 fill-current" /> {session.likes || 0}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}