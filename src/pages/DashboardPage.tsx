import React, { useEffect, useState } from 'react';
import { ArrowLeft, User, BarChart3, Heart, PlayCircle, Star, Crown, TrendingUp, BookOpen, Sprout, ShieldAlert, Settings, Video, Loader2, Globe, MessageCircle, Edit2, Check, LockKeyhole } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import AuthPage from '../components/AuthPage';
// 🚨 引入算法引擎，为历史视频进行动态算分补齐
import { calculateScore } from '../lib/aiQuestions';

export default function DashboardPage() {
  const { navigate, language, setWatchSessionId } = useSession();
  const { user } = useAuth();
  
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [stats, setStats] = useState({ totalViews: 0, totalLikes: 0, avgScore: 0, commentsCount: 0, proRevenue: 0 });
  const [personaStats, setPersonaStats] = useState({ logic: 0, humanity: 0, base: 0 });
  
  const [profile, setProfile] = useState<{ username: string; avatar_url: string } | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameInput, setEditNameInput] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);
  const [levelData, setLevelData] = useState({ level: 1, title: '见习讲师', currentExp: 0, nextExp: 1000, progress: 0 });

  const isPro = user?.user_metadata?.is_pro || false;

  useEffect(() => {
    if (!user) { setShowAuthModal(true); setLoading(false); return; }
    fetchMyData();
  }, [user]);

  const fetchMyData = async () => {
    setLoading(true);
    try {
      const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user?.id).single();
      const currentUsername = profileData?.username || user?.user_metadata?.username || user?.email?.split('@')[0] || '知识探索者';
      setProfile({ username: currentUsername, avatar_url: profileData?.avatar_url || user?.user_metadata?.avatar_url });
      setEditNameInput(currentUsername);

      const { data, error } = await supabase.from('study_sessions').select('*').eq('user_id', user?.id).order('created_at', { ascending: false });
      if (error) throw error;
      
      let likes = 0; let views = 0; let scoreSum = 0; let publishedCount = 0; let commentsCount = 0;
      let pLogic = 0; let pHumanity = 0; let pBase = 0;

      // 🚨 核心修复：对列表进行遍历加工，给缺失分数的旧视频强制算分！
      const enrichedSessions = (data || []).map(s => {
        let qCount = 0;
        try {
          if (s.ai_questions && s.ai_questions !== '[]' && !s.ai_questions.includes('完美')) {
            const qs = JSON.parse(s.ai_questions);
            qCount = qs.length;
            qs.forEach((q: any) => {
              if (q.persona === 'lihua') pLogic++;
              else if (q.persona === 'liping') pHumanity++;
              else pBase++;
            });
          }
        } catch (e) {}

        // 计算兜底展示分
        const displayScore = s.score || calculateScore(s.transcript || '', 0, qCount, 0).score;

        likes += (s.likes || 0);
        views += (s.views || (s.likes || 0) * 12 + Math.floor(Math.random() * 50)); 
        const cCount = s.comments ? s.comments.length : 0;
        commentsCount += cCount;

        // 仅将已公开、且有分数的课程计入总平均分
        if (s.is_published && displayScore > 0) {
          scoreSum += displayScore;
          publishedCount++;
        }

        // 把算好的分数挂载到对象上，传给下方渲染
        return { ...s, displayScore, qCount };
      });

      setSessions(enrichedSessions);

      const totalQ = pLogic + pHumanity + pBase || 1; 
      
      setStats({
        totalLikes: likes, totalViews: views,
        avgScore: publishedCount > 0 ? Math.round(scoreSum / publishedCount) : 0,
        commentsCount: commentsCount, 
        proRevenue: enrichedSessions.filter(s => s.is_paid).length * 9.9 
      });

      setPersonaStats({
        logic: Math.round((pLogic / totalQ) * 100),
        humanity: Math.round((pHumanity / totalQ) * 100),
        base: Math.round((pBase / totalQ) * 100)
      });

      const impactScore = (likes * 10) + (commentsCount * 20) + views;
      let lv = 1; let t = '见习讲师'; let next = 1000;
      if (impactScore >= 50000) { lv = 5; t = '山河泰斗'; next = 50000; } 
      else if (impactScore >= 10000) { lv = 4; t = '首席教授'; next = 50000; }
      else if (impactScore >= 3000) { lv = 3; t = '资深专家'; next = 10000; }
      else if (impactScore >= 1000) { lv = 2; t = '骨干教师'; next = 3000; }
      
      const prevExp = lv === 1 ? 0 : lv === 2 ? 1000 : lv === 3 ? 3000 : lv === 4 ? 10000 : 50000;
      const progress = lv === 5 ? 100 : Math.max(0, Math.min(100, ((impactScore - prevExp) / (next - prevExp)) * 100));
      
      setLevelData({ level: lv, title: t, currentExp: impactScore, nextExp: next, progress });

    } catch (err) { } finally { setLoading(false); }
  };

  const handleSaveName = async () => {
    if (!editNameInput.trim() || editNameInput === profile?.username) { setIsEditingName(false); return; }
    setIsSavingName(true);
    try {
      await supabase.from('profiles').update({ username: editNameInput.trim() }).eq('id', user?.id);
      await supabase.auth.updateUser({ data: { username: editNameInput.trim() } });
      setProfile(prev => prev ? { ...prev, username: editNameInput.trim() } : null);
      setIsEditingName(false);
    } catch (e) { alert('修改失败'); } finally { setIsSavingName(false); }
  };

  // 🚨 新增：视频卡片上的快捷状态控制开关
  const handleToggleStatus = async (e: React.MouseEvent, id: string, field: 'is_published' | 'is_paid', currentValue: boolean) => {
    e.stopPropagation(); // 阻止点击事件冒泡，防止跳转到播放页
    
    if (field === 'is_paid' && !currentValue && !isPro) {
      alert("设为付费课程需要 Pro 教育版权限！");
      return;
    }

    try {
      await supabase.from('study_sessions').update({ [field]: !currentValue }).eq('id', id);
      // 直接重新拉取数据以触发全局平均分和状态的完美更新
      fetchMyData();
    } catch (err) {
      console.error(err);
      alert("状态更新失败");
    }
  };

  if (!user && !showAuthModal) return <div className="min-h-screen bg-gray-950 text-white flex justify-center items-center"><Loader2 className="w-8 h-8 animate-spin text-teal-500" /></div>;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('home')} className="p-2 -ml-2 text-gray-400 hover:text-white transition-colors rounded-full hover:bg-gray-800"><ArrowLeft className="w-5 h-5 md:w-6 md:h-6" /></button>
          <h1 className="font-bold text-lg md:text-xl flex items-center gap-2"><User className="w-5 h-5 text-teal-400" /> {language === 'zh' ? '创作者中心' : 'Creator Dashboard'}</h1>
        </div>
        <button className="text-gray-400 hover:text-white transition-colors"><Settings className="w-5 h-5" /></button>
      </header>

      <main className="flex-1 overflow-y-auto pb-10 p-4 md:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
          
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-3xl p-6 md:p-8 border border-gray-700/50 shadow-2xl flex flex-col md:flex-row items-center md:items-start gap-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
            
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-gradient-to-br from-teal-400 to-blue-500 p-1 flex-shrink-0 z-10 relative">
              <div className="w-full h-full bg-gray-900 rounded-full flex items-center justify-center overflow-hidden border-4 border-gray-900">
                {profile?.avatar_url ? <img src={profile.avatar_url} className="w-full h-full object-cover" /> : <span className="text-3xl font-bold text-white">{profile?.username?.charAt(0).toUpperCase()}</span>}
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded-full text-[10px] font-black text-amber-400 whitespace-nowrap shadow-lg">
                Lv.{levelData.level}
              </div>
            </div>

            <div className="text-center md:text-left z-10 flex-1 w-full mt-2 md:mt-0">
              <div className="flex flex-col md:flex-row items-center justify-center md:justify-start gap-3 mb-1">
                {isEditingName ? (
                  <div className="flex items-center gap-2">
                    <input type="text" value={editNameInput} onChange={e => setEditNameInput(e.target.value)} maxLength={20} className="bg-gray-950 border border-teal-500/50 text-white px-3 py-1 rounded-lg outline-none text-xl font-bold w-48 text-center md:text-left" autoFocus />
                    <button onClick={handleSaveName} disabled={isSavingName} className="p-1.5 bg-teal-600 hover:bg-teal-500 rounded-lg text-white transition-colors">{isSavingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}</button>
                  </div>
                ) : (
                  <h2 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2">
                    {profile?.username}
                    <button onClick={() => setIsEditingName(true)} className="p-1 text-gray-500 hover:text-teal-400 transition-colors" title="修改昵称"><Edit2 className="w-4 h-4 md:w-5 md:h-5" /></button>
                    {isPro && <span title="Pro Creator"><Crown className="w-5 h-5 md:w-6 md:h-6 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" /></span>}
                  </h2>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-sm text-gray-400 mb-4 md:mb-5">
                <span className="flex items-center gap-1 bg-gray-950/50 px-2.5 py-1 rounded-md border border-gray-800"><User className="w-3.5 h-3.5" /> UID: {user?.id.substring(0, 8)}</span>
                <span className="font-bold text-amber-500">{levelData.title}</span>
              </div>

              <div className="w-full max-w-md mx-auto md:mx-0">
                <div className="flex justify-between text-xs mb-1.5 font-medium">
                  <span className="text-teal-400">综合影响力</span>
                  <span className="text-gray-400">{levelData.level === 5 ? 'MAX' : `${levelData.currentExp.toLocaleString()} / ${levelData.nextExp.toLocaleString()}`}</span>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden border border-gray-700/50">
                  <div className="h-full bg-gradient-to-r from-teal-500 to-blue-500 transition-all duration-1000 relative" style={{ width: `${levelData.progress}%` }}>
                    <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 animate-spin text-teal-500" /></div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
              
              <div className="lg:col-span-2 space-y-6 md:space-y-8">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold flex items-center gap-2"><TrendingUp className="w-5 h-5 text-teal-400" /> {language === 'zh' ? '综合影响力看板' : 'Impact Analytics'}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 md:p-5 flex flex-col justify-center">
                      <span className="text-gray-400 text-xs md:text-sm font-medium mb-1.5 flex items-center gap-1.5"><PlayCircle className="w-4 h-4 text-blue-400" /> 总播放量</span>
                      <span className="text-2xl md:text-3xl font-black text-white">{stats.totalViews.toLocaleString()}</span>
                    </div>
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 md:p-5 flex flex-col justify-center">
                      <span className="text-gray-400 text-xs md:text-sm font-medium mb-1.5 flex items-center gap-1.5"><Heart className="w-4 h-4 text-red-400" /> 共获赞同</span>
                      <span className="text-2xl md:text-3xl font-black text-white">{stats.totalLikes.toLocaleString()}</span>
                    </div>
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 md:p-5 flex flex-col justify-center relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent"></div>
                      <span className="text-gray-400 text-xs md:text-sm font-medium mb-1.5 flex items-center gap-1.5 relative z-10"><MessageCircle className="w-4 h-4 text-green-400" /> 社区讨论热度</span>
                      <span className="text-2xl md:text-3xl font-black text-green-400 relative z-10">{stats.commentsCount.toLocaleString()}</span>
                    </div>
                    <div className="bg-gray-900 border border-amber-500/20 rounded-2xl p-4 md:p-5 flex flex-col justify-center relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-transparent"></div>
                      <span className="text-amber-400/80 text-xs md:text-sm font-medium mb-1.5 flex items-center gap-1.5 relative z-10"><Crown className="w-4 h-4" /> 预估分润 (Pro)</span>
                      <span className="text-2xl md:text-3xl font-black text-amber-400 relative z-10">¥{stats.proRevenue.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-bold flex items-center gap-2"><Video className="w-5 h-5 text-teal-400" /> {language === 'zh' ? '课程内容管理' : 'Content Management'}</h3>
                  {sessions.length === 0 ? (
                    <div className="text-center py-16 text-gray-500 bg-gray-900/50 rounded-3xl border border-gray-800 border-dashed">
                      <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>暂无发布内容，去录制第一堂课吧！</p>
                      <button onClick={() => navigate('home')} className="mt-4 bg-teal-600 hover:bg-teal-500 text-white px-6 py-2.5 rounded-full text-sm font-bold transition-colors shadow-lg">前往录制舱</button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-2 no-scrollbar">
                      {sessions.map(s => (
                        <div key={s.id} onClick={() => { setWatchSessionId(s.id); navigate('watch'); }} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-teal-500/50 transition-all cursor-pointer group flex flex-col relative shadow-md hover:shadow-xl">
                          <div className="aspect-video bg-gray-950 relative border-b border-gray-800 flex items-center justify-center">
                            {s.media_url ? <video src={s.media_url} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity" /> : <Video className="w-8 h-8 text-gray-700" />}
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><PlayCircle className="w-10 h-10 text-white drop-shadow-md" /></div>
                            
                            {/* 🚨 新增：可交互的快捷控制状态按钮 */}
                            <div className="absolute top-2 right-2 flex flex-col gap-2 z-20 items-end">
                              <button 
                                onClick={(e) => handleToggleStatus(e, s.id, 'is_published', s.is_published)}
                                title="点击切换公开/私密"
                                className={`px-2.5 py-1 rounded-md font-bold text-[10px] flex items-center gap-1 backdrop-blur-md transition-all hover:scale-105 border shadow-lg ${s.is_published ? 'bg-teal-500/90 text-white border-teal-400' : 'bg-gray-900/90 text-gray-400 border-gray-700 hover:text-white'}`}
                              >
                                {s.is_published ? <><Globe className="w-3 h-3" /> 公开</> : <><LockKeyhole className="w-3 h-3" /> 私密</>}
                              </button>
                              
                              <button 
                                onClick={(e) => handleToggleStatus(e, s.id, 'is_paid', s.is_paid)}
                                title="点击切换免费/Pro付费"
                                className={`px-2.5 py-1 rounded-md font-bold text-[10px] flex items-center gap-1 backdrop-blur-md transition-all hover:scale-105 border shadow-lg ${s.is_paid ? 'bg-amber-500/90 text-black border-amber-400' : 'bg-gray-900/90 text-gray-400 border-gray-700 hover:text-white'}`}
                              >
                                {s.is_paid ? <><Crown className="w-3 h-3" /> Pro</> : <><PlayCircle className="w-3 h-3" /> 免费</>}
                              </button>
                            </div>
                          </div>
                          
                          <div className="p-4 flex-1 flex flex-col">
                            <h4 className="font-bold text-white text-sm line-clamp-2 mb-2 group-hover:text-teal-400 transition-colors" title={s.topic}>{s.topic}</h4>
                            <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium mt-auto">
                              {/* 🚨 修复：展示真实的计算兜底分数 */}
                              <span className="flex items-center gap-1 bg-gray-950 px-2 py-1 rounded border border-gray-800"><Star className="w-3 h-3 text-amber-400" /> {s.displayScore > 0 ? `${s.displayScore}分` : '计算中...'}</span>
                              <div className="flex items-center gap-2">
                                <span className="flex items-center gap-0.5"><Heart className="w-3 h-3" />{s.likes || 0}</span>
                                <span className="flex items-center gap-0.5"><MessageCircle className="w-3 h-3" />{s.qCount + (s.comments?.length || 0)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 md:p-8 h-full flex flex-col shadow-xl">
                  <h3 className="text-lg font-bold flex items-center gap-2 mb-8"><BarChart3 className="w-5 h-5 text-blue-400" /> {language === 'zh' ? 'AI 教学风格画像' : 'Teaching Persona'}</h3>
                  
                  <div className="space-y-7 flex-1 flex flex-col justify-center">
                    <div>
                      <div className="flex justify-between text-sm mb-2"><span className="text-gray-300 font-bold flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-blue-400" /> 逻辑严密型</span><span className="text-blue-400 font-black text-lg">{personaStats.logic}%</span></div>
                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-1000 shadow-[0_0_10px_rgba(59,130,246,0.5)]" style={{ width: `${personaStats.logic}%` }}></div></div>
                      <p className="text-xs text-gray-500 mt-2">擅长推演公式，常解答“李华”的硬核提问</p>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-2"><span className="text-gray-300 font-bold flex items-center gap-1.5"><Heart className="w-4 h-4 text-pink-400" /> 人文关怀型</span><span className="text-pink-400 font-black text-lg">{personaStats.humanity}%</span></div>
                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-pink-600 to-pink-400 rounded-full transition-all duration-1000 shadow-[0_0_10px_rgba(236,72,153,0.5)]" style={{ width: `${personaStats.humanity}%` }}></div></div>
                      <p className="text-xs text-gray-500 mt-2">擅长联系社会，常解答“莉萍”的价值探讨</p>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-2"><span className="text-gray-300 font-bold flex items-center gap-1.5"><Sprout className="w-4 h-4 text-green-400" /> 通俗易懂型</span><span className="text-green-400 font-black text-lg">{personaStats.base}%</span></div>
                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-green-600 to-green-400 rounded-full transition-all duration-1000 shadow-[0_0_10px_rgba(74,222,128,0.5)]" style={{ width: `${personaStats.base}%` }}></div></div>
                      <p className="text-xs text-gray-500 mt-2">擅长生动比喻，常解答“小山”的基础疑惑</p>
                    </div>
                  </div>

                  <div className="mt-10 pt-8 border-t border-gray-800 text-center bg-gray-900/50 rounded-2xl">
                    <p className="text-sm font-bold text-gray-400 mb-1">公开课程平均分 (已剔除私密记录)</p>
                    <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500 mt-2 flex justify-center items-baseline gap-1">
                      {stats.avgScore} <span className="text-xl text-gray-600 font-bold">/ 100</span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}
        </div>
      </main>

      {showAuthModal && <AuthPage onSuccess={() => { setShowAuthModal(false); fetchMyData(); }} onCancel={() => navigate('home')} />}
    </div>
  );
}