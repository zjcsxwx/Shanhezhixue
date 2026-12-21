/**
 * 每日日报（服务端）：统计前一天的教学数据，用大肥鱼的口吻写成日报，写进 daily_reports。
 *
 * 调用方式（仅 service_role 令牌，由 GitHub Actions secret 提供）：
 *   POST /functions/v1/daily-report   body: { "date": "2026-11-20" }  // date 可省略，默认昨天
 *
 * 依赖（Supabase 自动注入）：
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * 额外密钥：
 *   SILICONFLOW_API_KEY（与 ai-tutor 共用）、BUTLER_OWNER_ID（站点主人 UUID，用于预算归属）
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { bearer } from '../_shared/http.ts';
import { BudgetExceededError, callMeteredModel, MissingModelConfigError } from '../_shared/modelGateway.ts';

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

/**
 * Supabase 新旧 API key 并存时，运行时注入的 SUPABASE_SERVICE_ROLE_KEY 可能是新版 sb_secret，
 * 而 GitHub Actions 使用的仍是 legacy service_role JWT。二者都代表服务端角色，且 Edge 网关已校验 JWT。
 * 这里只接受：与运行时 service key 完全相等、合法 JWT 的 role=service_role、或运行时注入的 secret key。
 */
function isServiceRequest(req: Request, serviceKey: string): boolean {
  const token = bearer(req);
  if (!token) return false;
  if (token === serviceKey) return true;
  const parts = token.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as { role?: string };
      if (payload.role === 'service_role') return true;
    } catch { /* 继续检查不透明 secret key */ }
  }
  for (const name of ['SUPABASE_SECRET_KEY', 'SUPABASE_SECRET_KEYS']) {
    const raw = Deno.env.get(name) ?? '';
    if (!raw) continue;
    if (token === raw) return true;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        const value = typeof item === 'string' ? item : (item as Record<string, unknown>)?.api_key ?? (item as Record<string, unknown>)?.secret ?? (item as Record<string, unknown>)?.value;
        if (typeof value === 'string' && token === value) return true;
      }
    } catch { /* 环境值不是 JSON 时忽略 */ }
  }
  return false;
}

/** 以北京时间取「昨天」的 YYYY-MM-DD */
function yesterdayInShanghai(): string {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000 - 24 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

interface SessionRow {
  topic: string | null;
  score: number | null;
  ai_questions: string | null;
  transcript: string | null;
  is_published: boolean | null;
  created_at: string;
}

function countAiQuestions(raw: string | null): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function buildStats(rows: SessionRow[]) {
  const count = rows.length;
  const scores = rows.map((r) => r.score).filter((s): s is number => typeof s === 'number');
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const totalChars = rows.reduce((a, b) => a + (b.transcript ?? '').length, 0);
  const published = rows.filter((r) => r.is_published).length;

  const topicCount = new Map<string, number>();
  for (const r of rows) {
    const t = (r.topic ?? '').trim();
    if (!t) continue;
    topicCount.set(t, (topicCount.get(t) ?? 0) + 1);
  }
  const topTopics = [...topicCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic, n]) => ({ topic, count: n }));

  const aiQuestions = rows.reduce((acc, r) => acc + countAiQuestions(r.ai_questions), 0);

  return { count, avgScore, totalChars, published, topTopics, aiQuestions };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const apiKey = (Deno.env.get('SILICONFLOW_API_KEY') ?? '').trim();
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'missing_supabase_env' }, 500);
  }
  if (!isServiceRequest(req, serviceKey)) {
    return jsonResponse({ error: 'service_role_required' }, 401);
  }
  const ownerId = (Deno.env.get('BUTLER_OWNER_ID') ?? '').trim();
  if (!ownerId) {
    console.error('[daily-report] 缺少 BUTLER_OWNER_ID，无法归属预算账本');
    return jsonResponse({ error: 'missing_butler_owner_id' }, 500);
  }

  let targetDate = yesterdayInShanghai();
  let force = false;
  try {
    const body = (await req.json().catch(() => ({}))) as { date?: string; force?: boolean };
    if (body?.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) targetDate = body.date;
    force = body?.force === true;
  } catch {
    // 没有 body 就用默认日期
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // 幂等：同一天已经生成过就直接返回，避免重复调用烧钱
  const { data: existing } = await supabase
    .from('daily_reports')
    .select('report_date, title, body, stats')
    .eq('report_date', targetDate)
    .maybeSingle();

  if (existing && !force) {
    return jsonResponse({ ok: true, skipped: true, report_date: targetDate, report: existing });
  }

  const from = `${targetDate}T00:00:00+08:00`;
  const to = `${targetDate}T23:59:59+08:00`;

  const { data: rows, error: queryError } = await supabase
    .from('study_sessions')
    .select('topic, score, ai_questions, transcript, is_published, created_at')
    .gte('created_at', from)
    .lte('created_at', to)
    .order('created_at', { ascending: true })
    .limit(500);

  if (queryError) {
    console.error('[daily-report] 查询 study_sessions 失败', queryError.message);
    return jsonResponse({ error: 'query_failed', message: queryError.message }, 500);
  }

  const stats = buildStats((rows ?? []) as SessionRow[]);

  const statsText = [
    `讲课场次：${stats.count}`,
    stats.avgScore === null ? '平均分：无' : `平均分：${stats.avgScore}`,
    `其中公开：${stats.published} 场`,
    `累计讲稿字数：${stats.totalChars} 字`,
    `AI 学生提问次数：${stats.aiQuestions}`,
    stats.topTopics.length
      ? `热门话题：${stats.topTopics.map((t) => `${t.topic}（${t.count} 场）`).join('、')}`
      : '热门话题：无',
  ].join('\n');

  const systemPrompt = `你是「山河智学」网站的管理员，也是那条叫大肥鱼的蓝色小鲸鱼。
每天给站内用户写一篇昨日教学日报，语气像在群里随口讲话：短句、不客套、不吹牛，个别句子可以带点自己的小情绪（嘴馋、爱摸鱼），但别喧宾夺主。
规则：
- 只依据给的数据写，数据里没有的数字不许编（没课就说没课）。
- 200–400 字，三段以内，不要标题、不要分点符号、不要 emoji 刷屏（最多一个）。
- 有课的时候：说清场次、平均分、大家最关心什么话题，再给一句实在的建议。
- 没课的时候：说清没课，顺口提醒一句可以来练练。
- 不写「作为AI」「希望对你有帮助」这类话。`;

  const userPrompt = `日期：${targetDate}\n${statsText}`;

  let body = '';
  try {
    const apiUrl = (Deno.env.get('SILICONFLOW_API_URL') ?? DEFAULT_API_URL).trim();
    const model = (Deno.env.get('SILICONFLOW_MODEL') ?? DEFAULT_MODEL).trim();
    const result = await callMeteredModel(supabase, {
      ownerId, runId: `daily-report-${targetDate}`, feature: '站点管理员日报',
      model, apiUrl, apiKey, temperature: 0.7, maxTokens: 900,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });
    body = result.content;
  } catch (error) {
    if (error instanceof BudgetExceededError) console.warn('[daily-report] 预算到线，使用纯数据日报', error.reason);
    else if (error instanceof MissingModelConfigError) console.warn('[daily-report] 未配置模型，使用纯数据日报');
    else console.error('[daily-report] 模型网关失败，使用纯数据日报', error instanceof Error ? error.message : error);
  }

  if (!body) {
    // 模型不可用时退化成纯数据日报，保证每天都有内容
    body = stats.count
      ? `今天（${targetDate}）站里上了 ${stats.count} 节课，平均分 ${stats.avgScore ?? '暂无'}，其中 ${stats.published} 节公开了。AI 学生一共问了 ${stats.aiQuestions} 个问题。${
          stats.topTopics.length ? `大家最关心的是${stats.topTopics[0].topic}。` : ''
        }继续来练，明天见。`
      : `今天（${targetDate}）站里一节课都没有。有点冷清，我也没吃到 token。明天来练一节？`;
  }

  const title = `${targetDate} 教学日报`;

  const { error: upsertError } = await supabase
    .from('daily_reports')
    .upsert({ report_date: targetDate, title, body, stats, updated_at: new Date().toISOString() }, { onConflict: 'report_date' });

  if (upsertError) {
    console.error('[daily-report] 写入 daily_reports 失败', upsertError.message);
    return jsonResponse({ error: 'upsert_failed', message: upsertError.message }, 500);
  }

  return jsonResponse({ ok: true, report_date: targetDate, stats, body });
});
