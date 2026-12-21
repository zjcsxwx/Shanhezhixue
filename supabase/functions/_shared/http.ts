export function corsHeaders(req: Request): Record<string, string> {
  const allowed = (Deno.env.get('SITE_ORIGIN') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const origin = req.headers.get('origin') ?? '';
  // DSH 桌面渲染器从回环动态端口发起请求，端口每次启动可能变化；仅额外信任回环 HTTP(S) 来源。
  const loopback = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(origin);
  // DSH 桌面渲染器的实际页面来源是自定义协议 dsh-app://app（Web 模式仍为回环 HTTP）。
  const dshDesktop = origin === 'dsh-app://app';
  const allowOrigin = allowed.length === 0 ? '*' : (allowed.includes(origin) || loopback || dshDesktop ? origin : allowed[0]);
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-butler-node-token',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    Vary: 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function readJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error('BAD_JSON');
  }
}

export function bearer(req: Request): string {
  const raw = req.headers.get('Authorization') ?? '';
  return raw.toLowerCase().startsWith('bearer ') ? raw.slice(7).trim() : '';
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function todayShanghai(now = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}
