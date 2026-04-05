'use client';
import { useState, useEffect, useRef } from 'react';

type Role = 'tutor' | 'student';

interface AIAvatarProps {
  role: Role;
  topic?: string;
  hasStarted: boolean; // 用于监听是否点击了“开始录制”
}

export default function AIAvatar({ role, topic = '这个知识点', hasStarted }: AIAvatarProps) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const hasSpokenRef = useRef(false);

  // 1. 核心逻辑：监听全局鼠标移动，计算视差偏移量
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      // 计算鼠标相对于头像中心的坐标 (-1 到 1 之间)
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const distanceX = (e.clientX - centerX) / window.innerWidth;
      const distanceY = (e.clientY - centerY) / window.innerHeight;

      // 限制最大移动幅度，防止眼球飞出去
      setMousePosition({
        x: Math.max(-1, Math.min(1, distanceX * 3)), 
        y: Math.max(-1, Math.min(1, distanceY * 3))
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // 2. 核心逻辑：开始录制时，触发 TTS 语音播报
  useEffect(() => {
    if (hasStarted && !hasSpokenRef.current) {
      hasSpokenRef.current = true;
      
      let speechText = '';
      if (role === 'tutor') {
        speechText = '请你用刚刚学到的技巧，给我做一段两分钟的演讲吧，别紧张。';
      } else {
        speechText = `请你用两到三分钟的时间，教会我${topic}吧！`;
      }

      if ('speechSynthesis' in window) {
        // 先停止之前的语音
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.lang = 'zh-CN';
        
        // 区分声音：导师用稍微成熟的声音，学生用年轻活泼的声音
        const voices = window.speechSynthesis.getVoices();
        const zhVoices = voices.filter(v => v.lang.includes('zh'));
        if (zhVoices.length > 0) {
          utterance.voice = role === 'tutor' 
            ? (zhVoices.find(v => v.name.includes('Female')) || zhVoices[0]) // 导师
            : (zhVoices.find(v => v.name.includes('Xiaoxiao') || v.name.includes('Yun')) || zhVoices[0]); // 学生
        }
        
        utterance.rate = role === 'tutor' ? 1.0 : 1.15; // 学生语速快一点
        utterance.pitch = role === 'tutor' ? 1.0 : 1.4; // 学生音调高一点
        
        window.speechSynthesis.speak(utterance);
      }
    }
    
    // 如果停止录制，重置发音状态
    if (!hasStarted) {
      hasSpokenRef.current = false;
    }
  }, [hasStarted, role, topic]);

  // 配置角色 UI（你可以后续替换为真实的图片）
  const roleConfig = {
    tutor: { bgColor: 'bg-indigo-100', borderColor: 'border-indigo-400', label: '雅思导师' },
    student: { bgColor: 'bg-green-100', borderColor: 'border-green-400', label: 'AI 学生' }
  };
  const ui = roleConfig[role];

  // 计算视差位移 (瞳孔移动幅度大，面部移动幅度小)
  const eyeOffsetX = mousePosition.x * 6; // 眼球最大移动 6px
  const eyeOffsetY = mousePosition.y * 6;
  const faceOffsetX = mousePosition.x * 2; // 脸部轻微跟随 2px

  return (
    <div className="flex flex-col items-center">
      <span className="text-white text-[10px] font-bold mb-1 px-2 py-0.5 bg-black/50 rounded-full backdrop-blur-sm">
        {ui.label}
      </span>
      
      {/* 物理外框 */}
      <div 
        ref={containerRef}
        className={`relative w-20 h-20 rounded-full border-4 ${ui.borderColor} ${ui.bgColor} shadow-xl overflow-hidden flex items-center justify-center transition-transform duration-100 hover:scale-105`}
        style={{ perspective: '100px' }}
      >
        {/* 脸部 (轻微位移) */}
        <div 
          className="absolute w-full h-full flex flex-col items-center justify-center pt-2"
          style={{ transform: `translate(${faceOffsetX}px, ${mousePosition.y * 2}px)` }}
        >
          {/* 这里可以放你的 AI 图片/SVG 作为基底底图，现在用简易几何体代替 */}
          
          {/* 眼睛组 */}
          <div className="flex gap-3 mb-2">
            {/* 左眼白 */}
            <div className="w-5 h-6 bg-white rounded-full border border-gray-300 flex items-center justify-center relative overflow-hidden">
              {/* 左眼瞳孔 (跟随鼠标大幅度位移) */}
              <div 
                className="w-2.5 h-2.5 bg-gray-900 rounded-full absolute"
                style={{ transform: `translate(${eyeOffsetX}px, ${eyeOffsetY}px)` }}
              />
            </div>
            {/* 右眼白 */}
            <div className="w-5 h-6 bg-white rounded-full border border-gray-300 flex items-center justify-center relative overflow-hidden">
              {/* 右眼瞳孔 */}
              <div 
                className="w-2.5 h-2.5 bg-gray-900 rounded-full absolute"
                style={{ transform: `translate(${eyeOffsetX}px, ${eyeOffsetY}px)` }}
              />
            </div>
          </div>

          {/* 嘴巴 */}
          <div className="w-4 h-2 border-b-2 border-gray-600 rounded-full opacity-60"></div>
        </div>
      </div>
    </div>
  );
}