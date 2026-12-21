import React, { useEffect, useState } from 'react';
import { BookOpen, Mic, PlayCircle, Video, MessageCircle, Clock, Loader2, Globe, User, Star, Heart, Flame, Compass, Bell, Tag, LayoutGrid, Search, GraduationCap, Sparkles, ChevronRight, Brain, Trophy, Target, Zap, X, AlertCircle, Fish } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';
import { calculateScore } from '../lib/aiQuestions';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['全部', '理工', '人文', '社科', '编程', '职场', '生活'];
const COLLEGES = [
  { id: 'G', name: '外语与国际视野学院', description: '培养具有国际视野和跨文化沟通能力的全球化人才' },
  { id: 'L', name: '领导力与公共表达学院', description: '培养具有社会责任感和领导才能的青年领袖' },
  { id: 'C', name: '批判思维与创新实践学院', description: '培养具有创新思维和跨界整合能力的创意人才' },
  { id: 'R', name: '红色传承与公共服务学院', description: '培养具有家国情怀和历史使命感的时代新人' },
];

export default function HomePage() {
  const { navigate, setTopic, setWatchSessionId, language } = useSession();
  const { user } = useAuth(); 
  const [inputTopic, setInputTopic] = useState('');
  const [publicSessions, setPublicSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'top' | 'latest'>('top');
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCollegeModal, setShowCollegeModal] = useState(false);
  const [selectedCollege, setSelectedCollege] = useState<typeof COLLEGES[0] | null>(null);

  useEffect(() => { fetchUnreadMessages(); }, [user]);
  
  useEffect(() => { 
    const debounceTimer = setTimeout(() => {
      fetchPublicSessions();
    }, 500);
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
    <div className="min-h-screen bg-bgLight text-textDark flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-borderSoft flex items-center justify-between bg-white/80 backdrop-blur-md flex-shrink-0 z-20 shadow-sm">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-accent" />
          </div>
          <span className="font-bold text-xl tracking-wide text-textDark">山河大学</span>
        </div>
        <div className="flex items-center gap-3 md:gap-4">
          <button
            onClick={() => navigate('butler')}
            className="flex items-center gap-2 bg-deepBlue hover:bg-accent text-white px-3 md:px-4 py-2 rounded-full transition-all text-sm font-bold shadow-soft"
            title="大肥鱼 AI 学习第二大脑"
          >
            <Fish className="w-4 h-4 md:w-5 md:h-5" />
            <span className="hidden sm:inline">大肥鱼</span>
          </button>
          <button onClick={() => navigate('notifications')} className="relative p-2 text-textLight hover:text-accent hover:bg-lightPink rounded-full transition-all">
            <Bell className="w-5 h-5 md:w-6 md:h-6" />
            {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-softOrange rounded-full animate-pulse border-2 border-white"></span>}
          </button>
          <button
            onClick={() => navigate('daily')}
            className="flex items-center gap-2 text-textLight hover:text-accent hover:bg-lightPink px-3 py-2 rounded-full transition-all text-sm font-semibold"
            title="管理员日报"
          >
            <Sparkles className="w-5 h-5 md:w-6 md:h-6" />
            <span className="hidden md:inline">日报</span>
          </button>
          <button onClick={(e) => { e.preventDefault(); navigate('dashboard'); }} className="flex items-center gap-2 bg-accent hover:bg-accent/90 text-white text-sm font-semibold px-4 py-2 rounded-full transition-all duration-200 shadow-soft hover:shadow-card">
            <User className="w-4 h-4" />
            <span className="hidden sm:inline">个人主页</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        <aside className="hidden md:flex flex-col w-56 lg:w-64 border-r border-borderSoft bg-white/50 py-6 px-4 overflow-y-auto">
          <div className="flex items-center gap-2 text-textLight font-bold mb-4 px-2"><LayoutGrid className="w-5 h-5" /> 知识树分类</div>
          <nav className="flex flex-col gap-1 mb-6">
            {CATEGORIES.map(cat => (
              <button 
                key={cat} 
                onClick={() => setActiveCategory(cat)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-left ${activeCategory === cat ? 'bg-accent/10 text-accent' : 'text-textLight hover:bg-lightPink hover:text-textDark'}`}
              >
                {cat === '全部' ? <Globe className="w-4 h-4" /> : <Tag className="w-4 h-4" />} {cat}
              </button>
            ))}
          </nav>
          
          <div className="border-t border-borderSoft pt-4">
            <div className="flex items-center gap-2 text-textLight font-bold mb-4 px-2"><GraduationCap className="w-5 h-5" /> 学院分类</div>
            <nav className="flex flex-col gap-2">
              {COLLEGES.map((college, index) => (
                <button
                  key={college.id}
                  onClick={() => {
                    setSelectedCollege(college);
                    setShowCollegeModal(true);
                  }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-left text-textLight hover:bg-accent/10 hover:text-accent border border-borderSoft hover:border-accent/30"
                >
                  <span className="w-6 h-6 rounded-full bg-accent/10 flex items-center justify-center text-xs font-bold text-accent">{index + 1}</span>
                  <span className="truncate">{college.name}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto pb-10">
          <div className="max-w-4xl mx-auto px-4 md:px-6 pt-12 pb-8 text-center border-b border-borderSoft bg-gradient-to-b from-lightPink/30 to-bgLight">
            <div className="inline-flex items-center gap-2 bg-accent/10 text-accent px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              用教的方式，遇见更好的自己
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-textDark mb-6 tracking-tight leading-tight">
              分享知识，<span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-softOrange">点亮智慧</span>
            </h1>
            <p className="text-textLight text-lg mb-8 max-w-xl mx-auto">
              在这里，每一次分享都是一次成长的旅程。用讲解的方式梳理知识，让学习成为一件温暖而有意义的事。
            </p>
            <form onSubmit={handleStart} className="max-w-xl mx-auto relative group px-2">
              <div className="absolute -inset-1 bg-gradient-to-r from-softPink to-accent/30 rounded-2xl blur opacity-30 group-hover:opacity-50 transition duration-500"></div>
              <div className="relative flex flex-col sm:flex-row items-center gap-2 sm:gap-0 bg-white border border-borderSoft rounded-2xl p-2 shadow-soft">
                <input 
                  type="text" 
                  value={inputTopic} 
                  onChange={(e) => setInputTopic(e.target.value)} 
                  placeholder="今天你想分享什么知识？" 
                  className="flex-1 w-full bg-transparent border-none text-textDark px-4 py-3 focus:outline-none text-sm md:text-base" 
                  required 
                />
                <button type="submit" className="w-full sm:w-auto bg-accent hover:bg-accent/90 text-white px-6 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 shadow-soft hover:shadow-card hover:-translate-y-0.5">
                  <Mic className="w-4 h-4" /> 开始分享
                </button>
              </div>
            </form>
          </div>

          <div className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-4 border-b border-borderSoft bg-white/80">
            {CATEGORIES.map(cat => (
              <button 
                key={cat} 
                onClick={() => setActiveCategory(cat)} 
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold border transition-all ${activeCategory === cat ? 'bg-accent/10 text-accent border-accent/30' : 'bg-white text-textLight border-borderSoft'}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="md:hidden px-4 py-4">
            <div className="flex items-center gap-2 mb-3">
              <GraduationCap className="w-5 h-5 text-accent" />
              <span className="font-bold text-textDark">学院分类</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {COLLEGES.map((college, index) => (
                <button
                  key={college.id}
                  onClick={() => {
                    setSelectedCollege(college);
                    setShowCollegeModal(true);
                  }}
                  className="px-3 py-2.5 rounded-xl font-medium text-sm text-left text-textLight bg-white border border-borderSoft hover:border-accent/30 hover:text-accent transition-all"
                >
                  <span className="w-5 h-5 rounded-full bg-accent/10 flex items-center justify-center text-xs font-bold text-accent inline-block mr-2">{index + 1}</span>
                  {college.name.split('与')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 md:px-6 py-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              <div
                onClick={() => navigate('assessment')}
                className="bg-gradient-to-r from-accent/10 to-softBlue/50 rounded-2xl p-6 border border-accent/20 hover:border-accent/40 transition-all duration-300 cursor-pointer group hover:shadow-card"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-accent/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Brain className="w-7 h-7 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-textDark group-hover:text-accent transition-colors">个性化培养方案</h3>
                    <p className="text-textLight text-sm">完成思维评测，获取专属选课建议</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-textLight ml-auto group-hover:text-accent group-hover:translate-x-1 transition-all" />
                </div>
              </div>

              <div
                onClick={() => navigate('bid')}
                className="bg-gradient-to-r from-softOrange/10 to-warmYellow/50 rounded-2xl p-6 border border-softOrange/20 hover:border-softOrange/40 transition-all duration-300 cursor-pointer group hover:shadow-card"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-softOrange/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Trophy className="w-7 h-7 text-softOrange" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-textDark group-hover:text-softOrange transition-colors">课程竞标</h3>
                    <p className="text-textLight text-sm">参与课程竞标，赢取创作绩效</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-textLight ml-auto group-hover:text-softOrange group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
              <h2 className="text-xl md:text-2xl font-bold text-textDark flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-accent" /> 
                {activeCategory === '全部' ? '知识共享空间' : `${activeCategory}类 - 学习宝库`}
              </h2>
              
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-textLight" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索课程名称..."
                    className="w-full bg-white border border-borderSoft text-textDark pl-10 pr-4 py-2 rounded-full text-sm focus:outline-none focus:border-accent/50 focus:ring-2 focus:ring-accent/20 transition-all"
                  />
                </div>

                <div className="flex items-center gap-2 bg-white border border-borderSoft p-1 rounded-lg w-full sm:w-auto justify-center">
                  <button onClick={() => setFilter('top')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'top' ? 'bg-accent/10 text-accent shadow-sm' : 'text-textLight hover:text-textDark'}`}><Flame className="w-3.5 h-3.5" /> 热门</button>
                  <button onClick={() => setFilter('latest')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all ${filter === 'latest' ? 'bg-accent/10 text-accent shadow-sm' : 'text-textLight hover:text-textDark'}`}><Compass className="w-3.5 h-3.5" /> 最新</button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-accent"><Loader2 className="w-8 h-8 animate-spin mb-4" /><p>探索知识宝库中...</p></div>
            ) : publicSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white/50 rounded-2xl border border-borderSoft border-dashed">
                <BookOpen className="w-12 h-12 text-borderSoft mb-4" />
                <p className="text-textLight text-base">
                  {searchQuery ? `没有找到与 "${searchQuery}" 相关的课程` : '该分类下还没有课程，快来分享你的知识吧！'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {publicSessions.map((session, index) => {
                  let qCount = 0; try { if (session.ai_questions && session.ai_questions !== '[]' && !session.ai_questions.includes('完美')) qCount = JSON.parse(session.ai_questions).length; } catch (e) {}
                  const displayScore = session.score || calculateScore(session.transcript || '', 0, qCount, 0).score;

                  return (
                    <div 
                      key={session.id} 
                      onClick={() => handleWatchVideo(session.id)} 
                      className="bg-white rounded-2xl overflow-hidden border border-borderSoft hover:border-accent/30 transition-all duration-300 group cursor-pointer shadow-soft hover:shadow-hover hover:-translate-y-1 flex flex-col"
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <div className="aspect-video bg-gradient-to-br from-lightPink/50 to-warmYellow/50 relative flex items-center justify-center border-b border-borderSoft overflow-hidden">
                        {session.media_url ? (
                          <video src={session.media_url} className="w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity" />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-accent/60">
                            <BookOpen className="w-12 h-12" />
                            <span className="text-sm font-medium">课程封面</span>
                          </div>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                          <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                            <PlayCircle className="w-8 h-8 text-accent ml-0.5" />
                          </div>
                        </div>
                        {displayScore > 0 && (
                          <div className="absolute top-3 left-3 z-10">
                            <span className={`flex items-center gap-1 text-[10px] md:text-xs px-2.5 py-1 rounded-full font-bold shadow-sm backdrop-blur-md ${displayScore >= 85 ? 'bg-softOrange/90 text-white' : 'bg-white/90 text-textDark'}`}>
                              <Star className="w-3 h-3 fill-current" /> {displayScore}分
                            </span>
                          </div>
                        )}
                        <div className="absolute top-3 right-3 z-10">
                          {session.is_paid ? (
                            <span className="bg-accent/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-sm">Pro</span>
                          ) : (
                            <span className="bg-green-500/90 text-white text-[10px] md:text-xs px-2 py-1 rounded font-bold shadow-sm">免费</span>
                          )}
                        </div>
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <h3 className="text-lg font-bold text-textDark mb-2 line-clamp-2 group-hover:text-accent transition-colors">{session.topic}</h3>
                        
                        {session.tags && session.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {session.tags.map((t: string) => (
                              <span key={t} className="text-[10px] bg-lightPink text-accent px-2 py-0.5 rounded-full font-medium">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs text-textLight font-medium mt-auto pt-3 border-t border-borderSoft">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1">
                              <div className="w-5 h-5 rounded-full bg-accent/10 flex items-center justify-center">
                                <User className="w-3 h-3 text-accent" />
                              </div>
                              <span className="truncate max-w-[60px]">{session.author_name || '匿名'}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <MessageCircle className="w-3.5 h-3.5 text-accent" />
                              {qCount + (session.comments?.length || 0)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-softOrange font-bold">
                            <Heart className="w-3.5 h-3.5 fill-current" /> {session.likes || 0}
                          </div>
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

      {showCollegeModal && selectedCollege && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-card relative overflow-hidden">
              <button
                onClick={() => setShowCollegeModal(false)}
                className="absolute top-4 right-4 p-2 text-textLight hover:text-textDark hover:bg-lightPink rounded-full transition-all z-10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="p-8">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                    <GraduationCap className="w-8 h-8 text-accent" />
                  </div>
                  <h3 className="text-xl font-bold text-textDark mb-2">{selectedCollege.name}</h3>
                  <p className="text-textLight text-sm">{selectedCollege.description}</p>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-yellow-800 font-medium mb-1">需要完成思维评测</p>
                      <p className="text-yellow-700 text-sm">
                        要查看该学院的专属课程，需要先登录并完成思维评测，获取您的专属培养方案。
                      </p>
                    </div>
                  </div>
                </div>

                {user ? (
                  <div className="space-y-3">
                    <button
                      onClick={() => {
                        setShowCollegeModal(false);
                        navigate('assessment');
                      }}
                      className="w-full bg-accent hover:bg-deepBlue text-white font-bold py-3 rounded-xl transition-all shadow-soft"
                    >
                      前往思维评测
                    </button>
                    <button
                      onClick={() => setShowCollegeModal(false)}
                      className="w-full border border-borderSoft text-textDark font-medium py-3 rounded-xl hover:bg-lightPink transition-all"
                    >
                      稍后再说
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      onClick={() => {
                        setShowCollegeModal(false);
                        navigate('dashboard');
                      }}
                      className="w-full bg-accent hover:bg-deepBlue text-white font-bold py-3 rounded-xl transition-all shadow-soft"
                    >
                      立即登录
                    </button>
                    <button
                      onClick={() => setShowCollegeModal(false)}
                      className="w-full border border-borderSoft text-textDark font-medium py-3 rounded-xl hover:bg-lightPink transition-all"
                    >
                      稍后再说
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <footer className="bg-textDark text-white py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center">
                  <GraduationCap className="w-6 h-6 text-white" />
                </div>
                <span className="font-bold text-xl">山河大学</span>
              </div>
              <p className="text-gray-400 text-sm">用分享的方式，让知识传递，让智慧传承。每一次讲解，都是一次成长的机会。</p>
            </div>
            <div>
              <h4 className="font-bold mb-4">快速链接</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#" className="hover:text-softPink transition-colors">首页</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">探索课程</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">学习社区</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">关于我们</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">支持</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#" className="hover:text-softPink transition-colors">帮助中心</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">常见问题</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">联系我们</a></li>
                <li><a href="#" className="hover:text-softPink transition-colors">隐私政策</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">订阅更新</h4>
              <p className="text-gray-400 text-sm mb-4">订阅我们的邮件，获取最新课程推荐和学习资讯。</p>
              <div className="flex">
                <input 
                  type="email" 
                  placeholder="输入邮箱地址" 
                  className="flex-1 bg-white/10 border border-white/20 rounded-l-lg px-4 py-2 text-sm focus:outline-none focus:border-accent"
                />
                <button className="bg-accent hover:bg-accent/90 px-4 py-2 rounded-r-lg transition-colors">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 mt-8 pt-8 text-center text-gray-500 text-sm">
            © 2025 山河大学 - 让知识分享更有温度
          </div>
        </div>
      </footer>
    </div>
  );
}
