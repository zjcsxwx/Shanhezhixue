import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import AuthPage from '../components/AuthPage';
import { ArrowLeft, MessageCircle, Loader2, Lock, Unlock, FileText, User, Send, PlayCircle, Star, ThumbsUp, ThumbsDown, Mail, X, CheckCircle2, ShieldAlert } from 'lucide-react';
import { calculateScore } from '../lib/aiQuestions';

const getPersonaLabel = (id: string, lang: 'zh' | 'en') => {
  if (id === 'xiaoshan') return '小山 (基础)';
  if (id === 'lihua') return '李华 (逻辑)';
  if (id === 'liping') return '莉萍 (人文)';
  return '课堂听众';
};

export default function WatchPage() {
  const { watchSessionId, navigate } = useSession();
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

  // 🚨 新增：举报状态
  const [hasReported, setHasReported] = useState(false);

  useEffect(() => {
    if (!watchSessionId) { navigate('home'); return; }
    fetchVideoData();
  }, [watchSessionId]);

  const fetchVideoData = async () => {
    try {
      const { data, error } = await supabase.from('study_sessions').select('*').eq('id', watchSessionId).single();
      if (error) throw error;
      setVideoData(data);
      setLikeCount(data.likes || 0); setDislikeCount(data.dislikes || 0); setComments(data.comments || []);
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
    setComments(updatedComments); await supabase.from('study_sessions').update({ comments: updatedComments }).eq('id', watchSessionId);
  };

  const handleSendDM = async () => {
    if (!dmText.trim() || !dmTarget) return;
    if (!user) { setShowAuthModal(true); return; }
    setIsSendingDM(true);
    try {
      const { error } = await supabase.from('messages').insert({ sender_id: user.id, receiver_id: dmTarget.id, type: 'dm', content: dmText.trim(), related_entity_id: watchSessionId });
      if (error) throw error;
      setIsSendingDM(false); setDmSuccess(true);
      setTimeout(() => { setDmSuccess(false); setDmTarget(null); setDmText(''); }, 2000);
    } catch (err) { alert("发送私信失败"); setIsSendingDM(false); }
  };

  // 🚨 新增：安全举报触发函数
  const handleReport = async () => {
    if (!user) { setShowAuthModal(true); return; }
    if (hasReported) return;
    
    if (!window.confirm("确定要举报此课程涉及违规或低质内容吗？平台将会人工介入。")) return;

    try {
      const currentReports = videoData.report_count || 0;
      const newReports = currentReports + 1;
      // 当被举报达到 5 次时，自动改变状态熔断下架
      const newStatus = newReports >= 5 ? 'under_review' : videoData.status || 'active';
      
      await supabase.from('study_sessions').update({ report_count: newReports, status: newStatus }).eq('id', watchSessionId);
      setHasReported(true);
      alert("感谢您的监督，平台已收到您的举报。");
    } catch (err) {
      alert("提交举报失败");
    }
  };

  const handleUnlock = () => { if (!user) { setShowAuthModal(true); return; } setIsUnlocked(true); };

  if (loading) return <div className="min-h-screen bg-gray-950 flex justify-center text-teal-500 items-center"><Loader2 className="w-10 h-10 animate-spin" /></div>;
  if (!videoData || videoData.status === 'banned') return <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white"><ShieldAlert className="w-16 h-16 text-red-500 mb-4" /><h2 className="text-xl font-bold mb-6">该课程不存在或已因违规被下架</h2><button onClick={() => navigate('home')} className="bg-teal-600 px-6 py-2 rounded-full font-bold">返回大厅</button></div>;

  let parsedQuestions: any[] = [];
  try { if (videoData.ai_questions && !videoData.ai_questions.includes('完美') && videoData.ai_questions !== '[]') parsedQuestions = JSON.parse(videoData.ai_questions); } catch (e) {}

  const canWatch = !videoData.is_paid || user?.id === videoData.user_id || isUnlocked;
  const computedFallback = calculateScore(videoData.transcript || '', 0, parsedQuestions.length, 0).score;
  const baseAiScore = videoData.score || computedFallback;
  const likeBonus = 15 * (1 - Math.exp(-likeCount / 10));
  const dislikePenalty = 15 * (1 - Math.exp(-dislikeCount / 10));
  const dynamicScore = Math.min(99, Math.max(0, Math.round(baseAiScore + likeBonus - dislikePenalty)));

  return (
    <div className="min-h-screen bg-bgLight text-textDark flex flex-col relative pb-10">
      <header className="px-4 md:px-8 py-3 md:py-4 border-b border-borderSoft flex items-center justify-between bg-white/80 sticky top-0 z-20 backdrop-blur-md shadow-sm">
        <button onClick={() => navigate('home')} className="flex items-center gap-2 text-textLight hover:text-textDark transition-colors font-medium text-sm md:text-base"><ArrowLeft className="w-4 h-4 md:w-5 md:h-5" /> 返回大厅</button>
      </header>

      <div className="max-w-6xl mx-auto w-full p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-8">
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          <div className="bg-white rounded-xl md:rounded-2xl overflow-hidden border border-borderSoft shadow-card relative w-full">
            {videoData.is_paid && <div className="absolute top-3 right-3 z-20 bg-softOrange text-white text-[10px] md:text-xs px-2 md:px-3 py-1 md:py-1.5 rounded-full font-bold flex items-center gap-1 shadow-soft">{canWatch ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />} Pro专属</div>}
            <div className="w-full aspect-video bg-gray-100 relative flex items-center justify-center">
              {canWatch ? (videoData.media_url ? <video src={videoData.media_url} controls autoPlay className="w-full h-full outline-none" playsInline /> : <div className="text-gray-400 text-sm">无视频源</div>) : (
                <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center z-10 p-4 md:p-6 text-center"><Lock className="w-10 h-10 md:w-16 md:h-16 text-softOrange mb-3 md:mb-4" /><h2 className="text-lg md:text-2xl font-bold text-textDark mb-2">此内容需解锁</h2><button onClick={handleUnlock} className="bg-accent hover:bg-accent/90 text-white font-bold px-6 md:px-8 py-2.5 md:py-3 rounded-full text-sm md:text-base transition-all mt-4 flex items-center gap-2 shadow-soft hover:shadow-card"><PlayCircle className="w-4 h-4 md:w-5 md:h-5" />立即解锁</button></div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl md:rounded-2xl p-4 md:p-6 border border-borderSoft shadow-soft relative">
            <button 
              onClick={handleReport} 
              className={`absolute top-4 right-4 md:top-6 md:right-6 text-xs flex items-center gap-1 transition-colors ${hasReported ? 'text-red-500' : 'text-textLight hover:text-red-400'}`}
              title="违规内容举报"
            >
              <ShieldAlert className="w-4 h-4" /> {hasReported ? '已举报' : '举报'}
            </button>

            <h1 className="text-xl md:text-3xl font-bold text-textDark mb-2 leading-snug pr-20">{videoData.topic}</h1>
            
            {videoData.tags && videoData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {videoData.tags.map((tag: string) => (
                  <span key={tag} className="text-xs bg-lightPink text-accent px-2 py-1 rounded-full border border-softPink/30">#{tag}</span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-4 mb-4 md:mb-6">
              <div className="inline-flex items-center gap-2 bg-gradient-to-r from-warmYellow to-lightPink border border-softOrange/30 text-accent px-4 py-1.5 rounded-lg text-sm md:text-base font-bold shadow-soft">
                <Star className="w-4 h-4 md:w-5 md:h-5 fill-current" /> 综合评分: <span className="text-lg md:text-xl text-textDark">{dynamicScore}</span>
              </div>
              <span className="text-xs text-textLight">(基础评分 + 社区互动权值)</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-borderSoft pb-4 md:pb-6 mb-4 md:mb-6 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-accent/10 flex items-center justify-center border border-accent/30"><User className="w-4 h-4 md:w-5 md:h-5 text-accent" /></div>
                <div>
                  <p className="text-sm md:text-base font-bold text-textDark">{videoData.author_name || '匿名导师'}</p>
                  <p className="text-[10px] md:text-xs text-textLight">{new Date(videoData.created_at).toLocaleDateString()}</p>
                </div>
                {user?.id !== videoData.user_id && <button onClick={() => setDmTarget({ id: videoData.user_id, name: videoData.author_name || '匿名导师' })} className="ml-2 bg-lightPink hover:bg-softPink text-accent p-1.5 rounded-md transition-colors" title="私信作者"><Mail className="w-4 h-4" /></button>}
              </div>
              <div className="flex items-center gap-2 bg-bgLight p-1 rounded-full border border-borderSoft">
                <button onClick={() => handleVote('up')} disabled={isVoting || voteState === 'up'} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-all ${voteState === 'up' ? 'bg-accent/20 text-accent' : 'text-textLight hover:bg-lightPink hover:text-accent'}`}><ThumbsUp className={`w-4 h-4 ${voteState === 'up' ? 'fill-current' : ''}`} /> {likeCount}</button>
                <div className="w-px h-4 bg-borderSoft"></div>
                <button onClick={() => handleVote('down')} disabled={isVoting || voteState === 'down'} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-all ${voteState === 'down' ? 'bg-red-100 text-red-500' : 'text-textLight hover:bg-red-50 hover:text-red-400'}`}><ThumbsDown className={`w-4 h-4 ${voteState === 'down' ? 'fill-current' : ''}`} /> {dislikeCount}</button>
              </div>
            </div>

            <div className="space-y-3 md:space-y-4">
              <h3 className="text-base md:text-lg font-bold flex items-center gap-2 text-textDark"><FileText className="w-4 h-4 md:w-5 md:h-5 text-accent" /> 授课原声字幕</h3>
              {canWatch ? <p className="text-textLight leading-relaxed text-sm md:text-base bg-bgLight p-3 md:p-4 rounded-xl border border-borderSoft">{videoData.transcript || '暂无字幕'}</p> : <div className="bg-bgLight p-4 rounded-xl text-center text-textLight text-sm italic">解锁后查看完整字幕</div>}
            </div>
          </div>
        </div>

        <div className="space-y-4 md:space-y-6 flex flex-col h-auto lg:h-full">
          <div className="bg-white rounded-xl md:rounded-2xl overflow-hidden border border-borderSoft shadow-soft flex-shrink-0 min-h-[250px] md:h-[300px] flex flex-col">
            <div className="p-3 md:p-4 border-b border-borderSoft flex items-center gap-2 bg-white/80"><MessageCircle className="w-4 h-4 md:w-5 md:h-5 text-accent" /><h2 className="text-textDark font-semibold text-sm md:text-base">课堂互动实录</h2></div>
            <div className="p-4 md:p-5 flex-1 bg-bgLight/50 overflow-y-auto">
              {canWatch ? (parsedQuestions.length > 0 ? <div className="space-y-3 md:space-y-4">{parsedQuestions.map((q: any, i: number) => (<div key={i} className="bg-white border border-borderSoft rounded-xl p-3 md:p-4 shadow-sm"><p className="text-accent text-[10px] md:text-xs font-bold mb-1.5">{getPersonaLabel(q.persona, 'zh')}</p><p className="text-textDark text-sm md:text-base leading-relaxed font-medium">"{q.question}"</p></div>))}</div> : <div className="flex items-center justify-center h-full text-textLight text-sm">讲解精彩，听众无疑问</div>) : <div className="flex items-center justify-center h-full text-textLight text-sm italic"><Lock className="w-3 h-3 md:w-4 md:h-4 mr-2" /> 内容已锁定</div>}
            </div>
          </div>

          <div className="bg-white rounded-xl md:rounded-2xl border border-borderSoft flex-1 flex flex-col min-h-[300px] md:min-h-[400px] overflow-hidden">
            <div className="p-3 md:p-4 border-b border-borderSoft bg-white/80 flex items-center justify-between">
              <h2 className="text-textDark font-semibold text-sm md:text-base flex items-center gap-2">社区研讨区</h2>
              <span className="text-[10px] md:text-xs bg-lightPink text-accent px-2 py-0.5 rounded-full font-bold">{comments.length} 条</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-4 bg-bgLight/50">
              {comments.length === 0 ? <div className="flex flex-col items-center justify-center h-full text-textLight"><MessageCircle className="w-6 h-6 md:w-8 md:h-8 mb-2 opacity-30" /><p className="text-xs md:text-sm">发表第一个建设性见解</p></div> : comments.map((c: any) => (
                <div key={c.id} className="bg-white/80 p-4 rounded-xl border border-borderSoft/50 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2"><div className="w-6 h-6 rounded-full bg-accent/10 flex items-center justify-center text-accent text-xs font-bold uppercase">{c.user_name ? c.user_name.charAt(0) : 'U'}</div><span className="text-xs text-textDark font-bold">{c.user_name || '匿名'}</span></div>
                    {user?.id !== c.user_id && <button onClick={() => setDmTarget({ id: c.user_id, name: c.user_name })} className="text-textLight hover:text-accent transition-colors"><Mail className="w-3.5 h-3.5" /></button>}
                  </div>
                  <p className="text-textLight text-sm ml-8 leading-relaxed">{c.content}</p>
                  <div className="flex items-center gap-3 ml-8 mt-1"><button onClick={() => handleCommentVote(c.id, 'up')} className="flex items-center gap-1 text-textLight hover:text-accent text-[10px] font-medium transition-colors"><ThumbsUp className="w-3 h-3" /> {c.likes || 0}</button><button onClick={() => handleCommentVote(c.id, 'down')} className="flex items-center gap-1 text-textLight hover:text-red-400 text-[10px] font-medium transition-colors"><ThumbsDown className="w-3 h-3" /></button></div>
                </div>
              ))}
            </div>
            <div className="p-3 md:p-4 border-t border-borderSoft bg-white relative">
              {!user && <div className="absolute inset-0 z-10 bg-white/80 backdrop-blur-[2px] flex items-center justify-center cursor-pointer" onClick={() => setShowAuthModal(true)}><p className="text-accent text-xs md:text-sm font-bold flex items-center gap-2"><Lock className="w-3 h-3 md:w-4 md:h-4" /> 登录后参与讨论</p></div>}
              <div className="flex items-center gap-2"><input type="text" value={commentInput} onChange={(e) => setCommentInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleComment()} placeholder="提出专业探讨..." className="flex-1 bg-bgLight border border-borderSoft text-textDark px-3 py-2 md:px-4 md:py-2.5 rounded-full text-xs md:text-sm outline-none focus:border-accent/50 transition-colors" /><button onClick={handleComment} disabled={isCommenting || !commentInput.trim()} className="bg-accent hover:bg-accent/90 text-white p-2 md:p-2.5 rounded-full flex-shrink-0 disabled:bg-gray-200 disabled:text-gray-400 transition-colors shadow-soft">{isCommenting ? <Loader2 className="w-4 h-4 md:w-5 md:h-5 animate-spin" /> : <Send className="w-4 h-4 md:w-5 md:h-5" />}</button></div>
            </div>
          </div>
        </div>
      </div>

      {dmTarget && <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-[100] p-4"><div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-card relative"><button onClick={() => setDmTarget(null)} className="absolute top-4 right-4 text-textLight hover:text-textDark transition-colors"><X className="w-5 h-5" /></button>{dmSuccess ? <div className="flex flex-col items-center justify-center py-8"><CheckCircle2 className="w-16 h-16 text-accent mb-4" /><h3 className="text-xl font-bold text-textDark mb-2">私信发送成功</h3><p className="text-textLight text-sm">对方将在消息中心收到您的探讨。</p></div> : <><h3 className="text-xl font-bold text-textDark mb-2 flex items-center gap-2"><Mail className="w-5 h-5 text-accent" /> 发送私信</h3><p className="text-sm text-textLight mb-6">正在与 <span className="text-accent font-bold">@{dmTarget.name}</span> 发起学术交流</p><textarea value={dmText} onChange={(e) => setDmText(e.target.value)} placeholder="写下你想探讨的内容，请保持礼貌与专业..." className="w-full bg-bgLight border border-borderSoft rounded-xl p-4 text-textDark text-sm focus:outline-none focus:border-accent/50 transition-colors resize-none h-32 mb-4" /><button onClick={handleSendDM} disabled={isSendingDM || !dmText.trim()} className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent/90 disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold py-3 rounded-xl transition-all shadow-soft">{isSendingDM ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />} 发送</button></>}</div></div>}
      {showAuthModal && <AuthPage onSuccess={() => { setShowAuthModal(false); fetchVideoData(); }} onCancel={() => setShowAuthModal(false)} />}
    </div>
  );
}