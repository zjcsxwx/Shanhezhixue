type AIEnv = {
  VITE_SILICONFLOW_API_KEY?: string;
  SILICONFLOW_API_KEY?: string;
  VITE_OPENAI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  VITE_SILICONFLOW_API_URL?: string;
  SILICONFLOW_API_URL?: string;
  VITE_SILICONFLOW_MODEL?: string;
  SILICONFLOW_MODEL?: string;
};

const ENV: AIEnv = ((import.meta as unknown as { env?: AIEnv }).env) || {};

/**
 * 兼容历史变量名：早期版本把 Key 硬编码在代码里，后来改成 VITE_SILICONFLOW_API_KEY，
 * 但 .env 里可能仍叫 VITE_OPENAI_API_KEY。这里按 硅基流动 → OpenAI 别名 的顺序兜底，
 * 避免「改名之后静默不提问」。
 */
const SK_KEY = (
  ENV.VITE_SILICONFLOW_API_KEY ||
  ENV.SILICONFLOW_API_KEY ||
  ENV.VITE_OPENAI_API_KEY ||
  ENV.OPENAI_API_KEY ||
  ''
).trim();

const API_URL =
  ENV.VITE_SILICONFLOW_API_URL || ENV.SILICONFLOW_API_URL || 'https://api.siliconflow.cn/v1/chat/completions';

const MODEL = ENV.VITE_SILICONFLOW_MODEL || ENV.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V3';

/** 供录制舱启动前提示：没有可用 Key 时 AI 学生一定不会提问 */
export const isAIConfigured = () => SK_KEY.length >= 10 && !SK_KEY.includes('在这里填入');

interface AITutorRequest {
  transcript: string;
  topic: string;
  language: 'zh' | 'en';
  personas: string[];
  dynamicPersonas?: { id: string; label: string; bio: string }[]; 
  knowledgeBase: string;
  lastQuestion?: string | null; 
}

export const getAITutorQuestion = async ({ transcript, topic, language, personas, dynamicPersonas, knowledgeBase, lastQuestion }: AITutorRequest) => {
  // 🚨 诊断点 1: 拦截未配置或错误的 API Key
  if (!SK_KEY) {
    console.error("【山河智学提示】：未读取到任何 AI Key。请在项目根目录 .env 配置 VITE_SILICONFLOW_API_KEY（兼容 VITE_OPENAI_API_KEY / SILICONFLOW_API_KEY），改完需重启 npm run dev。");
    return { questions: [] };
  }
  if (!isAIConfigured()) {
    console.error("【山河智学提示】：您的 API Key 似乎是占位符或长度异常，请配置真实的硅基流动密钥。");
    return { questions: [] };
  }

  try {
    if (!personas || personas.length === 0) return { questions: [] };

    const personasPromptStr = dynamicPersonas && dynamicPersonas.length > 0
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

    console.log("【山河智学】：语音触发成功，正在请求 DeepSeek-V3 大模型提问机制...");

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SK_KEY.trim()}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        max_tokens: 600,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: `用户的语音转文字内容："${transcript}"` }
        ]
      })
    });

    // 🚨 诊断点 2: 拦截并打印非 200 的接口报错（例如 402 欠费、401 密钥失效）
    if (!response.ok) {
      const errText = await response.text();
      console.error(`【山河智学接口异常】：HTTP 状态码 ${response.status}。错误信息:`, errText);
      if (response.status === 402) {
        console.error("🚨 【重要提示】：您的硅基流动（SiliconFlow）账户额度已用尽，请登录后台充值。");
      }
      if (response.status === 401 || response.status === 403) {
        console.error("🚨 【重要提示】：API Key 无效或无权访问该模型，请到硅基流动控制台重新生成密钥并更新 .env。");
      }
      return { questions: [] };
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    // 🚨 核心修复：用正则表达式切除 DeepSeek-V3 的内心思考过程标签，杜绝中括号污染
    let cleanContent = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

    const startIndex = cleanContent.indexOf('[');
    const endIndex = cleanContent.lastIndexOf(']');

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      const pureJsonString = cleanContent.substring(startIndex, endIndex + 1);
      try {
        const parsed = JSON.parse(pureJsonString);
        if (Array.isArray(parsed)) {
          const validQuestions = parsed.filter((item: any) => item.question && item.question.length > 2 && personas.includes(item.persona));
          console.log("【山河智学解析成功】：成功生成互动问题：", validQuestions);
          return { questions: validQuestions };
        }
      } catch (e) {
        console.error("【山河智学解析捕获】：发现非法 JSON，无法解析。洗净后的文本为:", pureJsonString, "原始大模型返回为:", content);
      }
    }
    return { questions: [] };
  } catch (error) {
    console.error("【山河智学底层断联】：未知网络错误或异常崩溃", error);
    return { questions: [] }; 
  }
};