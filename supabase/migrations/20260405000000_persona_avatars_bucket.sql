/*
  # Persona avatars (Supabase Storage)

  - Bucket `persona_avatars` (public read) for AI 学生 / 导师头像
  - 建议在控制台或通过 SQL 上传 `defaults/xiaoshan.png` 等预设图；未上传时前端会降级为占位
  - 已登录用户可向自己的 UID 目录上传手动头像（Edge Function 使用 service_role 不受 RLS 限制）
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'persona_avatars',
  'persona_avatars',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "persona_avatars public read" ON storage.objects;
DROP POLICY IF EXISTS "persona_avatars authenticated insert own folder" ON storage.objects;

CREATE POLICY "persona_avatars public read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'persona_avatars');

CREATE POLICY "persona_avatars authenticated insert own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'persona_avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
