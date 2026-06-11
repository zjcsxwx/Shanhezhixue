const SK_KEY = ((import.meta as ImportMeta & { env?: { VITE_SILICONFLOW_API_KEY?: string } }).env
  ?.VITE_SILICONFLOW_API_KEY || '') as string;
const API_URL =
  (import.meta as ImportMeta & { env?: { VITE_SILICONFLOW_API_URL?: string } }).env?.VITE_SILICONFLOW_API_URL ||
  'https://api.siliconflow.cn/v1/chat/completions';

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  dynamicPersonas?: { id: string, label: string, bio: string }[]; // 🚨 接收前端传入的定制提示词
  knowledgeBase: string;
  lastQuestion?: string | null; 
}

export const getAITutorQuestion = async ({ transcript, topic, language, personas, dynamicPersonas, knowledgeBase, lastQuestion }: AITutorRequest) => {
  if (!SK_KEY || SK_KEY.includes('在这里填入') || SK_KEY.length < 10) return { questions: [] };

  try {
    if (!personas || personas.length === 0) return { questions: [] };

    // 🚨 动态构建人设 Prompt，让自定义学生和雅思导师的人设生效
    const personasPromptStr = dynamicPersonas 
      ? dynamicPersonas.map(p => `- ${p.id} (${p.label})：${p.bio}`).join('\n')
      : personas.join(', ');
      
    const allowedIds = personas.join(', ');
    let kbPrompt = knowledgeBase.trim() ? `\n\n【专属教材限制】：请结合以下资料提问：\n"""\n${knowledgeBase.substring(0, 1500)}\n"""` : '';

    const sysPrompt = `你现在是“山河大学”虚拟课堂的场控中枢。
当前【活跃的听众/导师名单】为：[${allowedIds}]。
**警告：你只能从上述名单中选择角色发言！绝对不允许输出名单之外的任何 ID！**

${lastQuestion ? `【前情提要】：上一个问题是 "${lastQuestion}"。
1. 请严格判定老师刚才的讲解内容，是否解答或回应了该问题（回应了则 is_resolved 设为 true）。
2. 绝对不要再问和 "${lastQuestion}" 相同或类似的问题！` : ''}

【当前活跃角色的行为指南/提示词】：
${personasPromptStr}

${kbPrompt}

【任务与输出指令】：
根据用户当前的语音记录内容，思考是否有必要发言或打断。
1. 如果用户发言连贯、逻辑清晰，不需要追问，请保持安静，直接输出空数组：[]
2. 如果必须要提问/指点，请选择【活跃名单】中的一位，生成全新的交互话术。
3. 必须输出一个合法的 JSON 数组。格式如下：
[
  { 
    "persona": "必须是 ${allowedIds} 中的一个", 
    "question": "在这里填入具体的提问或指点内容（注意语言应当符合角色人设）...", 
    "is_resolved": true或false 
  }
]`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SK_KEY.trim()}` },
      body: JSON.stringify({
        model: "deepseek-ai/DeepSeek-V3", 
        temperature: 0.4, 
        max_tokens: 600,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: `用户的语音转文字内容："${transcript}"` }
        ]
      })
    });

    if (!response.ok) return { questions: [] };
    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    const startIndex = content.indexOf('[');
    const endIndex = content.lastIndexOf(']');

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      const pureJsonString = content.substring(startIndex, endIndex + 1);
      try {
        const parsed = JSON.parse(pureJsonString);
        if (Array.isArray(parsed)) {
          const validQuestions = parsed.filter((item: any) => item.question && item.question.length > 2 && personas.includes(item.persona));
          return { questions: validQuestions };
        }
      } catch (e) { }
    }
    return { questions: [] };
  } catch (error) {
    return { questions: [] }; 
  }
};