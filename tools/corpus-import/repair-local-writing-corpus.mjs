#!/usr/bin/env node
/** 修复手动导入旧写作语料库时产生的占位正文：从 metadata.source 读取本机原文，仅更新占位行。 */
import fs from 'node:fs';
import path from 'node:path';
const base = (process.env.SUPABASE_URL || '').replace(/\/$/, ''); const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''; const owner = process.env.OWNER_ID || '';
if (!base || !key || !owner) throw new Error('MISSING_SUPABASE_ENV');
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
const url = base + '/rest/v1/butler_corpus_documents';
const q = `?select=id,title,content,source_name,metadata&owner_id=eq.${owner}&source_name=like.local-writing-corpus://*&content=eq.${encodeURIComponent('（离线记录正文为空）')}`;
const r = await fetch(url + q, { headers, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('query failed ' + r.status + ' ' + (await r.text()).slice(0, 200));
const rows = await r.json(); let repaired = 0, skipped = 0; const issues = [];
for (const row of rows) {
  const source = String(row.metadata?.source || '').trim();
  if (!source || !/\.(txt|md|markdown|csv|json)$/i.test(source)) { skipped++; issues.push(`${row.title}: 来源缺失或格式不支持`); continue; }
  let text = ''; try { text = fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, '').trim().slice(0, 80000) } catch (e) { skipped++; issues.push(`${row.title}: 源文件不可读`); continue }
  if (!text) { skipped++; issues.push(`${row.title}: 源文件正文为空`); continue }
  const now = new Date().toISOString(); const patch = await fetch(url + '?id=eq.' + row.id, { method: 'PATCH', headers, body: JSON.stringify({ content: text, updated_at: now, metadata: { ...(row.metadata || {}), hydratedAt: now, hydrationSource: 'local-source-file' } }), signal: AbortSignal.timeout(30000) });
  if (!patch.ok) { skipped++; issues.push(`${row.title}: 更新失败 HTTP ${patch.status}`); continue }
  repaired++; console.log('REPAIRED', row.title, text.length, 'chars');
}
console.log(JSON.stringify({ placeholdersFound: rows.length, repaired, skipped, issues }));
if (skipped) process.exitCode = 2;
