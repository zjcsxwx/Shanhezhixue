import React, { useEffect, useState } from 'react';
import { Brain, Mic, PlayCircle, Video, MessageCircle, Clock, Loader2, Globe, User } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';

export default function HomePage() {
  const { navigate, setTopic, setWatchSessionId, language } = useSession();
  const [inputTopic, setInputTopic] = useState('');
  const [publicSessions, setPublicSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const recommendedTopics = language === 'zh' 
    ? ['量子力学', 'Vue3 响应式原理', '费曼学习法', '微积分基本定理']
    : ['Quantum Mechanics', 'React Hooks', 'Feynman Technique', 'Calculus'];

  useEffect(() => {
    fetchPublicSessions();
  }, []);

  const fetchPublicSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('is_published', true) 
        .order('created_at', { ascending: false })
        .limit(12); 

      if (error) throw error;
      setPublicSessions(data || []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputTopic.trim()) {
      setTopic(inputTopic.trim());
      navigate('recording');
    }
  };

  const handleWatchVideo = (id: string) => {
    setWatchSessionId(id);
    navigate('watch');
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="px-8 py-5 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-10 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center shadow-[0_0_15px_rgba(20,184,166,0.2)]">
            <Brain className="w-6 h-6 text-teal-400" />
          </div>
          <span className="font-bold text-xl tracking-wide text-white">
            {language === 'zh' ? '山河大学' : 'Shanhe Uni'}
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              navigate('dashboard');
            }}
            className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-teal-500/50 text-gray-300 hover:text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-all duration-200"
          >
            <User className="w-4 h-4" />
            {language === 'zh' ? '个人主页' : 'Dashboard'}
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-sm font-medium mb-8">
            <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
            Feynman Technique + AI Tutor
          </div>
          <h1 className="text-5xl font-extrabold text-white mb-6 tracking-tight leading-tight">
            {language === 'zh' ? '用教的方式' : 'Learn by '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500">
              {language === 'zh' ? '学透一切' : 'Teaching'}
            </span>
          </h1>
          <p className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto leading-relaxed">
            {language === 'zh' 
              ? '开启摄像头，向极其严苛的 AI 导师讲解你刚学到的知识。录制完成后，一键发布至公共知识库。' 
              : 'Turn on your camera and explain what you just learned to a strict AI tutor. Publish to the public knowledge base with one click.'}
          </p>

          <form onSubmit={handleStart} className="max-w-xl mx-auto relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-teal-500 to-blue-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <div className="relative flex items-center bg-gray-900 border border-gray-700 rounded-2xl p-2 shadow-2xl">
              <input
                type="text"
                value={inputTopic}
                onChange={(e) => setInputTopic(e.target.value)}
                placeholder={language === 'zh' ? "今天你想给 AI 讲点什么？" : "What do you want to teach AI today?"}
                className="flex-1 bg-transparent border-none text-white px-4 py-3 focus:outline-none focus:ring-0 placeholder-gray-500"
                required
              />
              <button
                type="submit"
                className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 flex items-center gap-2 active:scale-95 whitespace-nowrap"
              >
                <Mic className="w-4 h-4" /> 
                {language === 'zh' ? '开始录制' : 'Record'}
              </button>
            </div>
          </form>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {recommendedTopics.map((topic) => (
              <button
                key={topic}
                onClick={() => setInputTopic(topic)}
                className="bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm px-4 py-2 rounded-full transition-colors border border-gray-700 hover:border-teal-500/50"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-12 border-t border-gray-800/50">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Globe className="w-6 h-6 text-blue-400" /> 
              {language === 'zh' ? '探索大厅：最新知识分享' : 'Explore: Latest Knowledge'}
            </h2>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 text-teal-500">
              <Loader2 className="w-8 h-8 animate-spin mb-4" />
              <p>{language === 'zh' ? '正在同步社区数据...' : 'Syncing data...'}</p>
            </div>
          ) : publicSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 bg-gray-900/30 rounded-2xl border border-gray-800 border-dashed">
              <Video className="w-10 h-10 text-gray-600 mb-4" />
              <p className="text-gray-400">{language === 'zh' ? '目前还没有人发布公开的讲解视频' : 'No public videos yet'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publicSessions.map((session) => {
                let qCount = 0;
                try {
                  if (session.ai_questions && session.ai_questions !== 'AI认为讲解完美，未提问') {
                    qCount = JSON.parse(session.ai_questions).length;
                  }
                } catch (e) {}

                return (
                  <div 
                    key={session.id} 
                    onClick={() => handleWatchVideo(session.id)}
                    className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-teal-500/50 transition-all group cursor-pointer shadow-lg"
                  >
                    <div className="aspect-video bg-gray-950 relative flex items-center justify-center">
                      {session.media_url ? (
                        <video src={session.media_url} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                      ) : (
                        <Video className="w-10 h-10 text-gray-700" />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                        <PlayCircle className="w-14 h-14 text-teal-400 drop-shadow-lg" />
                      </div>
                      <div className="absolute top-3 right-3">
                        {session.is_paid ? (
                          <span className="bg-amber-500/90 text-black text-xs px-2 py-1 rounded font-bold shadow-lg backdrop-blur-sm">
                            {language === 'zh' ? '付费观看' : 'Paid'}
                          </span>
                        ) : (
                          <span className="bg-teal-500/90 text-white text-xs px-2 py-1 rounded font-bold shadow-lg backdrop-blur-sm">
                            {language === 'zh' ? '免费' : 'Free'}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="text-lg font-bold text-white mb-3 line-clamp-1" title={session.topic}>
                        {session.topic}
                      </h3>
                      <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-blue-400" />
                            {new Date(session.created_at).toLocaleDateString()}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5 text-amber-500" />
                            {qCount} {language === 'zh' ? '问' : 'Q&A'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-red-400">
                           ♥ {session.likes || 0}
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
  );
}