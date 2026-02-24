// 只需要填 1 个硅基流动的 API Key 即可！
const SK_KEY = 'sk-ceuivauwaibnzqstecufjgehuupsdevqimmfleygbqshfoph'; 
const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  knowledgeBase: string;
}

export const getAITutorQuestion = async ({ transcript, topic, language, personas, knowledgeBase }: AITutorRequest) => {
  if (SK_KEY.includes('在这里填入') || SK_KEY.length < 10) {
    console.error("🚨 缺少 API Key");
    return { questions: [] };
  }

  try {
    const personasStr = personas.join(', ');
    
    let kbPrompt = '';
    if (knowledgeBase.trim()) {
      kbPrompt = language === 'zh'
        ? `\n\n【专属教材限制】：请结合以下资料进行提问：\n"""\n${knowledgeBase.substring(0, 1500)}\n"""`
        : `\n\n[Knowledge Base]:\n"""\n${knowledgeBase.substring(0, 1500)}\n"""`;
    }

    const sysPrompt = language === 'zh'
      ? `你现在是“山河大学”虚拟课堂的场控中枢。当前课堂上激活的听众有：[${personasStr}]。
请根据老师刚才的讲解内容，分别以这些角色的身份和视角进行思考。

【角色行为指南】：
- xiaoshan（小山）：基础薄弱但渴望知识的乡村儿童。如果讲解抽象晦涩，请极其礼貌地请求老师用生活事物打个比方。如果讲得通俗，回复 "PERFECT"。
- lihua（李华）：逻辑严密的高三理科生。专注寻找讲解中的逻辑断层、未解释的前提或探讨极端边缘条件。如果推导完美，回复 "PERFECT"。
- liping（莉萍）：充满社会关怀的文科大学生。探讨该知识在真实社会中的落地价值或对普通人的帮助。如果极具启发，回复 "PERFECT"。

${kbPrompt}

【最高输出指令】：
你必须且只能输出一个合法的 JSON 数组。每个问题必须是一句完整的话，且少于30个字。
输出格式必须如下（不要有任何多余文字）：
[
  { "persona": "xiaoshan", "question": "老师，这个原理能用来解释水往低处流吗？" },
  { "persona": "lihua", "question": "PERFECT" }
]`
      : `You are the Virtual Classroom Engine. Active audiences: [${personasStr}]. Output a strictly valid JSON array containing responses from each active persona based on the [${topic}] explanation. 
xiaoshan asks basic analogies; lihua asks logical edge cases; liping asks social impact. Reply "PERFECT" if no question is needed. Max 30 words per question. Output ONLY JSON.`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SK_KEY.trim()}`
      },
      body: JSON.stringify({
        model: "deepseek-ai/DeepSeek-V3",
        temperature: 0.3,
        max_tokens: 600, // 🚨 扩大输出容量，防止3个人提问时 JSON 被截断
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: language === 'zh' ? `老师当前的讲解是："${transcript}"` : `Teacher's explanation: "${transcript}"` }
        ]
      })
    });

    if (!response.ok) return { questions: [] };

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    // 🚨 终极防暴走剥离引擎：精准提取第一对 [ 和 最后一个 ] 之间的所有内容
    const startIndex = content.indexOf('[');
    const endIndex = content.lastIndexOf(']');

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      const pureJsonString = content.substring(startIndex, endIndex + 1);
      
      try {
        const parsed = JSON.parse(pureJsonString);
        if (Array.isArray(parsed)) {
          // 过滤掉判定为完美（无需提问）的回答
          const validQuestions = parsed.filter(
            (item: any) => item.question && !item.question.includes('PERFECT') && item.question.length > 2
          );
          return { questions: validQuestions };
        }
      } catch (parseError) {
        console.error("🚨 强力提取后依然 JSON 解析失败:", parseError, pureJsonString);
      }
    } else {
      console.warn("🚨 AI 完全没有返回 JSON 数组:", content);
    }

    return { questions: [] };
  } catch (error) {
    console.error("🚨 网络或执行异常:", error);
    return { questions: [] }; 
  }
};