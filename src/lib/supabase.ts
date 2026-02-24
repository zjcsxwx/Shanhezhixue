import { createClient } from '@supabase/supabase-js';

// 用我们刚才学的“黑客强转法”绕过 TypeScript 报错，读取环境变量
const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL;
const supabaseAnonKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("⚠️ 警告：找不到 Supabase 密钥，请检查 .env 文件");
}

// 暴露出这个 supabase 客户端，全站都可以用它来读写数据
export const supabase = createClient(supabaseUrl, supabaseAnonKey);