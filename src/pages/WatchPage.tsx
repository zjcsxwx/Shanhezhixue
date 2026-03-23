import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import AuthPage from '../components/AuthPage';
import { ArrowLeft, MessageCircle, Loader2, Lock, Unlock, FileText, User, Send, PlayCircle, Star, ThumbsUp, ThumbsDown, Mail, X, CheckCircle2 } from 'lucide-react';
import { calculateScore } from '../lib/aiQuestions';

const getPersonaLabel = (id: string, lang: 'zh' | 'en') => {
  if (id === 'xiaoshan') return lang === 'zh' ? '🌱 小山 (基础)' : '🌱 Xiaoshan';
  if (id === 'lihua') return lang === 'zh' ? '📚 李华 (逻辑)' : '📚 Li Hua';
  if (id === 'liping') return lang === 'zh' ? '☕ 莉萍 (人文)' : '☕ Liping';
  return lang === 'zh' ? '👨‍🎓 课堂听众' : '👨‍🎓 Student';
};

export default function WatchPage() {
  const { watchSessionId, navigate, language } = useSession();
  const { user } = useAuth();
  
  const [videoData, setVideoData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [likeCount, setLikeCount] = useState(0);
  const [dislikeCount, setDislikeCount] = useState(0);
  const [voteState, setVoteState] = useState<'up' | 'down' | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  
  const [comments, setComments] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);

  const [dmTarget, setDmTarget] = useState<{id: string, name: string} | null>(null);
  const [dmText, setDmText] = useState('');
  const [isSendingDM, setIsSendingDM] = useState(false);
  const [dmSuccess, setDmSuccess] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    if (!watchSessionId) { navigate('home'); return; }
    fetchVideoData();
  }, [watchSessionId]);

  const fetchVideoData = async () => {
    try {
      const { data, error } = await supabase.from('study_sessions').select('*').eq('id', watchSessionId).single();
      if (error) throw error;
      setVideoData(data);
      setLikeCount(data.likes || 0);
      setDislikeCount(data.dislikes || 0);
      setComments(data.comments || []);
    } catch (err) { } finally { setLoading(false); }
  };

  const handleVote = async (type: 'up' | 'down') => {
    if (!user) { setShowAuthModal(true); return; }
    if (isVoting || voteState === type) return;
    setIsVoting(true);
    try {
      let newLikes = likeCount; let newDislikes = dislikeCount;
      if (type === 'up') { newLikes += 1; if (voteState === 'down') newDislikes -= 1; } 
      else { newDislikes += 1; if (voteState === 'up') newLikes -= 1; }
      await supabase.from('study_sessions').update({ likes: newLikes, dislikes: newDislikes }).eq('id', watchSessionId);
      setLikeCount(newLikes); setDislikeCount(newDislikes); setVoteState(type);
    } catch (err) {} finally { setIsVoting(false); }
  };

  const handleComment = async () => {
    if (!user) { setShowAuthModal(true); return; }
    if (!commentInput.trim() || isCommenting) return;
    setIsCommenting(true);
    try {
      const commenterName = user.user_metadata?.username || user.email?.split('@')[0] || '匿名用户';
      const newComment = { id: Date.now().toString(), user_id: user.id, user_name: commenterName, content: commentInput.trim(), created_at: new Date().toISOString(), likes: 0, dislikes: 0 };
      const updatedComments = [...comments, newComment];
      await supabase.from('study_sessions').update({ comments: updatedComments }).eq('id', watchSessionId);
      setComments(updatedComments); setCommentInput('');
    } catch (err) { } finally { setIsCommenting(false); }
  };

  const handleCommentVote = async (commentId: string, type: 'up' | 'down') => {
    if (!user) { setShowAuthModal(true); return; }
    const updatedComments = comments.map(c => {
      if (c.id === commentId) return { ...c, likes: type === 'up' ? (c.likes || 0) + 1 : c.likes, dislikes: type === 'down' ? (c.dislikes || 0) + 1 : c.dislikes };
      return c;
    });
    setComments(updatedComments);
    await supabase.from('study_sessions').update({ comments: updatedComments }).eq('id', watchSessionId);
  };

  // 🚨 核心修改：对接真实的 messages 数据库发送私信
  const handleSendDM = async () => {
    if (!dmText.trim() || !dmTarget) return;
    
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    setIsSendingDM(true);
    
    try {
      const { error } = await supabase.from('messages').insert({
        sender_id: user.id,
        receiver_id: dmTarget.id,
        type: 'dm',
        content: dmText.trim(),
        related_entity_id: watchSessionId // 关联当前视频ID，方便对方点击跳转回来
      });

      if (error) throw error;

      setIsSendingDM(false); 
      setDmSuccess(true);
      setTimeout(() => { 
        setDmSuccess(false); 
        setDmTarget(null); 
        setDmText(''); 
      }, 2000);
    } catch (err) {
      console.error("发送私信失败:", err);
      alert("发送私信失败，请检查网络或数据库权限。");
      setIsSendingDM(false);
    }
  };

  const handleUnlock = () => {
    if (!user) { setShowAuthModal(true); return; }
    setIsUnlocked(true);
  };

  if (loading) return <div className="min-h-screen bg-gray-950 flex justify-center text-teal-500 items-center"><Loader2 className="w-10 h-10 animate-spin" /></div>;
  if (!videoData) return <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white"><p className="text-gray-500 mb-6">课程不存在</p><button onClick={() => navigate('home')} className="bg-teal-600 px-6 py-2 rounded-full font-bold">返回大厅</button></div>;

  let parsedQuestions: any[] = [];
  try { if (videoData.ai_questions && !videoData.ai_questions.includes('完美') && videoData.ai_questions !== '[]') parsedQuestions = JSON.parse(videoData.ai_questions); } catch (e) {}

  const canWatch = !videoData.is_paid || user?.id === videoData.user_id || isUnlocked;

  const computedFallback = calculateScore(videoData.transcript || '', 0, parsedQuestions.length, 0).score;
  const baseAiScore = videoData.score || computedFallback;
  
  const likeBonus = 15 * (1 - Math.exp(-likeCount / 10));
  const dislikePenalty = 15 * (1 - Math.exp(-dislikeCount / 10));
  const dynamicScore = Math.min(99, Math.max(0, Math.round(baseAiScore + likeBonus - dislikePenalty)));

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col relative pb-10">
      <header className="px-4 md:px-8 py-3 md:py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-20 backdrop-blur-md">
        <button onClick={() => navigate('home')} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors font-medium text-sm md:text-base"><ArrowLeft className="w-4 h-4 md:w-5 md:h-5" /> {language === 'zh' ? '返回大厅' : 'Back'}</button>
      </header>

      <div className="max-w-6xl mx-auto w-full p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-8">
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          <div className="bg-gray-900 rounded-xl md:rounded-2xl overflow-hidden border border-gray-800 shadow-2xl relative w-full">
            {videoData.is_paid && <div className="absolute top-3 right-3 z-20 bg-amber-500 text-black text-[10px] md:text-xs px-2 md:px-3 py-1 md:py-1.5 rounded-full font-bold flex items-center gap-1 shadow-lg">{canWatch ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />} {language === 'zh' ? '付费专属' : 'Pro'}</div>}
            <div className="w-full aspect-video bg-black relative flex items-center justify-center">
              {canWatch ? (videoData.media_url ? <video src={videoData.media_url} controls autoPlay className="w-full h-full outline-none" playsInline /> : <div className="text-gray-600 text-sm">无视频源</div>) : (
                <div className="absolute inset-0 bg-gray-900/95 backdrop-blur-sm flex flex-col items-center justify-center z-10 p-4 md:p-6 text-center">
                  <Lock className="w-10 h-10 md:w-16 md:h-16 text-amber-500 mb-3 md:mb-4" />
                  <h2 className="text-lg md:text-2xl font-bold text-white mb-2">{language === 'zh' ? '此内容需解锁' : 'Locked Content'}</h2>
                  <button onClick={handleUnlock} className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-6 md:px-8 py-2.5 md:py-3 rounded-full text-sm md:text-base transition-all mt-4 flex items-center gap-2"><PlayCircle className="w-4 h-4 md:w-5 md:h-5" />{language === 'zh' ? '立即解锁' : 'Unlock Now'}</button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-900 rounded-xl md:rounded-2xl p-4 md:p-6 border border-gray-800">
            <h1 className="text-xl md:text-3xl font-bold text-white mb-3 md:mb-4 leading-snug">{videoData.topic}</h1>
            <div className="flex items-center gap-4 mb-4 md:mb-6">
              <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500/20 to-orange-500/10 border border-amber-500/30 text-amber-400 px-4 py-1.5 rounded-lg text-sm md:text-base font-bold shadow-lg">
                <Star className="w-4 h-4 md:w-5 md:h-5 fill-current" /> {language === 'zh' ? '综合生态评分:' : 'Ecosystem Score:'} <span className="text-lg md:text-xl text-white">{dynamicScore}</span>
              </div>
              <span className="text-xs text-gray-500">{language === 'zh' ? `(AI 基础 ${baseAiScore}分 + 社区互动权值)` : `(Base ${baseAiScore} + Community Bonus)`}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-800 pb-4 md:pb-6 mb-4 md:mb-6 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-teal-500/20 flex items-center justify-center border border-teal-500/40"><User className="w-4 h-4 md:w-5 md:h-5 text-teal-400" /></div>
                <div>
                  <p className="text-sm md:text-base font-bold text-gray-200">{videoData.author_name || (language === 'zh' ? '匿名导师' : 'Anonymous')}</p>
                  <p className="text-[10px] md:text-xs text-gray-500">{new Date(videoData.created_at).toLocaleDateString()}</p>
                </div>
                {/* 🚨 保证发送私信按钮始终可见（如果不允许发给自己，可以保留 user?.id !== videoData.user_id 判断） */}
                {user?.id !== videoData.user_id && (
                  <button onClick={() => setDmTarget({ id: videoData.user_id, name: videoData.author_name || '匿名导师' })} className="ml-2 bg-gray-800 hover:bg-gray-700 text-gray-300 p-1.5 rounded-md transition-colors" title={language === 'zh' ? '私信作者' : 'Message Author'}><Mail className="w-4 h-4" /></button>
                )}
              </div>
              <div className="flex items-center gap-2 bg-gray-950 p-1 rounded-full border border-gray-800">
                <button onClick={() => handleVote('up')} disabled={isVoting || voteState === 'up'} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-all ${voteState === 'up' ? 'bg-teal-500/20 text-teal-400' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}><ThumbsUp className={`w-4 h-4 ${voteState === 'up' ? 'fill-current' : ''}`} /> {likeCount}</button>
                <div className="w-px h-4 bg-gray-700"></div>
                <button onClick={() => handleVote('down')} disabled={isVoting || voteState === 'down'} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-all ${voteState === 'down' ? 'bg-red-500/20 text-red-400' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}><ThumbsDown className={`w-4 h-4 ${voteState === 'down' ? 'fill-current' : ''}`} /> {dislikeCount}</button>
              </div>
            </div>

            <div className="space-y-3 md:space-y-4">
              <h3 className="text-base md:text-lg font-bold flex items-center gap-2"><FileText className="w-4 h-4 md:w-5 md:h-5 text-teal-400" /> {language === 'zh' ? '授课原声字幕' : 'Transcription'}</h3>
              {canWatch ? <p className="text-gray-300 leading-relaxed text-sm md:text-base bg-gray-950/50 p-3 md:p-4 rounded-xl border border-gray-800">{videoData.transcript || (language === 'zh' ? '暂无字幕' : 'No transcription')}</p> : <div className="bg-gray-950/50 p-4 rounded-xl text-center text-gray-600 text-sm italic">{language === 'zh' ? '解锁后查看完整字幕' : 'Unlock to view transcription'}</div>}
            </div>
          </div>
        </div>

        <div className="space-y-4 md:space-y-6 flex flex-col h-auto lg:h-full">
          <div className="bg-gray-900 rounded-xl md:rounded-2xl overflow-hidden border border-gray-800 shadow-xl flex-shrink-0 min-h-[250px] md:h-[300px] flex flex-col">
            <div className="p-3 md:p-4 border-b border-gray-800 flex items-center gap-2 bg-gray-900/80"><MessageCircle className="w-4 h-4 md:w-5 md:h-5 text-amber-400" /><h2 className="text-white font-semibold text-sm md:text-base">{language === 'zh' ? 'AI 课堂互动实录' : 'AI Interactions'}</h2></div>
            <div className="p-4 md:p-5 flex-1 bg-gray-900/40 overflow-y-auto">
              {canWatch ? (parsedQuestions.length > 0 ? <div className="space-y-3 md:space-y-4">{parsedQuestions.map((q: any, i: number) => (<div key={i} className="bg-gray-800 border border-gray-700 rounded-xl p-3 md:p-4 shadow-sm"><p className="text-teal-400 text-[10px] md:text-xs font-bold mb-1.5">{getPersonaLabel(q.persona, language)}</p><p className="text-gray-200 text-sm md:text-base leading-relaxed font-medium">"{q.question}"</p></div>))}</div> : <div className="flex items-center justify-center h-full text-gray-500 text-sm">🎯 {language === 'zh' ? '讲解完美，学生无疑问' : 'Perfect explanation, no questions'}</div>) : <div className="flex items-center justify-center h-full text-gray-600 text-sm italic"><Lock className="w-3 h-3 md:w-4 md:h-4 mr-2" /> {language === 'zh' ? '内容已锁定' : 'Content Locked'}</div>}
            </div>
          </div>

          <div className="bg-gray-900 rounded-xl md:rounded-2xl border border-gray-800 flex-1 flex flex-col min-h-[300px] md:min-h-[400px] overflow-hidden">
            <div className="p-3 md:p-4 border-b border-gray-800 bg-gray-900/80 flex items-center justify-between">
              <h2 className="text-white font-semibold text-sm md:text-base flex items-center gap-2">{language === 'zh' ? '社区研讨区' : 'Community Discussion'}</h2>
              <span className="text-[10px] md:text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full font-bold">{comments.length} {language === 'zh' ? '条' : 'Comments'}</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-4 bg-gray-900/40">
              {comments.length === 0 ? <div className="flex flex-col items-center justify-center h-full text-gray-500"><MessageCircle className="w-6 h-6 md:w-8 md:h-8 mb-2 opacity-30" /><p className="text-xs md:text-sm">{language === 'zh' ? '发表第一个建设性见解' : 'Be the first to comment'}</p></div> : comments.map((c: any) => (
                <div key={c.id} className="bg-gray-800/60 p-4 rounded-xl border border-gray-700/50 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold uppercase">{c.user_name ? c.user_name.charAt(0) : 'U'}</div>
                      <span className="text-xs text-gray-300 font-bold">{c.user_name || (language === 'zh' ? '匿名' : 'Anonymous')}</span>
                    </div>
                    {user?.id !== c.user_id && <button onClick={() => setDmTarget({ id: c.user_id, name: c.user_name })} className="text-gray-500 hover:text-teal-400 transition-colors"><Mail className="w-3.5 h-3.5" /></button>}
                  </div>
                  <p className="text-gray-200 text-sm ml-8 leading-relaxed">{c.content}</p>
                  <div className="flex items-center gap-3 ml-8 mt-1">
                    <button onClick={() => handleCommentVote(c.id, 'up')} className="flex items-center gap-1 text-gray-500 hover:text-teal-400 text-[10px] font-medium transition-colors"><ThumbsUp className="w-3 h-3" /> {c.likes || 0}</button>
                    <button onClick={() => handleCommentVote(c.id, 'down')} className="flex items-center gap-1 text-gray-500 hover:text-red-400 text-[10px] font-medium transition-colors"><ThumbsDown className="w-3 h-3" /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 md:p-4 border-t border-gray-800 bg-gray-900 relative">
              {!user && <div className="absolute inset-0 z-10 bg-gray-900/80 backdrop-blur-[2px] flex items-center justify-center cursor-pointer" onClick={() => setShowAuthModal(true)}><p className="text-teal-400 text-xs md:text-sm font-bold flex items-center gap-2"><Lock className="w-3 h-3 md:w-4 md:h-4" /> {language === 'zh' ? '登录后参与讨论' : 'Login to comment'}</p></div>}
              <div className="flex items-center gap-2">
                <input type="text" value={commentInput} onChange={(e) => setCommentInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleComment()} placeholder={language === 'zh' ? '提出专业探讨...' : 'Add to discussion...'} className="flex-1 bg-gray-950 border border-gray-700 text-white px-3 py-2 md:px-4 md:py-2.5 rounded-full text-xs md:text-sm outline-none focus:border-teal-500 transition-colors" />
                <button onClick={handleComment} disabled={isCommenting || !commentInput.trim()} className="bg-teal-600 hover:bg-teal-500 text-white p-2 md:p-2.5 rounded-full flex-shrink-0 disabled:bg-gray-800 disabled:text-gray-600 transition-colors">{isCommenting ? <Loader2 className="w-4 h-4 md:w-5 md:h-5 animate-spin" /> : <Send className="w-4 h-4 md:w-5 md:h-5" />}</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {dmTarget && (
        <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 max-w-md w-full shadow-2xl relative">
            <button onClick={() => setDmTarget(null)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            {dmSuccess ? (
              <div className="flex flex-col items-center justify-center py-8"><CheckCircle2 className="w-16 h-16 text-teal-400 mb-4" /><h3 className="text-xl font-bold text-white mb-2">{language === 'zh' ? '私信发送成功' : 'Message Sent'}</h3><p className="text-gray-400 text-sm">{language === 'zh' ? '对方将在消息中心收到您的探讨。' : 'User will be notified.'}</p></div>
            ) : (
              <>
                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2"><Mail className="w-5 h-5 text-teal-400" /> {language === 'zh' ? '发送私信' : 'Send Message'}</h3>
                <p className="text-sm text-gray-400 mb-6">{language === 'zh' ? '正在与' : 'Messaging'} <span className="text-teal-400 font-bold">@{dmTarget.name}</span></p>
                <textarea value={dmText} onChange={(e) => setDmText(e.target.value)} placeholder={language === 'zh' ? '写下你想探讨的内容，请保持礼貌与专业...' : 'Write your message...'} className="w-full bg-gray-950 border border-gray-700 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-teal-500 transition-colors resize-none h-32 mb-4" />
                <button onClick={handleSendDM} disabled={isSendingDM || !dmText.trim()} className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-500 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold py-3 rounded-xl transition-all">{isSendingDM ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />} {language === 'zh' ? '发送' : 'Send'}</button>
              </>
            )}
          </div>
        </div>
      )}

      {showAuthModal && <AuthPage onSuccess={() => { setShowAuthModal(false); fetchVideoData(); }} onCancel={() => setShowAuthModal(false)} />}
    </div>
  );
}