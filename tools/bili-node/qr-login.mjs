#!/usr/bin/env node
/**
 * 独立扫码登录助手：复用本机已安装 dsh-bili-whale 的 QrAuth 与原子凭据存储，
 * 不依赖 DSH 插件 HTTP 设置页，因此可在旧宿主 UI 暂时不可用时完成受控的扫码授权。
 * 输出二维码 PNG；凭据只写入本机 ~/.bili-ai/credentials.json（由插件 ACL 保护），不打印。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const arg = (name, fallback = '') => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const home = os.homedir();
const pluginDir = arg('plugin-dir') || process.env.BILI_WHALE_PLUGIN_DIR || path.join(process.env.DSH_PROFILE_DIR || path.join(home, '.dsh', 'profiles', 'desktop'), 'node_modules', 'dsh-bili-whale');
const out = path.resolve(arg('out') || path.join(home, 'Desktop', '大肥鱼B站登录二维码.png'));
const timeoutMs = Math.max(10_000, Math.min(175_000, Number(arg('timeout-ms', '170000')) || 170000));
const authModule = await import(pathToFileURL(path.join(pluginDir, 'lib', 'auth.js')).href);
const credModule = await import(pathToFileURL(path.join(pluginDir, 'lib', 'credentials.js')).href);
const file = path.join(home, '.bili-ai', 'credentials.json');
const pending = path.join(home, '.bili-ai', 'pending-replies.json');
const store = credModule.createCredentialStore({ file, pending, verify: authModule.verifyAccount });
let savedAccount = null;
const auth = new authModule.QrAuth({ save: async (credentials, options) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const account = await store.save(credentials, options);
  savedAccount = account;
  return account;
} });
try {
  const started = await auth.start();
  const match = /^data:image\/png;base64,(.+)$/s.exec(started.image || '');
  if (!match) throw new Error('QR_IMAGE_MISSING');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(match[1], 'base64'), { mode: 0o600 });
  console.log(`QR_READY ${out} expires_in_seconds=${Math.round((started.expiresAt - Date.now()) / 1000)}`);
  const startedAt = Date.now(); let last = started.status;
  while (Date.now() - startedAt < timeoutMs) {
    await new Promise((r) => setTimeout(r, 2000));
    const state = await auth.poll(started.id);
    if (state.status !== last) { last = state.status; console.log(`QR_STATUS ${state.status}`); }
    if (state.status === 'success') {
      console.log(`LOGIN_SUCCESS account=${savedAccount?.name ?? state.account?.name ?? '已登录'} mid=${savedAccount?.mid ?? state.account?.mid ?? ''} credentials_saved=true`);
      try { fs.unlinkSync(out); } catch {}
      auth.dispose();
      process.exit(0);
    }
    if (['expired', 'cancelled', 'error'].includes(state.status)) {
      console.log(`LOGIN_${state.status.toUpperCase()} ${state.error ?? ''}`);
      try { fs.unlinkSync(out); } catch {}
      auth.dispose();
      process.exit(2);
    }
  }
  console.log('LOGIN_TIMEOUT');
  auth.cancel(started.id);
  try { fs.unlinkSync(out); } catch {}
  process.exit(3);
} catch (error) {
  console.error('LOGIN_START_FAILED', String(error?.message ?? error).slice(0, 240));
  auth.dispose();
  process.exit(1);
}
