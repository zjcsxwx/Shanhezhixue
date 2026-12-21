/**
 * 大肥鱼统一模型网关。
 * 所有云端模型调用先原子预留预算，再请求上游，最后按实际 usage 结算。
 * 前端、本机节点与其他 Edge Function 均不得绕过本模块直接消耗模型额度。
 */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const DEFAULT_SILICONFLOW_URL = 'https://api.siliconflow.cn/v1/chat/completions';
export const DEFAULT_SILICONFLOW_MODEL = 'deepseek-ai/DeepSeek-V3';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface MeteredCallInput {
  ownerId: string;
  runId: string;
  feature: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  model?: string;
  apiUrl?: string;
  apiKey?: string;
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface MeteredUsage {
  promptTokens: number;
  completionTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

export interface MeteredResult {
  content: string;
  usage: MeteredUsage;
  model: string;
  ledgerId: number;
  finishReason: string | null;
}

export class BudgetExceededError extends Error {
  readonly code = 'BUDGET_EXCEEDED';
  readonly reason: string;
  constructor(reason = 'budget_unavailable') {
    super(`大肥鱼预算不足，已停止本次模型调用：${reason}`);
    this.reason = reason;
  }
}

export class MissingModelConfigError extends Error {
  constructor() {
    super('缺少 SILICONFLOW_API_KEY，模型网关未配置');
  }
}

export class UpstreamModelError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`MODEL_UPSTREAM_${status}`);
    this.name = 'UpstreamModelError';
    this.status = status;
  }
}

export function stripThink(content: string): string {
  return String(content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/** 保守估算输入 token：中文等 CJK 每字约 1 token，其余字符约 1/3 token。 */
export function estimateInputTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const m of messages) {
    const text = `${m.role}:${m.content ?? ''}`;
    let cjk = 0;
    for (const ch of text) {
      if (/[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/u.test(ch)) cjk += 1;
    }
    const rest = Math.max(0, text.length - cjk);
    total += cjk + Math.ceil(rest / 3);
  }
  return Math.max(1, total + messages.length * 4);
}

export function estimateReservation(messages: ChatMessage[], maxTokens: number): number {
  return estimateInputTokens(messages) + Math.max(32, Math.ceil(maxTokens));
}

export function estimateCost(inputTokens: number, outputTokens: number, cacheReadTokens = 0): number {
  const raw = (Deno.env.get('BUTLER_TOKEN_COST_PER_1K') ?? '0').trim();
  const rate = Number(raw);
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  const billableInput = Math.max(0, inputTokens - Math.min(cacheReadTokens, inputTokens));
  return Number((((billableInput + outputTokens) / 1000) * rate).toFixed(6));
}

function usageFrom(data: any): Omit<MeteredUsage, 'estimatedCost'> {
  const u = data?.usage ?? {};
  const promptTokens = Math.max(0, Number(u.prompt_tokens ?? 0) || 0);
  const completionTokens = Math.max(0, Number(u.completion_tokens ?? 0) || 0);
  const cacheReadTokens = Math.max(0, Number(u.prompt_cache_hit_tokens ?? u.prompt_tokens_details?.cached_tokens ?? 0) || 0);
  const totalTokens = Math.max(promptTokens + completionTokens, Number(u.total_tokens ?? 0) || 0);
  return { promptTokens, completionTokens, cacheReadTokens, totalTokens };
}

export async function callMeteredModel(
  supabase: SupabaseClient,
  input: MeteredCallInput,
): Promise<MeteredResult> {
  if (!input.ownerId) throw new Error('MISSING_OWNER_ID');
  const apiKey = (input.apiKey ?? Deno.env.get('SILICONFLOW_API_KEY') ?? '').trim();
  if (!apiKey) throw new MissingModelConfigError();
  const apiUrl = (input.apiUrl ?? Deno.env.get('SILICONFLOW_API_URL') ?? DEFAULT_SILICONFLOW_URL).trim();
  const model = (input.model ?? Deno.env.get('SILICONFLOW_MODEL') ?? DEFAULT_SILICONFLOW_MODEL).trim();
  const maxTokens = Math.max(32, Math.min(4096, Math.floor(input.maxTokens ?? 800)));
  const reserved = estimateReservation(input.messages, maxTokens);

  const { data: reservation, error: reserveError } = await supabase.rpc('butler_reserve_budget', {
    p_owner: input.ownerId,
    p_run: input.runId || 'run-manual',
    p_feature: input.feature || 'unknown',
    p_model: model,
    p_reserved: reserved,
  });
  if (reserveError) throw new Error(`BUDGET_RESERVATION_FAILED:${reserveError.message}`);
  const row = Array.isArray(reservation) ? reservation[0] : reservation;
  if (!row?.allowed) throw new BudgetExceededError(String(row?.reason ?? 'daily_or_monthly_cap'));
  const ledgerId = Number(row.ledger_id);
  if (!Number.isFinite(ledgerId)) throw new Error('BUDGET_RESERVATION_INVALID');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.max(5000, Math.min(120000, input.timeoutMs ?? 60000)));
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: input.temperature ?? 0.3,
        max_tokens: maxTokens,
        messages: input.messages,
        // 提示词已强制 JSON。仅在明确验证供应商支持 response_format 时启用，避免模型因 400 全部降级。
        ...(input.jsonMode && (Deno.env.get('BUTLER_JSON_MODE') ?? '').toLowerCase() === 'true' ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    const estimatedInput = estimateInputTokens(input.messages);
    await supabase.rpc('butler_settle_budget', {
      // 结果未知：按预留的最坏情况计入，避免超时/断网重试绕过预算。
      p_ledger: ledgerId, p_input: estimatedInput, p_output: maxTokens, p_cache_read: 0,
      p_cost: estimateCost(estimatedInput, maxTokens), p_status: 'failed', p_error: 'network_or_timeout',
    });
    throw new Error(`MODEL_NETWORK_FAILED:${error instanceof Error ? error.message : 'unknown'}`);
  }
  clearTimeout(timeout);

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    const estimatedInput = estimateInputTokens(input.messages);
    await supabase.rpc('butler_settle_budget', {
      p_ledger: ledgerId, p_input: estimatedInput, p_output: 0, p_cache_read: 0,
      p_cost: estimateCost(estimatedInput, 0), p_status: 'failed', p_error: `upstream_${response.status}`,
    });
    console.error(`[modelGateway] ${input.feature} upstream ${response.status}: ${errorText.slice(0, 240)}`);
    throw new UpstreamModelError(response.status);
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    const estimatedInput = estimateInputTokens(input.messages);
    await supabase.rpc('butler_settle_budget', {
      p_ledger: ledgerId, p_input: estimatedInput, p_output: maxTokens, p_cache_read: 0,
      p_cost: estimateCost(estimatedInput, maxTokens), p_status: 'failed', p_error: 'invalid_upstream_json',
    });
    throw new Error('MODEL_INVALID_JSON');
  }
  const usageRaw = usageFrom(data);
  const estimatedCost = estimateCost(usageRaw.promptTokens, usageRaw.completionTokens, usageRaw.cacheReadTokens);
  const { error: settleError } = await supabase.rpc('butler_settle_budget', {
    p_ledger: ledgerId,
    p_input: usageRaw.promptTokens,
    p_output: usageRaw.completionTokens,
    p_cache_read: usageRaw.cacheReadTokens,
    p_cost: estimatedCost,
    p_status: 'settled',
    p_error: null,
  });
  if (settleError) console.error('[modelGateway] 结算失败，需对账', ledgerId, settleError.message);

  const rawContent = data?.choices?.[0]?.message?.content ?? '';
  return {
    content: stripThink(String(rawContent)),
    usage: { ...usageRaw, estimatedCost },
    model,
    ledgerId,
    finishReason: data?.choices?.[0]?.finish_reason ?? null,
  };
}

/** 从 JSON 模型输出中提取对象；兼容代码围栏与前后闲话。 */
export function parseJsonObject<T = Record<string, unknown>>(text: string): T {
  const cleaned = stripThink(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end < start) throw new Error('MODEL_JSON_OBJECT_MISSING');
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
