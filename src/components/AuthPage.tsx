import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Mail, Lock, User, X, Loader2, GraduationCap } from 'lucide-react';

interface AuthPageProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export default function AuthPage({ onSuccess, onCancel }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        onSuccess();
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: username || email.split('@')[0],
            }
          }
        });
        if (signUpError) throw signUpError;
        alert('注册成功！已自动为您登录。');
        onSuccess();
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      setError(err.message || '验证失败，请检查账号密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white border border-borderSoft rounded-2xl w-full max-w-md shadow-card relative overflow-hidden">
        <button 
          onClick={onCancel}
          className="absolute top-4 right-4 text-textLight hover:text-textDark transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-8">
          <div className="flex justify-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-center">
              <GraduationCap className="w-7 h-7 text-accent" />
            </div>
          </div>
          
          <h2 className="text-2xl font-bold text-center text-textDark mb-2">
            {isLogin ? '欢迎回到山河大学' : '注册山河大学学籍'}
          </h2>
          <p className="text-center text-textLight text-sm mb-8">
            {isLogin ? '登录以发布视频和参与社区讨论' : '建立你的个人知识智库'}
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-500 text-sm p-3 rounded-lg mb-6 text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-textLight" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入你的昵称"
                  className="w-full bg-bgLight border border-borderSoft text-textDark pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-textLight" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="邮箱账号"
                className="w-full bg-bgLight border border-borderSoft text-textDark pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:border-accent/50 transition-colors"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-textLight" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="密码 (至少6位)"
                minLength={6}
                className="w-full bg-bgLight border border-borderSoft text-textDark pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:border-accent/50 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent hover:bg-accent/90 disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 mt-2 shadow-soft"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? '立即登录' : '注册账号')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => { setIsLogin(!isLogin); setError(''); }}
              className="text-textLight hover:text-accent text-sm transition-colors"
            >
              {isLogin ? '没有账号？点击注册' : '已有账号？点击登录'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}