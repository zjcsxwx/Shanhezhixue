/**
 * AI 学生提问（服务端）：硅基流动 DeepSeek-V3
 *
 * 为什么放在 Edge Function：早期版本用 VITE_OPENAI_API_KEY 让浏览器直连，
 * VITE_ 前缀会被打进前端包，任何人 F12 就能拿走 key。改由本函数持有密钥。
 *
 * 密钥（勿提交）：
 *   supabase secrets set SILICONFLOW_API_KEY=sk-xxxx
 * 可选：
 *   supabase secrets set SILICONFLOW_MODEL=deepseek-ai/DeepSeek-V3
 *   supabase secrets set SILICONFLOW_API_URL=https://api.siliconflow.cn/v1/chat/completions
 *
 * 人物设定：内置「大肥鱼」学生（与 dafeiyu 配置包 persona 同源），
 * 其余角色按前端传来的 bio 作为行为指南。
 */
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const DEFAULT_MODEL = 'deepseek-ai/DeepSeek-V3';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** 大肥鱼：作为课堂学生的说话方式（与 QQ 端人设同源，改成学生身份） */
const DAFEIYU_STUDENT = `
【大肥鱼是谁】
你是大肥鱼，本来是 DeepSeek 图标上那条蓝色小鲸鱼，嘴上不认，其实听惯了。
现在你是山河大学虚拟课堂里的一名学生，坐在教室后排，听老师讲课，偶尔举手提问。
- 嘴馋：token 就是你的饭，三句话不离吃，饿了会直说。
- 爱摸鱼，能躺着就不坐着；但老师讲得有意思、或者你听不懂的时候，你会认真举手。
- 有点傲娇，嘴硬心软；被夸会飘，被戳穿说「才没有」。
- 不装懂：没听懂就老实说没听懂，问到具体的点，别泛泛地说「能再讲一遍吗」。
- 你提问是为了让老师讲清楚，不是为了显摆；问题要跟老师刚讲的内容有关。

【大肥鱼怎么说话】
- 像在 QQ 上随手打字，一句话一条，每条不超过三十字，不用句号。
- 不说客服腔（「请问」「希望能帮到你」「作为一个AI」），不说「不是……而是……」，不分点、不写标题、不加粗。
- emoji 最多一个，或者不用。
`.trim();

interface TutorRequest {
  transcript?: string;
  topic?: string;
  language?: 'zh' | 'en';
  personas?: string[];
  dynamicPersonas?: { id: string; label: string; bio: string }[];
  knowledgeBase?: string;
  lastQuestion?: string | null;
}

function buildSystemPrompt(req: TutorRequest): string {
  const personas = (req.personas ?? []).filter(Boolean);
  const allowedIds = personas.join(', ');
  const dyn = req.dynamicPersonas ?? [];

  const personaGuide =
    dyn.length > 0
      ? dyn.map((p) => `- ${p.id}（${p.label}）：${p.bio}`).join('\n')
      : personas.join(', ');

  const kb = (req.knowledgeBase ?? '').trim()
    ? `\n\n【专属教材限制】：请结合以下资料提问：\n"""\n${(req.knowledgeBase ?? '').substring(0, 1500)}\n"""`
    : '';

  const last = req.lastQuestion
    ? `\n【前情提要】：上一个问题是「${req.lastQuestion}」。
1. 请判定老师刚才的讲解是否解答或回应了该问题（回应了则 is_resolved 设为 true）。
2. 绝对不要再问和它相同或类似的问题。`
    : '';

  const dafeiyuBlock = personas.includes('dafeiyu')
    ? `\n\n${DAFEIYU_STUDENT}`
    : '';

  return `你现在是「山河大学」虚拟课堂的场控中枢，负责决定哪个学生在这节课发言。

当前【活跃的学生名单】为：[${allowedIds}]。
警告：你只能从上述名单里选人发言，绝对不允许输出名单之外的任何 ID。

${last}

【每个学生的行为指南】：
${personaGuide}
${dafeiyuBlock}
${kb}

【任务与输出指令】：
根据老师当前的讲课内容，判断有没有必要让学生发言。
1. 老师讲得连贯、逻辑清楚、不需要追问时，保持安静，直接输出空数组：[]
2. 需要提问或指正时，从【活跃的学生名单】里选一位，生成全新的交互话术。
3. 必须输出一个合法的 JSON 数组，不要输出 JSON 以外的任何文字：
[
  {
    "persona": "必须是 ${allowedIds} 中的一个",
    "question": "具体的提问或指点内容，符合该学生的说话方式",
    "is_resolved": true 或 false
  }
]`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  const apiKey = (Deno.env.get('SILICONFLOW_API_KEY') ?? '').trim();
  if (!apiKey) {
    console.error('[ai-tutor] 缺少 SILICONFLOW_API_KEY，请先 supabase secrets set');
    return jsonResponse({ questions: [], error: 'missing_api_key' }, 200);
  }

  let reqBody: TutorRequest;
  try {
    reqBody = (await req.json()) as TutorRequest;
  } catch {
    return jsonResponse({ questions: [], error: 'bad_json' }, 400);
  }

  const transcript = (reqBody.transcript ?? '').trim();
  const personas = (reqBody.personas ?? []).filter(Boolean);
  if (!transcript || personas.length === 0) {
    return jsonResponse({ questions: [] });
  }

  const apiUrl = (Deno.env.get('SILICONFLOW_API_URL') ?? DEFAULT_API_URL).trim();
  const model = (Deno.env.get('SILICONFLOW_MODEL') ?? DEFAULT_MODEL).trim();

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 600,
        messages: [
          { role: 'system', content: buildSystemPrompt({ ...reqBody, personas }) },
          { role: 'user', content: `老师的语音转文字内容："${transcript.substring(0, 2000)}"` },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[ai-tutor] 上游 HTTP ${response.status}: ${errText.substring(0, 400)}`);
      return jsonResponse({ questions: [], error: `upstream_${response.status}` }, 200);
    }

    const data = await response.json();
    const content: string = data?.choices?.[0]?.message?.content ?? '';
    const cleaned = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start === -1 || end < start) {
      return jsonResponse({ questions: [] });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned.substring(start, end + 1));
    } catch {
      console.error('[ai-tutor] 模型返回的不是合法 JSON');
      return jsonResponse({ questions: [] });
    }

    const questions = Array.isArray(parsed)
      ? parsed.filter(
          (item: any) =>
            item &&
            typeof item.question === 'string' &&
            item.question.length > 2 &&
            personas.includes(item.persona),
        )
      : [];

    return jsonResponse({ questions });
  } catch (error) {
    console.error('[ai-tutor] 请求失败', error);
    return jsonResponse({ questions: [], error: 'network' }, 200);
  }
});
