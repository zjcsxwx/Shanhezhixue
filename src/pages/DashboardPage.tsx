import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useSession } from '../context/SessionContext';
import { Video, Calendar, Clock, MessageCircle, Brain, PlayCircle, Loader2, Globe, Lock, ArrowLeft, Send, Heart, DollarSign, User, Trash2, LogOut, Edit3, X } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const { navigate, setWatchSessionId, language } = useSession();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setEditUsername(user.user_metadata?.username || user.email?.split('@')[0] || '');
      fetchMySessions();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchMySessions = async () => {
    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async (id: string, isPaid: boolean) => {
    setPublishingId(id);
    try {
      const authorName = user?.user_metadata?.username || user?.email?.split('@')[0] || 'Anonymous';
      const { error } = await supabase
        .from('study_sessions')
        .update({ is_published: true, is_paid: isPaid, author_name: authorName })
        .eq('id', id);

      if (error) throw error;
      setSessions(sessions.map(s => s.id === id ? { ...s, is_published: true, is_paid: isPaid, author_name: authorName } : s));
    } catch (err) {
      alert(language === 'zh' ? '发布失败，请重试' : 'Publish failed, please try again');
    } finally {
      setPublishingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmMsg = language === 'zh' ? '警告：此操作不可逆！确定永久删除该记录吗？' : 'Warning: This cannot be undone! Delete permanently?';
    if (!window.confirm(confirmMsg)) return;
    try {
      const { error } = await supabase.from('study_sessions').delete().eq('id', id);
      if (error) throw error;
      setSessions(sessions.filter(s => s.id !== id));
    } catch (err) {
      alert(language === 'zh' ? '删除失败' : 'Delete failed');
    }
  };

  const handleUpdateProfile = async () => {
    if (!editUsername.trim()) return;
    setUpdatingProfile(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { username: editUsername.trim() } });
      if (error) throw error;
      alert(language === 'zh' ? '昵称修改成功！' : 'Username updated successfully!');
      setShowProfileModal(false);
    } catch (err) {
      alert(language === 'zh' ? '修改失败' : 'Update failed');
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('home');
  };

  const totalDuration = sessions.reduce((acc, curr) => acc + (curr.transcript ? curr.transcript.length / 5 : 0), 0);
  const totalLikes = sessions.reduce((acc, curr) => acc + (curr.likes || 0), 0);
  const totalQuestions = sessions.reduce((acc, curr) => {
    try {
      if (curr.ai_questions && curr.ai_questions !== 'AI认为讲解完美，未提问') {
        return acc + JSON.parse(curr.ai_questions).length;
      }
    } catch (e) {}
    return acc;
  }, 0);

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-950 text-gray-400">
        <Brain className="w-16 h-16 mb-4 text-gray-600" />
        <h2 className="text-xl font-bold text-white mb-2">{language === 'zh' ? '未登录' : 'Not Logged In'}</h2>
        <p className="mb-6">{language === 'zh' ? '请先登录，再查看你的专属创作者中心。' : 'Please log in to view your dashboard.'}</p>
        <button onClick={() => navigate('home')} className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-2 rounded-full font-medium transition-all active:scale-95">
          {language === 'zh' ? '返回大厅' : 'Back Home'}
        </button>
      </div>
    );
  }

  const currentUsername = user?.user_metadata?.username || user?.email?.split('@')[0] || 'User';

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="px-8 py-5 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-10 backdrop-blur-md">
        <button onClick={() => navigate('home')} className="flex items-center gap-2 text-teal-400 hover:text-teal-300 transition-colors font-medium">
          <ArrowLeft className="w-5 h-5" /> {language === 'zh' ? '返回大厅' : 'Back'}
        </button>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2 rounded-full transition-colors"
          >
            <User className="w-4 h-4 text-teal-500" />
            <span className="text-sm font-bold line-clamp-1 max-w-[120px]">{currentUsername}</span>
            <Edit3 className="w-3 h-3 text-gray-400" />
          </button>
          
          <button onClick={handleLogout} className="text-red-400 hover:text-red-300 transition-colors p-2 rounded-full hover:bg-red-500/10" title={language === 'zh' ? '退出登录' : 'Sign Out'}>
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-6 overflow-y-auto pb-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10 mt-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <Video className="w-4 h-4 text-teal-400" />
              <span className="text-gray-400 text-xs">{language === 'zh' ? '累计产出' : 'Total Works'}</span>
            </div>
            <p className="text-2xl font-bold">{sessions.length}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <Heart className="w-4 h-4 text-red-400" />
              <span className="text-gray-400 text-xs">{language === 'zh' ? '获赞总数' : 'Total Likes'}</span>
            </div>
            <p className="text-2xl font-bold">{totalLikes}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <Clock className="w-4 h-4 text-blue-400" />
              <span className="text-gray-400 text-xs">{language === 'zh' ? '讲解时长(分)' : 'Duration (Mins)'}</span>
            </div>
            <p className="text-2xl font-bold">{Math.floor(totalDuration / 60)}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <MessageCircle className="w-4 h-4 text-amber-400" />
              <span className="text-gray-400 text-xs">{language === 'zh' ? '击退 AI 拷问' : 'AI Q&A'}</span>
            </div>
            <p className="text-2xl font-bold">{totalQuestions}</p>
          </div>
        </div>

        <h2 className="text-xl font-bold text-white mb-6 border-b border-gray-800 pb-3">
          {language === 'zh' ? '我的作品管理' : 'My Works Management'}
        </h2>

        {loading ? (
          <div className="flex justify-center py-20 text-teal-500"><Loader2 className="w-10 h-10 animate-spin" /></div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 bg-gray-900/50 rounded-3xl border border-gray-800 border-dashed text-gray-500">
            <Video className="w-12 h-12 mb-4" />
            <p>{language === 'zh' ? '你还没有录制过讲解视频' : 'You haven\'t recorded any sessions yet.'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sessions.map((session) => (
              <div key={session.id} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-teal-500/30 transition-all flex flex-col group relative">
                
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(session.id); }}
                  className="absolute top-3 left-3 z-20 bg-red-600 hover:bg-red-500 text-white p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-lg"
                  title={language === 'zh' ? '永久删除' : 'Delete'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <div 
                  className="aspect-video bg-gray-950 relative flex items-center justify-center cursor-pointer overflow-hidden"
                  onClick={() => { setWatchSessionId(session.id); navigate('watch'); }}
                >
                  {session.media_url ? (
                    <video src={session.media_url} className="w-full h-full object-cover opacity-50 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500" />
                  ) : (
                    <Video className="w-10 h-10 text-gray-700" />
                  )}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                    <PlayCircle className="w-14 h-14 text-teal-400" />
                  </div>
                  <div className="absolute top-3 right-3 flex gap-2">
                    {session.is_published ? (
                      <span className="bg-teal-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-lg">
                        {language === 'zh' ? '公开' : 'Live'} ({session.is_paid ? (language === 'zh' ? '付费' : 'Paid') : (language === 'zh' ? '免费' : 'Free')})
                      </span>
                    ) : (
                      <span className="bg-gray-800 text-gray-400 text-[10px] px-2 py-0.5 rounded-full font-bold shadow-lg border border-gray-700">
                        {language === 'zh' ? '草稿' : 'Draft'}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-lg font-bold text-white mb-2 line-clamp-1">{session.topic}</h3>
                  <div className="flex items-center gap-3 text-xs text-gray-500 mb-4">
                    <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-red-500" /> {session.likes || 0}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-blue-500" /> {new Date(session.created_at).toLocaleDateString()}</span>
                  </div>

                  <div className="mt-auto pt-4 border-t border-gray-800 flex items-center justify-end gap-2">
                    {!session.is_published ? (
                      <>
                        <button onClick={() => handlePublish(session.id, false)} className="text-[10px] bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg transition-colors border border-gray-700">
                          {language === 'zh' ? '免费发布' : 'Publish Free'}
                        </button>
                        <button onClick={() => handlePublish(session.id, true)} className="text-[10px] bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 shadow-lg shadow-amber-500/20">
                          <DollarSign className="w-3 h-3" /> {language === 'zh' ? '付费发布' : 'Publish Paid'}
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-teal-500 font-bold px-3 py-1 bg-teal-500/10 rounded-lg border border-teal-500/20">
                        {language === 'zh' ? '已上线社区' : 'Published to Community'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showProfileModal && (
        <div className="fixed inset-0 bg-gray-950/90 backdrop-blur-md flex items-center justify-center z-[200] p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl w-full max-w-sm shadow-2xl p-8 relative">
            <button onClick={() => setShowProfileModal(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
              <Edit3 className="w-6 h-6 text-teal-400" /> {language === 'zh' ? '修改个人昵称' : 'Update Nickname'}
            </h2>
            <input
              type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)}
              placeholder={language === 'zh' ? "请输入新昵称" : "Enter new nickname"}
              className="w-full bg-gray-950 border border-gray-800 text-white px-5 py-4 rounded-2xl focus:outline-none focus:border-teal-500 mb-6 transition-all"
            />
            <button
              onClick={handleUpdateProfile} disabled={updatingProfile || !editUsername.trim()}
              className="w-full bg-teal-600 hover:bg-teal-500 disabled:bg-gray-800 text-white font-bold py-4 rounded-2xl transition-all shadow-lg active:scale-95"
            >
              {updatingProfile ? <Loader2 className="w-5 h-5 animate-spin" /> : (language === 'zh' ? '保存修改' : 'Save Changes')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}