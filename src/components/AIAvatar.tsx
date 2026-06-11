'use client';
import { useState, useEffect, useRef } from 'react';

type Role = 'tutor' | 'student';

interface AIAvatarProps {
  role: Role;
  topic?: string;
  hasStarted: boolean;
  avatarUrl?: string; // 🚨 新增：真实的头像URL
  label?: string;     // 🚨 新增：支持传入自定义名字
}

export default function AIAvatar({ role, topic = '这个知识点', hasStarted, avatarUrl, label }: AIAvatarProps) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasSpokenRef = useRef(false);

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
  },[]);

  // 2. TTS 语音播报逻辑（保持绝对不变）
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

  const uiLabel = label || (role === 'tutor' ? '雅思导师' : 'AI 学生');
  const borderColor = role === 'tutor' ? 'border-indigo-400' : 'border-teal-400';

  // 🚨 核心：计算 2.5D 全息翻转角度和位移
  // 通过 rotateX 和 rotateY 让静态的真实图片像人脸一样“转头”看向鼠标
  const rotateX = mousePosition.y * -20; // 抬头低头
  const rotateY = mousePosition.x * 20;  // 左右转头
  const translateX = mousePosition.x * 8; // 轻微水平平移
  const translateY = mousePosition.y * 8;

  return (
    <div className="flex flex-col items-center select-none pointer-events-none">
      <span className="text-white text-[10px] font-bold mb-2 px-2.5 py-0.5 bg-black/60 rounded-full backdrop-blur-md shadow-lg">
        {uiLabel}
      </span>
      
      {/* 3D 视差容器 */}
      <div 
        className="relative w-20 h-20 perspective-[800px]"
      >
        <div 
          ref={containerRef}
          className={`w-full h-full rounded-full border-[3px] ${borderColor} shadow-[0_10px_30px_rgba(0,0,0,0.5)] overflow-hidden transition-transform duration-75 ease-out`}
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
               className="w-full h-full object-cover scale-110" 
               onError={() => setImageLoadFailed(true)}
             />
          ) : (
             // 降级兜底图：如果没传URL，给一个带渐变色的几何占位
             <div className={`w-full h-full bg-gradient-to-br ${role === 'tutor' ? 'from-indigo-400 to-purple-600' : 'from-teal-400 to-green-600'} flex items-center justify-center`}>
               <span className="text-white font-bold text-2xl">{uiLabel.slice(0,1)}</span>
             </div>
          )}
          
          {/* 模拟全息反光层 */}
          <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent mix-blend-overlay"></div>
        </div>
      </div>
    </div>
  );
}