#!/usr/bin/env node
/**
 * B站只读节点 ↔ 山河智学 butler-core 出站队列桥。
 * 只需要 BUTLER_EDGE_URL、BUTLER_NODE_TOKEN、BUTLER_SUPABASE_ANON_KEY；
 * B站 Cookie 永远从本机 ~/.bili-ai/credentials.json 读取，不进入队列或云端。
 */
import { BiliReadOnlyClient, deriveInterestSignals } from './lib/bili-readonly.mjs';
import { BiliAutonomousClient } from './lib/bili-autonomous.mjs';
import { credentialSummary, loadBiliCredentials, redactSecrets } from './lib/safety.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP_VERSION = '0.1.0';

export function buildHeaders(token, anonKey) {
  if (!/^[0-9a-f]{64}$/i.test(String(token ?? ''))) throw new Error('INVALID_NODE_TOKEN_FORMAT');
  if (!anonKey) throw new Error('MISSING_SUPABASE_ANON_KEY');
  return {
    'content-type': 'application/json',
    authorization: `Bearer ${anonKey}`,
    apikey: anonKey,
    'x-butler-node-token': token,
  };
}

async function invoke(edgeUrl, headers, action, payload = {}) {
  const r = await fetch(edgeUrl, { method: 'POST', headers, body: JSON.stringify({ action, ...payload }), redirect: 'manual' });
  const text = await r.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`EDGE_BAD_JSON_HTTP_${r.status}`); }
  if (!r.ok || data.ok === false) throw new Error(`EDGE_${r.status}_${data.error ?? 'unknown'}`);
  return data;
}

export async function executeReadOnlyJob(job, { credentials, clientFactory } = {}) {
  const type = job?.job_type;
  if (!['bili_favorites_sync', 'bili_discover'].includes(type)) throw new Error(`UNSUPPORTED_OR_BLOCKED_JOB:${type}`);
  // 双账号分工：主账号仅低频收藏同步，采集号负责每日发现；路径只从本机环境变量读取。
  const credentialFile = type === 'bili_favorites_sync'
    ? process.env.BUTLER_BILI_FAVORITES_CREDENTIALS
    : process.env.BUTLER_BILI_DISCOVERY_CREDENTIALS;
  const cred = credentials ?? loadBiliCredentials({ file: credentialFile || undefined });
  const client = (clientFactory ?? ((c) => new BiliReadOnlyClient(c)))(cred);
  const account = await client.nav();
  if (type === 'bili_favorites_sync') {
    const folders = await client.favoriteFolders();
    const maxFolders = Math.max(1, Math.min(10, Number(job.payload?.maxFolders ?? 3) || 3));
    const items = [];
    const foldersUsed = [];
    for (const f of folders.slice(0, maxFolders)) {
      const page = await client.favoriteItems({ mediaId: f.id, page: 1, pageSize: 20 });
      foldersUsed.push({ id: f.id, title: f.title, count: page.items.length });
      items.push(...page.items);
    }
    const seen = new Set();
    const favorites = items.filter((x) => (seen.has(x.bvid) ? false : (seen.add(x.bvid), true)));
    return {
      ok: true, account: { mid: account.mid, uname: account.uname }, credentials: credentialSummary(cred),
      folders: foldersUsed, favorites, derivedProfile: deriveInterestSignals(favorites), guard: client.guard.usage(),
      safety: { writesEnabled: false, cookieUploaded: false, rawMediaDownloaded: false },
    };
  }
  const keywords = (Array.isArray(job.payload?.keywords) ? job.payload.keywords : []).map(String).filter((x) => x.length >= 2).slice(0, 6);
  const candidates = [];
  for (const keyword of keywords) {
    const found = await client.searchVideos({ keyword, pageSize: 8 });
    candidates.push(...found.map((x) => ({ ...x, keyword })));
  }
  const seen = new Set();
  const unique = candidates.filter((x) => (seen.has(x.bvid) ? false : (seen.add(x.bvid), true)));
  return {
    ok: true, account: { mid: account.mid, uname: account.uname }, credentials: credentialSummary(cred),
    candidates: unique, keywords, derivedProfile: deriveInterestSignals(unique), guard: client.guard.usage(),
    safety: { writesEnabled: false, cookieUploaded: false, rawMediaDownloaded: false },
  };
}

export async function executeSocialJob(job, { credentials, clientFactory } = {}) {
  if (job?.job_type !== 'bili_social_action') throw new Error('UNSUPPORTED_SOCIAL_JOB'); const p = job.payload ?? {}; if (!['favorite_add', 'comment_post', 'dm_send'].includes(p.action)) throw new Error('UNSUPPORTED_SOCIAL_ACTION'); if (!/^BV[0-9A-Za-z]{10}$/.test(String(p.bvid ?? ''))) throw new Error('INVALID_BVID');
  const cred = credentials ?? loadBiliCredentials({}); const reader = new BiliReadOnlyClient(cred); const info = await reader.videoInfo({ bvid: p.bvid }); const account = await reader.ensureIdentity(); const writer = new BiliAutonomousClient(cred, { senderUid: account.mid });
  if (p.action === 'favorite_add') { if (!String(p.favoriteMediaId ?? '').trim()) throw new Error('MISSING_FAVORITE_FOLDER'); await writer.addFavorite({ aid: info.aid, mediaId: p.favoriteMediaId }); return { action: p.action, bvid: p.bvid, externalId: `favorite:${info.aid}`, writesEnabled: true, cookieUploaded: false }; }
  if (p.action === 'comment_post') { const r = await writer.postComment({ aid: info.aid, message: p.content }); return { action: p.action, bvid: p.bvid, rpid: r.rpid ?? null, writesEnabled: true, cookieUploaded: false }; }
  const r = await writer.sendMessage({ receiverId: p.mid, content: p.content }); return { action: p.action, bvid: p.bvid, msg_key: r.msg_key ?? null, writesEnabled: true, cookieUploaded: false };
}

export async function pollOnce({ edgeUrl, token, anonKey, clientFactory, credentials } = {}) {
  if (!edgeUrl) throw new Error('MISSING_BUTLER_EDGE_URL');
  const headers = buildHeaders(token, anonKey);
  const polled = await invoke(edgeUrl, headers, 'node_poll', { appVersion: APP_VERSION });
  const job = polled.job;
  if (!job) return { ok: true, idle: true };
  try {
 const result = job.job_type === 'bili_social_action' ? await executeSocialJob(job, { credentials, clientFactory }) : await executeReadOnlyJob(job, { clientFactory, credentials });
    await invoke(edgeUrl, headers, 'node_submit', { jobId: job.id, ok: true, result, appVersion: APP_VERSION });
    return { ok: true, idle: false, jobId: job.id, jobType: job.job_type, summary: redactSecrets({ candidates: result.candidates?.length, favorites: result.favorites?.length, signals: result.derivedProfile?.length }) };
  } catch (error) {
    await invoke(edgeUrl, headers, 'node_submit', { jobId: job.id, ok: false, error: String(error?.message ?? error).slice(0, 280), appVersion: APP_VERSION }).catch(() => {});
    throw error;
  }
}

async function main() {
  if (process.argv.includes('--selftest')) {
    const h = buildHeaders('a'.repeat(64), 'anon-example');
    if (h['x-butler-node-token'] !== 'a'.repeat(64) || !h.authorization.startsWith('Bearer ')) throw new Error('header selftest failed');
    let blocked = false;
    try { await executeReadOnlyJob({ job_type: 'bili_comment', payload: {} }); } catch { blocked = true; }
    if (!blocked) throw new Error('write-like job was not blocked');
    console.log('bili bridge selftest PASS · outbound headers · job allowlist');
    return;
  }
  const config = {
    edgeUrl: process.env.BUTLER_EDGE_URL ?? '',
    token: process.env.BUTLER_NODE_TOKEN ?? '',
    anonKey: process.env.BUTLER_SUPABASE_ANON_KEY ?? '',
  };
  const once = async () => {
    const result = await pollOnce(config);
    console.log(redactSecrets(result));
    return result;
  };
  if (process.argv.includes('--loop')) {
    console.log('B站只读节点桥已启动，仅轮询云端只读任务；按 Ctrl+C 停止。');
    for (;;) {
      try { await once(); } catch (e) { console.error('节点轮询暂时失败：', redactSecrets(String(e?.message ?? e))); }
      await new Promise((r) => setTimeout(r, 15000));
    }
  } else {
    await once();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(redactSecrets(String(e?.message ?? e))); process.exitCode = 1; });
}
