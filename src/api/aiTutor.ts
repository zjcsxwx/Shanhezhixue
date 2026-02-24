// 1. 确保这里依然是你硅基流动的 API Key
const SK_KEY = 'sk-ceuivauwaibnzqstecufjgehuupsdevqimmfleygbqshfoph'; 
const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  persona: 'strict' | 'curious' | 'challenger'; // 新增：AI人设
  knowledgeBase: string; // 新增：专属知识库
}

export const getAITutorQuestion = async ({ transcript, topic, language, persona, knowledgeBase }: AITutorRequest) => {
  if (SK_KEY.includes('在这里填入') || SK_KEY.length < 10) {
    console.error("🚨 缺少 API Key！");
    return { question: null };
  }

  try {
    // 1. 构建人设引擎 Prompt
    let personaPrompt = '';
    if (persona === 'strict') {
      personaPrompt = language === 'zh'
        ? `你是一名严苛且一丝不苟的大学教授，正在听学生讲解【${topic}】。如果逻辑完美回复"PERFECT"，否则提出一个极其简短、直击要害的纠错问题。`
        : `You are a strict, meticulous professor listening to a student explain [${topic}]. If perfect reply "PERFECT", else ask a sharp, short correcting question.`;
    } else if (persona === 'curious') {
      personaPrompt = language === 'zh'
        ? `你是一名非常好奇的初学者小白，正在听老师讲解【${topic}】。如果你听懂了回复"PERFECT"。如果太抽象，提出一个非常基础、简短的问题（比如要求举个生活中的例子）。`
        : `You are a curious beginner learning about [${topic}]. If understood reply "PERFECT", else ask a very basic, short question asking for a real-world example.`;
    } else {
      personaPrompt = language === 'zh'
        ? `你是一个喜欢抬杠、极度挑剔的辩论刺客。如果你找不出任何破绽，极不情愿地回复"PERFECT"。否则提出一个刁钻、极其简短的反问来挑战讲授者的逻辑。`
        : `You are an aggressive, critical debater. If absolutely no flaws, reply "PERFECT", else ask a tricky, short challenging question to test the logic.`;
    }

    // 2. 构建知识库限制 Prompt (RAG 核心)
    let kbPrompt = '';
    if (knowledgeBase.trim()) {
      kbPrompt = language === 'zh'
        ? `\n\n【最高指令：你的判断和提问必须严格基于以下提供的知识库资料。严禁脱离资料自由发挥或捏造事实】：\n"""\n${knowledgeBase.substring(0, 2000)}\n"""`
        : `\n\n[SUPREME DIRECTIVE: Your evaluation MUST be strictly based on the following Knowledge Base. DO NOT hallucinate]:\n"""\n${knowledgeBase.substring(0, 2000)}\n"""`;
    }

    const sysPrompt = `${personaPrompt}${kbPrompt}\n\n规则约束：你的追问必须小于20个汉字/15 words。绝对不要包含任何问候语、解释或提示词本身。直接输出结果。`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SK_KEY.trim()}`
      },
      body: JSON.stringify({
        model: "deepseek-ai/DeepSeek-V3",
        temperature: persona === 'curious' ? 0.4 : 0.1, // 小白人设稍微活泼一点
        max_tokens: 50,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: language === 'zh' ? `学生讲解内容："${transcript}"` : `Student's explanation: "${transcript}"` }
        ]
      })
    });

    if (!response.ok) {
      return { question: null };
    }

    const data = await response.json();
    let question = data.choices[0].message.content.trim();

    if (question.startsWith('"') && question.endsWith('"')) {
      question = question.substring(1, question.length - 1);
    }

    if (
      question.includes('PERFECT') || 
      question.includes('你是一名') || 
      question.includes('You are') ||
      question.length > 80 
    ) {
      return { question: null };
    }

    return { question };
  } catch (error) {
    return { question: null }; 
  }
};