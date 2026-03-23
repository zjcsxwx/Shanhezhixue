import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, MessageSquare, Heart, Mail, Check, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

type MessageType = 'dm' | 'system' | 'like' | 'comment';

interface Message {
  id: string;
  sender_id: string | null;
  receiver_id: string;
  type: MessageType;
  content: string;
  related_entity_id: string | null;
  is_read: boolean;
  created_at: string;
  sender_name?: string; // 关联查询得来
  sender_avatar?: string;
}

export default function NotificationsPage() {
  const { navigate, language, setWatchSessionId } = useSession();
  const { user } = useAuth();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | 'dm'>('all');

  useEffect(() => {
    if (!user) {
      navigate('home');
      return;
    }
    fetchMessages();
  }, [user, filter]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('messages')
        .select(`
          *,
          sender:profiles!sender_id(username, avatar_url)
        `)
        .eq('receiver_id', user?.id)
        .order('created_at', { ascending: false });

      if (filter === 'unread') {
        query = query.eq('is_read', false);
      } else if (filter === 'dm') {
        query = query.eq('type', 'dm');
      }

      const { data, error } = await query;

      if (error) throw error;

      // 格式化数据，提取发送者信息
      const formattedMessages = (data || []).map((msg: any) => ({
        ...msg,
        sender_name: msg.sender?.username || (language === 'zh' ? '系统 / 匿名' : 'System / Anonymous'),
        sender_avatar: msg.sender?.avatar_url,
      }));

      setMessages(formattedMessages);
    } catch (err) {
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await supabase.from('messages').update({ is_read: true }).eq('id', id);
      setMessages(prev => prev.map(msg => msg.id === id ? { ...msg, is_read: true } : msg));
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await supabase.from('messages').update({ is_read: true }).eq('receiver_id', user?.id).eq('is_read', false);
      setMessages(prev => prev.map(msg => ({ ...msg, is_read: true })));
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  };

  const deleteMessage = async (id: string) => {
    try {
      await supabase.from('messages').delete().eq('id', id);
      setMessages(prev => prev.filter(msg => msg.id !== id));
    } catch (err) {
      console.error('Error deleting message:', err);
    }
  };

  const handleMessageClick = (msg: Message) => {
    if (!msg.is_read) markAsRead(msg.id);
    
    // 如果有关联的视频，点击跳转过去
    if (msg.related_entity_id && (msg.type === 'like' || msg.type === 'comment')) {
      setWatchSessionId(msg.related_entity_id);
      navigate('watch');
    }
  };

  const getIconForType = (type: MessageType) => {
    switch (type) {
      case 'dm': return <Mail className="w-5 h-5 text-blue-400" />;
      case 'system': return <Bell className="w-5 h-5 text-amber-400" />;
      case 'like': return <Heart className="w-5 h-5 text-red-400 fill-red-400/20" />;
      case 'comment': return <MessageSquare className="w-5 h-5 text-teal-400" />;
      default: return <Bell className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-gray-800/50 flex items-center justify-between bg-gray-900/50 sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('home')} className="p-2 -ml-2 text-gray-400 hover:text-white transition-colors rounded-full hover:bg-gray-800">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6" />
          </button>
          <h1 className="font-bold text-lg md:text-xl flex items-center gap-2">
            <Bell className="w-5 h-5 text-teal-400" />
            {language === 'zh' ? '消息与通知中心' : 'Notifications'}
          </h1>
        </div>
        
        {messages.some(m => !m.is_read) && (
          <button 
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 text-xs md:text-sm text-gray-400 hover:text-teal-400 transition-colors font-medium bg-gray-900 px-3 py-1.5 rounded-full border border-gray-800"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span className="hidden sm:inline">{language === 'zh' ? '全部标为已读' : 'Mark all as read'}</span>
          </button>
        )}
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto p-4 md:p-6">
        
        {/* 筛选 Tabs */}
        <div className="flex items-center gap-2 mb-6 border-b border-gray-800 pb-4 overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setFilter('all')} 
            className={`px-4 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap ${filter === 'all' ? 'bg-gray-800 text-white shadow-sm border border-gray-700' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-900'}`}
          >
            {language === 'zh' ? '全部消息' : 'All'}
          </button>
          <button 
            onClick={() => setFilter('unread')} 
            className={`px-4 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${filter === 'unread' ? 'bg-teal-500/10 text-teal-400 shadow-sm border border-teal-500/20' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-900'}`}
          >
            {language === 'zh' ? '未读' : 'Unread'}
            {messages.filter(m => !m.is_read).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-teal-500"></span>
            )}
          </button>
          <button 
            onClick={() => setFilter('dm')} 
            className={`px-4 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap ${filter === 'dm' ? 'bg-blue-500/10 text-blue-400 shadow-sm border border-blue-500/20' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-900'}`}
          >
            {language === 'zh' ? '学术探讨 (私信)' : 'Direct Messages'}
          </button>
        </div>

        {/* 消息列表 */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-teal-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p>{language === 'zh' ? '正在加载信箱...' : 'Loading...'}</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 bg-gray-900/30 rounded-3xl border border-gray-800 border-dashed">
            <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mb-4">
              <Bell className="w-8 h-8 text-gray-600" />
            </div>
            <p className="text-gray-400 font-medium">{language === 'zh' ? '信箱空空如也' : 'No messages yet'}</p>
            <p className="text-gray-500 text-sm mt-2">{language === 'zh' ? '发布优质课程，吸引更多探讨吧！' : 'Publish great content to get interactions!'}</p>
          </div>
        ) : (
          <div className="space-y-3 md:space-y-4">
            {messages.map((msg) => (
              <div 
                key={msg.id}
                onClick={() => handleMessageClick(msg)}
                className={`relative group flex items-start gap-3 md:gap-4 p-4 md:p-5 rounded-2xl border transition-all cursor-pointer ${msg.is_read ? 'bg-gray-900/50 border-gray-800 hover:bg-gray-900' : 'bg-gray-800/80 border-teal-500/30 shadow-[0_4px_20px_rgba(20,184,166,0.05)] hover:bg-gray-800'}`}
              >
                {/* 未读小红点 (大屏) */}
                {!msg.is_read && <div className="absolute top-1/2 -left-2 -translate-y-1/2 w-2 h-2 rounded-full bg-teal-500 hidden md:block"></div>}
                
                {/* 消息图标/头像 */}
                <div className="flex-shrink-0 relative">
                  {msg.type === 'dm' && msg.sender_avatar ? (
                    <img src={msg.sender_avatar} alt="avatar" className="w-10 h-10 md:w-12 md:h-12 rounded-full border border-gray-700 object-cover" />
                  ) : (
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gray-800 flex items-center justify-center border border-gray-700">
                      {getIconForType(msg.type)}
                    </div>
                  )}
                  {/* 未读小红点 (小屏) */}
                  {!msg.is_read && <div className="absolute 0 top-0 right-0 w-3 h-3 rounded-full bg-teal-500 border-2 border-gray-900 md:hidden"></div>}
                </div>

                {/* 消息内容 */}
                <div className="flex-1 min-w-0 pr-8">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm md:text-base font-bold text-gray-200 truncate">
                      {msg.type === 'system' ? (language === 'zh' ? '山河大学系统通知' : 'System Notice') : msg.sender_name}
                    </p>
                    <span className="text-[10px] md:text-xs text-gray-500 whitespace-nowrap ml-2">
                      {new Date(msg.created_at).toLocaleDateString()} {new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </span>
                  </div>
                  
                  <p className={`text-sm md:text-base leading-relaxed ${msg.is_read ? 'text-gray-400' : 'text-gray-200'}`}>
                    {msg.content}
                  </p>

                  {/* 如果关联了视频，显示可跳转提示 */}
                  {msg.related_entity_id && (msg.type === 'like' || msg.type === 'comment') && (
                    <p className="text-xs text-teal-500 mt-2 font-medium flex items-center gap-1">
                      <PlayCircle className="w-3.5 h-3.5" /> {language === 'zh' ? '点击前往查看课程' : 'Click to view session'}
                    </p>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="absolute right-3 md:right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  {!msg.is_read && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); markAsRead(msg.id); }}
                      className="p-1.5 md:p-2 bg-gray-900 text-teal-400 rounded-full hover:bg-teal-500/20 transition-colors"
                      title={language === 'zh' ? '标为已读' : 'Mark read'}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button 
                    onClick={(e) => { e.stopPropagation(); deleteMessage(msg.id); }}
                    className="p-1.5 md:p-2 bg-gray-900 text-red-400 rounded-full hover:bg-red-500/20 transition-colors"
                    title={language === 'zh' ? '删除' : 'Delete'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}