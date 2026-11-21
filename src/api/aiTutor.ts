import { supabase } from '../lib/supabase';

type AIEnv = {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
};

const ENV: AIEnv = ((import.meta as unknown as { env?: AIEnv }).env) || {};

/**
 * 课堂 AI 学生提问。密钥与提示词都在服务端（Supabase Edge Function `ai-tutor`），
 * 前端不再持有任何模型 API Key：早期版本用 VITE_OPENAI_API_KEY 直连硅基流动，
 * VITE_ 前缀的变量会被打进前端包，谁都能拿走刷额度，已改为经服务端转发。
 *
 * 部署：supabase functions deploy ai-tutor
 * 密钥：supabase secrets set SILICONFLOW_API_KEY=sk-xxxx
 */
export interface AITutorQuestion {
  persona: string;
  question: string;
  is_resolved?: boolean;
}

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  dynamicPersonas?: { id: string; label: string; bio: string }[];
  knowledgeBase: string;
  lastQuestion?: string | null;
}

/** 供录制舱启动前提示：Supabase 没配好时，AI 学生一定不会提问 */
export const isAIConfigured = () => Boolean(ENV.VITE_SUPABASE_URL && ENV.VITE_SUPABASE_ANON_KEY);

export const getAITutorQuestion = async (
  req: AITutorRequest,
): Promise<{ questions: AITutorQuestion[] }> => {
  if (!isAIConfigured()) {
    console.error('【山河智学提示】：没有读取到 Supabase 配置（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY），AI 学生不会提问。');
    return { questions: [] };
  }
  if (!req.personas || req.personas.length === 0) {
    return { questions: [] };
  }

  try {
    const { data, error } = await supabase.functions.invoke('ai-tutor', {
      body: {
        transcript: req.transcript,
        topic: req.topic,
        language: req.language,
        personas: req.personas,
        dynamicPersonas: req.dynamicPersonas,
        knowledgeBase: req.knowledgeBase,
        lastQuestion: req.lastQuestion,
      },
    });

    if (error) {
      console.error('【山河智学接口异常】：ai-tutor 调用失败。', error);
      return { questions: [] };
    }

    const questions = Array.isArray(data?.questions) ? (data.questions as AITutorQuestion[]) : [];
    return { questions };
  } catch (error) {
    console.error('【山河智学底层断联】：ai-tutor 网络异常', error);
    return { questions: [] };
  }
};
