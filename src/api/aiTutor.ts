// 🚨 安全提示：把你真实的 API Key 直接写在代码里有泄漏风险，建议未来移到 .env 文件中。
const SK_KEY = 'sk-ceuivauwaibnzqstecufjgehuupsdevqimmfleygbqshfoph'; 
const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  knowledgeBase: string;
  lastQuestion?: string | null; 
}

export const getAITutorQuestion = async ({ transcript, topic, language, personas, knowledgeBase, lastQuestion }: AITutorRequest) => {
  if (SK_KEY.includes('在这里填入') || SK_KEY.length < 10) return { questions: [] };

  try {
    // 如果前端没有勾选任何人，直接返回空，避免浪费 Token
    if (!personas || personas.length === 0) return { questions: [] };

    const personasStr = personas.join(', ');
    let kbPrompt = knowledgeBase.trim() ? `\n\n【专属教材限制】：请结合以下资料提问：\n"""\n${knowledgeBase.substring(0, 1500)}\n"""` : '';

    // 🚨 核心逻辑升级：清除误导性示例，增加强力逻辑约束
    const sysPrompt = language === 'zh'
      ? `你现在是“山河大学”虚拟课堂的场控中枢。
当前【活跃的听众名单】为：[${personasStr}]。
**警告：你只能从上述名单中选择学生提问！绝对不允许输出名单之外的角色！**

${lastQuestion ? `【前情提要】：上一个问题是 "${lastQuestion}"。
1. 请严格判定老师刚才的讲解内容，是否解答了该问题（解答了则 is_resolved 设为 true）。
2. 绝对不要再问和 "${lastQuestion}" 相同或类似的问题！` : ''}

【角色行为指南】：
- xiaoshan（小山）：基础薄弱。喜欢请求老师用生活事物（但不限于水流）打个比方。
- lihua（李华）：逻辑严密。专注寻找逻辑断层或极端边缘条件。
- liping（莉萍）：社会关怀。探讨该知识在真实社会中的落地价值。

${kbPrompt}

【任务与输出指令】：
根据老师当前的讲解内容，思考是否有必要提问。
1. 如果老师讲解连贯、逻辑清晰且没有疑问，请保持安静，直接输出空数组：[]
2. 如果必须要提问，请选择【活跃名单】中的一位，生成一个全新的问题。
3. 必须输出一个合法的 JSON 数组，不要包裹 Markdown 标记（如 \`\`\`json ）。格式如下：
[
  { 
    "persona": "必须是 ${personasStr} 中的一个", 
    "question": "在这里填入具体的新问题内容...", 
    "is_resolved": true或false 
  }
]`
      : `You are the Virtual Classroom Engine. Active audiences: [${personasStr}]. 
WARNING: You MUST ONLY select personas from the active audiences list!

${lastQuestion ? `Previous question was: "${lastQuestion}". 
1. Evaluate if the teacher answered it (set is_resolved to true if yes).
2. DO NOT ask the same or similar question again!` : ''}

Output strictly a JSON array. If the teacher's explanation is clear, output an empty array: [].
Format example: [{"persona": "valid_persona_id", "question": "new specific question...", "is_resolved": true/false}]`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SK_KEY.trim()}` },
      body: JSON.stringify({
        model: "deepseek-ai/DeepSeek-V3", // SiliconFlow 的 DeepSeek 模型
        temperature: 0.4, // 稍微提高一点温度，0.3太死板，0.4能让问题更多样化
        max_tokens: 600,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: language === 'zh' ? `老师当前的讲解是："${transcript}"` : `Teacher's explanation: "${transcript}"` }
        ]
      })
    });

    if (!response.ok) {
      console.error("API 请求失败:", response.status);
      return { questions: [] };
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    // 强力解析 JSON，剥离大模型可能带上的 markdown 后缀
    const startIndex = content.indexOf('[');
    const endIndex = content.lastIndexOf(']');

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      const pureJsonString = content.substring(startIndex, endIndex + 1);
      try {
        const parsed = JSON.parse(pureJsonString);
        if (Array.isArray(parsed)) {
          // 过滤掉无效数据，确保问题有实际内容
          const validQuestions = parsed.filter((item: any) => 
            item.question && 
            item.question.length > 2 &&
            personas.includes(item.persona) // 再次强制拦截：如果后端发癫给了没勾选的人，直接丢弃
          );
          return { questions: validQuestions };
        }
      } catch (e) { 
        console.error("JSON解析失败:", content); 
      }
    }
    return { questions: [] };
  } catch (error) {
    console.error("调用大模型出错:", error);
    return { questions: [] }; 
  }
};