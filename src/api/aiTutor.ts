// 只需要填 1 个硅基流动的 API Key 即可！
const SK_KEY = 'sk-ceuivauwaibnzqstecufjgehuupsdevqimmfleygbqshfoph'; 
const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  knowledgeBase: string;
  lastQuestion?: string | null; // 🚨 新增：记录上一次提问，用于判定是否被解答
}

export const getAITutorQuestion = async ({ transcript, topic, language, personas, knowledgeBase, lastQuestion }: AITutorRequest) => {
  if (SK_KEY.includes('在这里填入') || SK_KEY.length < 10) return { questions: [] };

  try {
    const personasStr = personas.join(', ');
    let kbPrompt = knowledgeBase.trim() ? `\n\n【专属教材限制】：请结合以下资料提问：\n"""\n${knowledgeBase.substring(0, 1500)}\n"""` : '';

    // 🚨 核心逻辑升级：让 AI 判定老师的回答
    const sysPrompt = language === 'zh'
      ? `你现在是“山河大学”虚拟课堂的场控中枢。当前激活的听众：[${personasStr}]。
${lastQuestion ? `\n【前情提要】：上一个问题是 "${lastQuestion}"。请严格判定老师刚才的讲解内容，是否解答了该问题。` : ''}

【角色行为指南】：
- xiaoshan（小山）：基础薄弱。请求老师用生活事物打个比方。
- lihua（李华）：逻辑严密。专注寻找逻辑断层或极端边缘条件。
- liping（莉萍）：社会关怀。探讨该知识在真实社会中的落地价值。

${kbPrompt}

【最高输出指令】：
你必须输出一个合法的 JSON 数组。格式严格如下：
[
  { 
    "persona": "xiaoshan", 
    "question": "老师，这个能用来解释水流吗？", 
    "is_resolved": true或false // 🚨如果老师的讲解解答了上一个问题，设为true。若无前情提要或没解答，设为false。 
  }
]`
      : `You are the Virtual Classroom Engine. Active audiences: [${personasStr}]. 
      ${lastQuestion ? `Previous question was: "${lastQuestion}". Evaluate if the teacher answered it.` : ''}
      Output strictly a JSON array. 
      Format: [{"persona": "xiaoshan", "question": "...", "is_resolved": true/false}]`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SK_KEY.trim()}` },
      body: JSON.stringify({
        model: "deepseek-ai/DeepSeek-V3",
        temperature: 0.3,
        max_tokens: 600,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: language === 'zh' ? `老师当前的讲解是："${transcript}"` : `Teacher's explanation: "${transcript}"` }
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
          const validQuestions = parsed.filter((item: any) => item.question && item.question.length > 2);
          return { questions: validQuestions };
        }
      } catch (e) { console.error("JSON解析失败"); }
    }
    return { questions: [] };
  } catch (error) {
    return { questions: [] }; 
  }
};