import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Brain, Lock, Mail, Loader2, X } from 'lucide-react';

interface AuthModalProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export default function AuthPage({ onSuccess, onCancel }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      }
      onSuccess();
    } catch (err: any) {
      setError(err.message || '发生错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-950/90 backdrop-blur-sm p-4">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        <button onClick={onCancel} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors">
          <X className="w-6 h-6" />
        </button>
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-500 to-blue-500"></div>
        <div className="flex flex-col items-center mb-8 mt-2">
          <div className="w-16 h-16 bg-teal-500/10 border border-teal-500/30 rounded-2xl flex items-center justify-center mb-4">
            <Brain className="w-8 h-8 text-teal-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">
            {isLogin ? '登录山河大学' : '注册入学'}
          </h1>
          <p className="text-gray-400 text-sm mt-2 text-center">
            视频已录制完成！<br/>登录或注册账号即可永久发布至社区
          </p>
        </div>
        {error && <div className="bg-red-500/10 text-red-400 p-3 rounded-lg text-sm mb-6 text-center">{error}</div>}
        <form onSubmit={handleAuth} className="space-y-5">
          <div>
            <label className="block text-gray-400 text-xs mb-2">邮箱账号</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-gray-950 border border-gray-800 text-white rounded-xl pl-10 pr-4 py-3 focus:border-teal-500" placeholder="your@email.com" />
            </div>
          </div>
          <div>
            <label className="block text-gray-400 text-xs mb-2">密码</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-gray-950 border border-gray-800 text-white rounded-xl pl-10 pr-4 py-3 focus:border-teal-500" placeholder="••••••••" minLength={6} />
            </div>
          </div>
          <button type="submit" disabled={loading} className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? '登录并发布视频' : '注册并发布视频')}
          </button>
        </form>
        <div className="mt-6 text-center">
          <button type="button" onClick={() => { setIsLogin(!isLogin); setError(''); }} className="text-teal-500 hover:text-teal-400 text-sm">
            {isLogin ? '没有账号？点击注册' : '已有账号？点击登录'}
          </button>
        </div>
      </div>
    </div>
  );
}