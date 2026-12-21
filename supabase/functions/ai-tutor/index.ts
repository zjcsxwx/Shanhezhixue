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
 *
 * 计量：模型调用统一经 _shared/modelGateway.ts，课堂提问也进入主人预算账本。
 * 需要 Supabase secrets：SILICONFLOW_API_KEY；若使用匿名访客，还需 BUTLER_OWNER_ID。
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { BudgetExceededError, callMeteredModel, MissingModelConfigError, UpstreamModelError } from '../_shared/modelGateway.ts';
import { buildClassroomPersona, type PromptMemory, type PromptSignal } from '../_shared/dafeiyuPersona.ts';
import { buildCorpusContext, selectCorpusExcerpts } from '../_shared/corpusRecall.ts';
import { selectRelevantMemories } from '../_shared/memoryRecall.ts';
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

interface TutorRequest {
  transcript?: string;
  topic?: string;
  language?: 'zh' | 'en';
  personas?: string[];
  dynamicPersonas?: { id: string; label: string; bio: string }[];
  knowledgeBase?: string;
  lastQuestion?: string | null;
}

function buildSystemPrompt(req: TutorRequest, dafeiyuContext: { persona?: unknown; goal?: string; memories?: PromptMemory[]; signals?: PromptSignal[]; corpusContext?: string } = {}): string {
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
    ? `\n\n${buildClassroomPersona(dafeiyuContext)}${dafeiyuContext.corpusContext ?? ''}`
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
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    console.error('[ai-tutor] 缺少 Supabase 服务端环境，无法计量课堂模型调用');
    return jsonResponse({ questions: [], error: 'missing_supabase_env' }, 200);
  }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  let ownerId = (Deno.env.get('BUTLER_OWNER_ID') ?? '').trim();
  const auth = req.headers.get('Authorization') ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const { data } = await admin.auth.getUser(auth.slice(7).trim());
    if (data?.user?.id) ownerId = data.user.id;
  }
  if (!ownerId) {
    // 课堂调用必须有预算归属；匿名调用需由部署者配置 BUTLER_OWNER_ID，默认不为匿名流量烧额度。
    return jsonResponse({ questions: [], error: 'owner_not_resolved' }, 200);
  }

  let dafeiyuContext: { persona?: unknown; goal?: string; memories?: PromptMemory[]; signals?: PromptSignal[]; corpusContext?: string } = {};
  if (personas.includes('dafeiyu')) {
    const [{ data: settings }, { data: memories }, { data: signals }, { data: corpusDocs }] = await Promise.all([
      admin.from('butler_settings').select('persona,goal').eq('owner_id', ownerId).maybeSingle(),
      admin.from('butler_memories').select('id,type,label,detail,locked,confidence,updated_at').eq('owner_id', ownerId).order('updated_at', { ascending: false }).limit(80),
      admin.from('butler_profile_signals').select('kind,label,detail,confidence,confirmed,updated_at').eq('owner_id', ownerId).in('kind', ['feedback','friction','format','thinking','value']).order('confirmed', { ascending: false }).order('updated_at', { ascending: false }).limit(8),
      admin.from('butler_corpus_documents').select('id,title,kind,tags,content,status,layer').eq('owner_id', ownerId).eq('status', 'active').order('updated_at', { ascending: false }).limit(120),
    ]);
    const recallQuery = `${transcript} ${reqBody.topic ?? ''}`; const recalledMemory = selectRelevantMemories(recallQuery, memories ?? [], 8);
    const recalledIds = recalledMemory.map((m: any) => m.id).filter(Boolean); if (recalledIds.length) await admin.from('butler_memories').update({ last_recalled_at: new Date().toISOString() }).eq('owner_id', ownerId).in('id', recalledIds);
    dafeiyuContext = { persona: settings?.persona, goal: settings?.goal?.title, memories: recalledMemory, signals: signals ?? [], corpusContext: buildCorpusContext(selectCorpusExcerpts(recallQuery, corpusDocs ?? [], 2)) };
  }

  try {
    const result = await callMeteredModel(admin, {
      ownerId,
      runId: `ai-tutor-${crypto.randomUUID()}`,
      feature: '课堂 AI 学生',
      model, apiUrl, apiKey, temperature: 0.4, maxTokens: 600,
      messages: [
        { role: 'system', content: buildSystemPrompt({ ...reqBody, personas }, dafeiyuContext) },
        { role: 'user', content: `老师的语音转文字内容："${transcript.substring(0, 2000)}"` },
      ],
    });
    const cleaned = result.content;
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
    if (error instanceof BudgetExceededError) {
      console.warn('[ai-tutor] 预算已到线，保持安静', error.reason);
      return jsonResponse({ questions: [], error: 'budget_exceeded' }, 200);
    }
    if (error instanceof MissingModelConfigError) {
      console.error('[ai-tutor] 缺少 SILICONFLOW_API_KEY');
      return jsonResponse({ questions: [], error: 'missing_api_key' }, 200);
    }
    if (error instanceof UpstreamModelError) {
      console.error(`[ai-tutor] 模型上游失败 HTTP ${error.status}；已由预算账本记录`);
      return jsonResponse({ questions: [], error: `upstream_${error.status}` }, 200);
    }
    console.error('[ai-tutor] 请求失败', error);
    return jsonResponse({ questions: [], error: 'model_gateway_failed' }, 200);
  }
});
