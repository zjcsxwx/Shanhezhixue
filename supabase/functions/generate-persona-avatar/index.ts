/**
 * 通义万相 wanx-v1（中国内地）文生图 → 下载 → 写入 Supabase Storage `persona_avatars`
 *
 * 密钥（勿提交）：
 *   supabase secrets set DASHSCOPE_API_KEY=sk-xxxx
 *
 * 依赖 Supabase 自动注入：SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DASHSCOPE_SUBMIT =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis';

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const dashKey = Deno.env.get('DASHSCOPE_API_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');

  if (!dashKey || !supabaseUrl || !serviceKey || !anonKey) {
    return jsonResponse({ error: 'Server misconfigured' }, 500);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: { prompt?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400);
  }

  const raw = (body.prompt ?? '').trim();
  if (!raw) {
    return jsonResponse({ error: 'prompt required' }, 400);
  }
  const prompt = raw.slice(0, 800);

  const fullPrompt =
    `近景正面胸像头像，虚拟课堂学生角色，${prompt}。干净浅色背景，柔和布光，高清，无文字无水印，不要边框。`;

  const submitRes = await fetch(DASHSCOPE_SUBMIT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${dashKey}`,
      'X-DashScope-Async': 'enable',
    },
    body: JSON.stringify({
      model: 'wanx-v1',
      input: {
        prompt: fullPrompt,
        negative_prompt: '低分辨率，模糊，畸形手指，多余肢体，文字，水印，Logo，证件照边框',
      },
      parameters: {
        style: '<auto>',
        size: '1024*1024',
        n: 1,
      },
    }),
  });

  const submitJson = await submitRes.json();
  if (!submitRes.ok) {
    const msg =
      (submitJson as { message?: string }).message ||
      (submitJson as { code?: string }).code ||
      'DashScope submit failed';
    return jsonResponse({ error: msg }, 502);
  }

  const taskId = (submitJson as { output?: { task_id?: string } }).output?.task_id;
  if (!taskId) {
    return jsonResponse({ error: 'No task_id from DashScope' }, 502);
  }

  const deadline = Date.now() + 120_000;
  let imageUrl: string | undefined;

  while (Date.now() < deadline) {
    await sleep(1500);
    const taskRes = await fetch(`https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${dashKey}` },
    });
    const taskJson = await taskRes.json();
    const out = (taskJson as { output?: { task_status?: string; results?: { url?: string }[] } })
      .output;
    const status = out?.task_status;

    if (status === 'SUCCEEDED') {
      const first = out?.results?.find((r) => r.url);
      imageUrl = first?.url;
      break;
    }
    if (status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN') {
      const msg =
        (out as { message?: string })?.message ||
        (taskJson as { message?: string }).message ||
        'Image task failed';
      return jsonResponse({ error: msg }, 502);
    }
  }

  if (!imageUrl) {
    return jsonResponse({ error: 'Image generation timeout' }, 504);
  }

  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) {
    return jsonResponse({ error: 'Failed to download generated image' }, 502);
  }

  const buf = new Uint8Array(await imgRes.arrayBuffer());
  const admin = createClient(supabaseUrl, serviceKey);
  const objectPath = `${user.id}/${crypto.randomUUID()}.png`;

  const { error: upErr } = await admin.storage.from('persona_avatars').upload(objectPath, buf, {
    contentType: 'image/png',
    upsert: false,
  });
  if (upErr) {
    return jsonResponse({ error: upErr.message }, 500);
  }

  const {
    data: { publicUrl },
  } = admin.storage.from('persona_avatars').getPublicUrl(objectPath);

  return jsonResponse({ publicUrl, path: objectPath });
});
