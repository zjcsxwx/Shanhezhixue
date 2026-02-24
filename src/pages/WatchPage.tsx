import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import AuthPage from '../components/AuthPage';
import { 
  ArrowLeft, 
  Play, 
  MessageCircle, 
  Heart, 
  Loader2, 
  Lock, 
  Unlock, 
  FileText, 
  User, 
  Send, 
  PlayCircle 
} from 'lucide-react';

const getPersonaLabel = (id: string, lang: 'zh' | 'en') => {
  if (!id) return lang === 'zh' ? 'AI 导师' : 'AI Tutor';
  if (id === 'strict') return lang === 'zh' ? '🧐 严苛教授' : '🧐 Strict Prof';
  if (id === 'curious') return lang === 'zh' ? '🥺 好奇小白' : '🥺 Beginner';
  return lang === 'zh' ? '😈 抬杠刺客' : '😈 Challenger';
};

export default function WatchPage() {
  const { watchSessionId, navigate, language } = useSession();
  const { user } = useAuth();
  
  const [videoData, setVideoData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // 交互状态
  const [hasLiked, setHasLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [isLiking, setIsLiking] = useState(false);
  
  // 评论状态
  const [comments, setComments] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);

  // 弹窗与解锁状态
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    if (!watchSessionId) {
      navigate('home');
      return;
    }
    fetchVideoData();
  }, [watchSessionId]);

  const fetchVideoData = async () => {
    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('id', watchSessionId)
        .single();

      if (error) throw error;
      setVideoData(data);
      setLikeCount(data.likes || 0);
      setComments(data.comments || []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async () => {
    if (!user) { 
      setShowAuthModal(true); 
      return; 
    }
    if (hasLiked || isLiking) return;
    
    setIsLiking(true);
    try {
      const newLikes = likeCount + 1;
      const { error } = await supabase
        .from('study_sessions')
        .update({ likes: newLikes })
        .eq('id', watchSessionId);

      if (error) throw error;
      setLikeCount(newLikes);
      setHasLiked(true);
    } catch (err) {
      console.error('Like error:', err);
    } finally {
      setIsLiking(false);
    }
  };

  const handleComment = async () => {
    if (!user) { 
      setShowAuthModal(true); 
      return; 
    }
    if (!commentInput.trim() || isCommenting) return;

    setIsCommenting(true);
    try {
      const commenterName = user.user_metadata?.username || user.email?.split('@')[0] || '匿名用户';
      
      const newComment = { 
        id: Date.now().toString(), 
        user_id: user.id, 
        user_name: commenterName, 
        content: commentInput.trim(), 
        created_at: new Date().toISOString() 
      };

      const updatedComments = [...comments, newComment];

      const { error } = await supabase
        .from('study_sessions')
        .update({ comments: updatedComments })
        .eq('id', watchSessionId);

      if (error) throw error;
      
      setComments(updatedComments);
      setCommentInput('');
    } catch (err) {
      alert(language === 'zh' ? '评论发送失败，请重试' : 'Comment failed, please try again');
    } finally {
      setIsCommenting(false);
    }
  };

  const handleUnlock = () => {
    if (!user) { 
      setShowAuthModal(true); 
      return; 
    }
    alert(language === 'zh' ? '模拟支付成功，视频已解锁！' : 'Mock payment successful. Unlocked!');
    setIsUnlocked(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-teal-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p>{language === 'zh' ? '正在缓冲视频资源...' : 'Loading video...'}</p>
      </div>
    );
  }

  if (!videoData) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white">
        <p className="text-red-400 mb-6">
          {language === 'zh' ? '视频不存在或已被删除' : 'Video not found'}
        </p>
        <button 
          onClick={() => navigate('home')} 
          className="bg-teal-600 px-6 py-2 rounded-full font-medium"
        >
          {language === 'zh' ? '返回大厅' : 'Back Home'}
        </button>
      </div>
    );
  }

  let parsedQuestions: any[] = [];
  try {
    if (
      videoData.ai_questions && 
      videoData.ai_questions !== 'AI认为讲解完美，未提问' && 
      videoData.ai_questions !== 'Perfect logic, no questions'
    ) {
      parsedQuestions = JSON.parse(videoData.ai_questions);
    }
  } catch (e) {}

  const canWatch = !videoData.is_paid || user?.id === videoData.user_id || isUnlocked;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col relative">
      {/* 顶部导航 */}
      <header className="px-8 py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-10 backdrop-blur-md">
        <button 
          onClick={() => navigate('home')} 
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors font-medium"
        >
          <ArrowLeft className="w-5 h-5" /> 
          {language === 'zh' ? '返回大厅' : 'Back'}
        </button>
      </header>

      <div className="max-w-6xl mx-auto w-full p-6 grid grid-cols-1 lg:grid-cols-3 gap-8 pb-20">
        
        {/* 左侧：播放器与交互区 */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* 视频播放器区块 */}
          <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-800 shadow-2xl relative">
            {videoData.is_paid && (
              <div className="absolute top-4 right-4 z-20 bg-amber-500 text-black text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1 shadow-lg">
                {canWatch ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {language === 'zh' ? '付费专属' : 'Paid'}
              </div>
            )}
            
            <div className="w-full aspect-video bg-black relative flex items-center justify-center">
              {canWatch ? (
                videoData.media_url ? (
                  <video 
                    src={videoData.media_url} 
                    controls 
                    autoPlay 
                    className="w-full h-full outline-none" 
                    playsInline 
                  />
                ) : (
                  <div className="text-gray-500">
                    {language === 'zh' ? '无视频源' : 'No video source'}
                  </div>
                )
              ) : (
                <div className="absolute inset-0 bg-gray-900/95 backdrop-blur-sm flex flex-col items-center justify-center z-10 p-6 text-center">
                  <Lock className="w-16 h-16 text-amber-500 mb-4" />
                  <h2 className="text-2xl font-bold text-white mb-2">
                    {language === 'zh' ? '此内容已被作者设为付费' : 'Content is locked'}
                  </h2>
                  <p className="text-gray-400 text-sm mb-8">
                    {language === 'zh' ? '解锁后可观看完整视频与AI点评记录' : 'Unlock to view full video and AI comments'}
                  </p>
                  <button 
                    onClick={handleUnlock} 
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-8 py-3 rounded-full shadow-lg transition-all active:scale-95 flex items-center gap-2"
                  >
                    <PlayCircle className="w-5 h-5" />
                    {language === 'zh' ? '立即解锁' : 'Unlock Now'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 视频信息区块 */}
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h1 className="text-2xl font-bold text-white mb-4">{videoData.topic}</h1>
            
            <div className="flex items-center justify-between border-b border-gray-800 pb-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-teal-500/20 flex items-center justify-center border border-teal-500/40">
                  <User className="w-5 h-5 text-teal-400" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-200">
                    {videoData.author_name || (language === 'zh' ? '匿名创作者' : 'Anonymous')}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(videoData.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              
              <button 
                onClick={handleLike} 
                disabled={hasLiked || isLiking} 
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-medium transition-all ${
                  hasLiked 
                    ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700'
                }`}
              >
                <Heart className={`w-5 h-5 ${hasLiked ? 'fill-current' : ''}`} />
                {hasLiked ? (language === 'zh' ? '已赞' : 'Liked') : (language === 'zh' ? '点赞' : 'Like')} 
                {likeCount > 0 && ` (${likeCount})`}
              </button>
            </div>

            {/* 字幕区块 */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-400" /> 
                {language === 'zh' ? '讲解原声字幕' : 'Transcript'}
              </h3>
              {canWatch ? (
                <p className="text-gray-400 leading-relaxed text-sm bg-gray-950/50 p-4 rounded-xl border border-gray-800">
                  {videoData.transcript || (language === 'zh' ? '暂无字幕记录' : 'No transcript recorded')}
                </p>
              ) : (
                <div className="bg-gray-950/50 p-4 rounded-xl border border-gray-800 text-center text-gray-600 italic">
                  {language === 'zh' ? '解锁后查看字幕' : 'Unlock to view transcript'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 右侧：AI 互动记录与评论区 */}
        <div className="space-y-6 flex flex-col h-full">
          
          {/* AI 拷问记录区块 */}
          <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-800 shadow-xl flex-shrink-0 h-[300px] flex flex-col">
            <div className="p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80">
              <MessageCircle className="w-5 h-5 text-amber-400" />
              <h2 className="text-white font-semibold">
                {language === 'zh' ? '听众拷问记录' : 'Q&A History'}
              </h2>
            </div>
            
            <div className="p-5 flex-1 bg-gray-900/40 overflow-y-auto">
              {canWatch ? (
                parsedQuestions.length > 0 ? (
                  <div className="space-y-4">
                    {parsedQuestions.map((q: any, i: number) => (
                      <div key={i} className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 shadow-inner">
                        <p className="text-amber-500 text-[10px] font-bold mb-1">
                          {getPersonaLabel(q.persona, language)}
                        </p>
                        <p className="text-amber-300 text-sm leading-relaxed font-medium">
                          "{q.question}"
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 text-sm">
                    🎯 {language === 'zh' ? '本次讲解逻辑严密，AI 未提问' : 'Perfect logic, AI asked no questions'}
                  </div>
                )
              ) : (
                <div className="flex items-center justify-center h-full text-gray-600 italic">
                  <Lock className="w-4 h-4 mr-2" /> 
                  {language === 'zh' ? '内容已锁定' : 'Content Locked'}
                </div>
              )}
            </div>
          </div>

          {/* 社区评论区区块 */}
          <div className="bg-gray-900 rounded-2xl border border-gray-800 flex-1 flex flex-col min-h-[300px] overflow-hidden">
            <div className="p-4 border-b border-gray-800 bg-gray-900/80">
              <h2 className="text-white font-semibold flex items-center gap-2">
                {language === 'zh' ? '社区评论区' : 'Comments'} 
                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                  {comments.length}
                </span>
              </h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-900/40">
              {comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500">
                  <MessageCircle className="w-8 h-8 mb-2 opacity-30" />
                  <p className="text-sm">
                    {language === 'zh' ? '还没有人评论，快来抢沙发' : 'No comments yet'}
                  </p>
                </div>
              ) : (
                comments.map((comment: any) => (
                  <div key={comment.id} className="bg-gray-800/50 p-3 rounded-xl border border-gray-700/50">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold uppercase">
                        {comment.user_name ? comment.user_name.charAt(0) : 'U'}
                      </div>
                      <span className="text-xs text-gray-400 font-medium">
                        {comment.user_name || 'Anonymous'}
                      </span>
                    </div>
                    <p className="text-gray-200 text-sm">{comment.content}</p>
                  </div>
                ))
              )}
            </div>

            {/* 输入框区块 */}
            <div className="p-4 border-t border-gray-800 bg-gray-900 relative">
              {!user && (
                <div 
                  className="absolute inset-0 z-10 bg-gray-900/80 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
                  onClick={() => setShowAuthModal(true)}
                >
                  <p className="text-teal-400 text-sm font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4" /> 
                    {language === 'zh' ? '登录后参与评论' : 'Login to comment'}
                  </p>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={language === 'zh' ? "发表你的见解..." : "Say something..."}
                  onKeyDown={(e) => e.key === 'Enter' && handleComment()}
                  className="flex-1 bg-gray-950 border border-gray-700 text-white px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:border-teal-500 transition-colors"
                />
                <button
                  onClick={handleComment}
                  disabled={isCommenting || !commentInput.trim()}
                  className="bg-teal-600 hover:bg-teal-500 disabled:bg-gray-800 disabled:text-gray-500 text-white p-2.5 rounded-xl transition-colors"
                >
                  {isCommenting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showAuthModal && (
        <AuthPage 
          onSuccess={() => { 
            setShowAuthModal(false); 
            fetchVideoData(); 
          }} 
          onCancel={() => setShowAuthModal(false)} 
        />
      )}
    </div>
  );
}