'use client';
import { useState, useEffect, useRef } from 'react';

/**
 * focus: 专注状态，对应蓝色边框
 * raised: 举手状态，对应绿色边框
 * speaking: 发言状态，对应橙色边框
 */
export type AvatarState = 'focus' | 'raised' | 'speaking';

type Role = 'tutor' | 'student';

interface AIAvatarProps {
  role: Role;
  topic?: string;
  hasStarted: boolean;
  avatarUrl?: string; // 外部根据状态传入对应的图片URL
  label?: string;     // AI学生的名称
  state?: AvatarState; // 当前状态
}

export default function AIAvatar({ 
  role, 
  topic = '这个知识点', 
  hasStarted, 
  avatarUrl, 
  label,
  state = 'focus' 
}: AIAvatarProps) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasSpokenRef = useRef(false);

  // 当图片地址更换时，重置错误状态
  useEffect(() => {
    setImageLoadFailed(false);
  }, [avatarUrl]);

  // 1. 全局鼠标监听：计算 2.5D 视差偏移量
  useEffect(() => {
    let rafId: number;
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const distanceX = (e.clientX - centerX) / window.innerWidth;
      const distanceY = (e.clientY - centerY) / window.innerHeight;

      // 限制幅度在 -1 到 1 之间
      rafId = requestAnimationFrame(() => {
        setMousePosition({
          x: Math.max(-1, Math.min(1, distanceX * 2.5)), 
          y: Math.max(-1, Math.min(1, distanceY * 2.5))
        });
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  // 2. TTS 语音播报逻辑（保持绝对不可破坏）
  useEffect(() => {
    if (hasStarted && !hasSpokenRef.current) {
      hasSpokenRef.current = true;
      let speechText = role === 'tutor' 
        ? '请你用刚刚学到的技巧，给我做一段两分钟的演讲吧，别紧张。' 
        : `请你用两到三分钟的时间，教会我${topic}吧！`;

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.lang = 'zh-CN';
        const voices = window.speechSynthesis.getVoices();
        const zhVoices = voices.filter(v => v.lang.includes('zh'));
        if (zhVoices.length > 0) {
          utterance.voice = role === 'tutor' 
            ? (zhVoices.find(v => v.name.includes('Female')) || zhVoices[0])
            : (zhVoices.find(v => v.name.includes('Xiaoxiao') || v.name.includes('Yun')) || zhVoices[0]);
        }
        utterance.rate = role === 'tutor' ? 1.0 : 1.15;
        utterance.pitch = role === 'tutor' ? 1.0 : 1.4;
        window.speechSynthesis.speak(utterance);
      }
    }
    if (!hasStarted) hasSpokenRef.current = false;
  }, [hasStarted, role, topic]);

  // 3. 状态视觉配置
  const stateStyles = {
    focus: {
      borderColor: 'border-blue-500',
      glow: 'shadow-[0_0_20px_rgba(59,130,246,0.5)]',
      labelBg: 'bg-blue-600/80'
    },
    raised: {
      borderColor: 'border-green-500',
      glow: 'shadow-[0_0_25px_rgba(34,197,94,0.6)]',
      labelBg: 'bg-green-600/80'
    },
    speaking: {
      borderColor: 'border-orange-500',
      glow: 'shadow-[0_0_30px_rgba(249,115,22,0.7)]',
      labelBg: 'bg-orange-600/80'
    }
  };

  const currentStyle = stateStyles[state];
  const uiLabel = label || (role === 'tutor' ? '雅思导师' : 'AI 学生');

  // 2.5D 全息翻转计算
  const rotateX = mousePosition.y * -20; 
  const rotateY = mousePosition.x * 20;  
  const translateX = mousePosition.x * 8; 
  const translateY = mousePosition.y * 8;

  return (
    <div className="flex flex-col items-center select-none pointer-events-none">
      {/* 动态角色标签：背景色随状态变化，增加呼吸感 */}
      <span className={`text-white text-[10px] font-bold mb-2 px-2.5 py-0.5 rounded-full backdrop-blur-md shadow-lg transition-colors duration-500 ${currentStyle.labelBg}`}>
        {uiLabel}
      </span>
      
      {/* 3D 视差容器 */}
      <div className="relative w-20 h-20 perspective-[800px]">
        <div 
          ref={containerRef}
          className={`w-full h-full rounded-full border-[3px] overflow-hidden transition-all duration-500 ease-out ${currentStyle.borderColor} ${currentStyle.glow}`}
          style={{ 
            transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateX(${translateX}px) translateY(${translateY}px) scale(1.05)`,
            transformStyle: 'preserve-3d'
          }}
        >
          {/* 真实 AI 头像底图 */}
          {avatarUrl && !imageLoadFailed ? (
             <img 
               src={avatarUrl} 
               alt={uiLabel}
               className="w-full h-full object-cover scale-110 transition-opacity duration-300" 
               onError={() => setImageLoadFailed(true)}
             />
          ) : (
             // 降级占位图
             <div className={`w-full h-full bg-gradient-to-br ${role === 'tutor' ? 'from-indigo-500 to-purple-600' : 'from-slate-700 to-slate-900'} flex items-center justify-center`}>
               <span className="text-white font-bold text-2xl">{uiLabel.slice(0,1)}</span>
             </div>
          )}
          
          {/* 全息反光层：增强 2.5D 质感 */}
          <div className="absolute inset-0 bg-gradient-to-tr from-white/10 via-transparent to-white/5 mix-blend-overlay"></div>
          
          {/* 状态叠加层：如果是发言状态，增加一个微弱的波纹效果 */}
          {state === 'speaking' && (
            <div className="absolute inset-0 border-4 border-orange-400/20 rounded-full animate-ping"></div>
          )}
        </div>
      </div>
    </div>
  );
}