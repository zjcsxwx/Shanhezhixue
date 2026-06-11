import { supabase } from './supabase';

/** 预设角色默认头像：上传到 Storage 桶 `persona_avatars/defaults/{slug}.png` 后自动显示 */
export function getDefaultPersonaStorageUrl(slug: string): string {
  const raw = (import.meta as ImportMeta & { env?: { VITE_SUPABASE_URL?: string } }).env
    ?.VITE_SUPABASE_URL;
  if (!raw) return '';
  const base = raw.replace(/\/$/, '');
  return `${base}/storage/v1/object/public/persona_avatars/defaults/${slug}.png`;
}

/** 调用 Edge Function：通义万相生成并写入 `persona_avatars`（需登录 JWT） */
export async function generatePersonaAvatarViaEdge(prompt: string): Promise<{ publicUrl: string }> {
  const { data, error } = await supabase.functions.invoke('generate-persona-avatar', {
    body: { prompt },
  });
  if (error) throw new Error(error.message || 'Edge Function 调用失败');
  const body = data as { publicUrl?: string; error?: string } | null;
  if (body?.error) throw new Error(body.error);
  if (!body?.publicUrl) throw new Error('未返回头像地址');
  return { publicUrl: body.publicUrl };
}
