import React, { useEffect, useState } from 'react';
import { Brain, Mic, PlayCircle, Video, MessageCircle, Clock, Loader2, Globe, User, Star, Heart, Flame, Compass, Bell, Tag, LayoutGrid, Search } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';
import { calculateScore } from '../lib/aiQuestions';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['全部', '理工', '人文', '社科', '编程', '职场', '生活'];

export default function HomePage() {
  const { navigate, setTopic, setWatchSessionId, language } = useSession();
  const { user } = useAuth(); 
  const [inputTopic, setInputTopic] = useState('');
  const [publicSessions, setPublicSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'top' | 'latest'>('top');
  const [unreadCount, setUnreadCount] = useState(0);
  
  const [activeCategory, setActiveCategory] = useState('全部');
  // 🚨 新增：搜索框状态
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => { fetchUnreadMessages(); }, [user]);
  
  // 🚨 将 searchQuery 加入依赖数组，输入即自动搜索
  useEffect(() => { 
    const debounceTimer = setTimeout(() => {
      fetchPublicSessions();
    }, 500); // 500ms 防抖，避免打字时疯狂请求
    return () => clearTimeout(debounceTimer);
  }, [filter, activeCategory, searchQuery]);

  const fetchUnreadMessages = async () => {
    if (!user) return;
    try {
      const { count } = await supabase.from('messages').select('*', { count: 'exact', head: true }).eq('receiver_id', user.id).eq('is_read', false);
      if (count !== null) setUnreadCount(count);
    } catch (e) {}
  };

  const fetchPublicSessions = async () => {
    setLoading(true);
    try {
      let query = supabase.from('study_sessions').select('*')
        .eq('is_published', true)
        .neq('status', 'banned') 
        .order('created_at', { ascending: false })
        .limit(50);
        
      if (activeCategory !== '全部') {
        query = query.contains('tags', [activeCategory]);
      }

      // 🚨 新增：如果有搜索词，则进行模糊搜索
      if (searchQuery.trim()) {
        query = query.ilike('topic', `%${searchQuery.trim()}%`);
      }

      const { data, error } = await query;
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
    } catch (err) {} finally { setLoading(false); }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputTopic.trim()) { setTopic(inputTopic.trim()); navigate('recording'); }
  };

  const handleWatchVideo = (id: string) => {
    setWatchSessionId(id); navigate('watch');
  };

  return (
    <div className="h-screen bg-gray-950 text-white flex flex-col font-sans overflow-hidden">
      <header className="px-4 md:px-8 py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 flex-shrink-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center shadow-[0_0_15px_rgba(20,184,166,0.2)]">
            <Brain className="w-5 h-5 md:w-6 md:h-6 text-teal-400" />
          </div>
          <span className="font-bold text-lg md:text-xl tracking-wide text-white">山河大学</span>
        </div>
        <div className="flex items-center gap-3 md:gap-4">
          <button onClick={() => navigate('notifications')} className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-full transition-all">
            <Bell className="w-5 h-5 md:w-6 md:h-6" />
            {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse border-2 border-gray-900"></span>}
          </button>
          <button onClick={(e) => { e.preventDefault(); navigate('dashboard'); }} className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-teal-500/50 text-gray-300 hover:text-white text-sm font-semibold px-3 py-2 md:px-5 md:py-2.5 rounded-full transition-all duration-200">
            <User className="w-4 h-4 md:w-5 md:h-5" />
            <span className="hidden sm:inline">个人主页</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        <aside className="hidden md:flex flex-col w-56 lg:w-64 border-r border-gray-800/50 bg-gray-900/20 py-6 px-4 overflow-y-auto">
          <div className="flex items-center gap-2 text-gray-400 font-bold mb-4 px-2"><LayoutGrid className="w-5 h-5" /> 知识树分类</div>
          <nav className="flex flex-col gap-1">
            {CATEGORIES.map(cat => (
              <button 
                key={cat} 
                onClick={() => setActiveCategory(cat)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-left ${activeCategory === cat ? 'bg-teal-500/10 text-teal-400' : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'}`}
              >
                {cat === '全部' ? <Globe className="w-4 h-4" /> : <Tag className="w-4 h-4" />} {cat}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex-1 overflow-y-auto pb-10">
          <div className="max-w-4xl mx-auto px-4 md:px-6 pt-10 pb-8 text-center border-b border-gray-800/50">
            <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-6 tracking-tight leading-tight">
              用教的方式 <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500">学透一切</span>
            </h1>
            <form onSubmit={handleStart} className="max-w-xl mx-auto relative group px-2">
              <div className="absolute -inset-1 bg-gradient-to-r from-teal-500 to-blue-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
              <div className="relative flex flex-col sm:flex-row items-center gap-2 sm:gap-0 bg-gray-900 border border-gray-700 rounded-2xl p-2 shadow-2xl">
                <input 
                  type="text" 
                  value={inputTopic} 
                  onChange={(e) => setInputTopic(e.target.value)} 
                  placeholder="今天你想给 AI 讲点什么？" 
                  className="flex-1 w-full bg-transparent border-none text-white px-4 py-3 focus:outline-none text-sm md:text-base" 
                  required 
                />
                <button type="submit" className="w-full sm:w-auto bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 active:scale-95">
                  <Mic className="w-4 h-4" /> 开始录制
                </button>
              </div>
            </form>
          </div>

          <div className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-4 border-b border-gray-800/50 bg-gray-900/30">
            {CATEGORIES.map(cat => (
              <button 
                key={cat} 
                onClick={() => setActiveCategory(cat)} 
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold border transition-all ${activeCategory === cat ? 'bg-teal-500/20 text-teal-400 border-teal-500/40' : 'bg-gray-800 text-gray-400 border-gray-700'}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="max-w-6xl mx-auto px-4 md:px-6 py-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
              <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
                <Globe className="w-6 h-6 text-blue-400" /> 
                {activeCategory === '全部' ? '综合精选生态' : `${activeCategory}类 - 知识库`}
              </h2>
              
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                {/* 🚨 新增：实时搜索框 */}
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索课程名称..."
                    className="w-full bg-gray-900 border border-gray-800 text-white pl-10 pr-4 py-2 rounded-full text-sm focus:outline-none focus:border-teal-500 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 p-1 rounded-lg w-full sm:w-auto justify-center">
                  <button onClick={() => setFilter('top')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'top' ? 'bg-gray-800 text-amber-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}><Flame className="w-3.5 h-3.5" /> 热门</button>
                  <button onClick={() => setFilter('latest')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'latest' ? 'bg-gray-800 text-teal-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}><Compass className="w-3.5 h-3.5" /> 最新</button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-teal-500"><Loader2 className="w-8 h-8 animate-spin mb-4" /><p>检索知识库中...</p></div>
            ) : publicSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 bg-gray-900/30 rounded-2xl border border-gray-800 border-dashed">
                <Video className="w-12 h-12 text-gray-600 mb-4" />
                <p className="text-gray-400 text-base">
                  {searchQuery ? `没有找到与 "${searchQuery}" 相关的课程` : '该分类下还没有课程，抢首发吧！'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {publicSessions.map((session) => {
                  let qCount = 0; try { if (session.ai_questions && session.ai_questions !== '[]' && !session.ai_questions.includes('完美')) qCount = JSON.parse(session.ai_questions).length; } catch (e) {}
                  const displayScore = session.score || calculateScore(session.transcript || '', 0, qCount, 0).score;

                  return (
                    <div key={session.id} onClick={() => handleWatchVideo(session.id)} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-teal-500/50 transition-all group cursor-pointer shadow-lg flex flex-col relative">
                      <div className="aspect-video bg-gray-950 relative flex items-center justify-center border-b border-gray-800">
                        {session.media_url ? <video src={session.media_url} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" /> : <Video className="w-10 h-10 text-gray-700" />}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40"><PlayCircle className="w-14 h-14 text-white drop-shadow-lg" /></div>
                        {displayScore > 0 && <div className="absolute top-3 left-3 z-10"><span className={`flex items-center gap-1 text-[10px] md:text-xs px-2.5 py-1 rounded-full font-bold shadow-lg backdrop-blur-md ${displayScore >= 85 ? 'bg-amber-500/90 text-black border border-amber-400' : 'bg-gray-800/90 text-gray-200 border border-gray-600'}`}><Star className="w-3 h-3 fill-current" /> {displayScore}分</span></div>}
                        <div className="absolute top-3 right-3 z-10">{session.is_paid ? <span className="bg-purple-500/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-lg">Pro</span> : <span className="bg-teal-500/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-lg">免费</span>}</div>
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <h3 className="text-lg font-bold text-white mb-2 line-clamp-2 group-hover:text-teal-400 transition-colors">{session.topic}</h3>
                        
                        {session.tags && session.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {session.tags.map((t: string) => <span key={t} className="text-[10px] bg-gray-800 text-teal-400 px-1.5 py-0.5 rounded font-medium border border-gray-700">#{t}</span>)}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs text-gray-400 font-medium mt-auto pt-3 border-t border-gray-800">
                          <div className="flex items-center gap-3"><div className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-blue-400" /><span className="truncate max-w-[60px]">{session.author_name || '匿名'}</span></div><div className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5 text-amber-500" />{qCount + (session.comments?.length || 0)}</div></div>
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
    </div>
  );
}