import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const READ_ONLY_METHODS = Object.freeze([
  'nav',
  'favoriteFolders',
  'favoriteItems',
  'searchVideos',
  'videoInfo',
  'videoSubtitles',
]);

export const FORBIDDEN_ACTIONS = Object.freeze([
  'comment', 'reply', 'dm', 'dynamic', 'danmaku', 'like', 'coin', 'follow', 'unfollow',
  'favorite-add', 'favorite-remove', 'favorite-clear', 'upload', 'charge', 'live-send',
]);

export class BiliRiskError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'BiliRiskError';
    this.code = code;
  }
}

export function assertReadOnlyAction(action) {
  if (!READ_ONLY_METHODS.includes(action)) {
    throw new Error(`BLOCKED_NON_READ_ONLY_ACTION:${action}`);
  }
  return action;
}

/** 不读取或输出任何秘密值，只报告缺失字段名与长度是否合理。 */
export function credentialSummary(cred) {
  return Object.fromEntries(
    ['sessdata', 'bili_jct', 'buvid3'].map((k) => [k, { present: Boolean(cred?.[k]), length: String(cred?.[k] ?? '').length }]),
  );
}

export function loadBiliCredentials({ homeDir = os.homedir(), file } = {}) {
  const target = file || path.join(homeDir, '.bili-ai', 'credentials.json');
  let raw;
  try {
    raw = fs.readFileSync(target, 'utf8');
  } catch {
    throw new Error(`BILI_CREDENTIALS_NOT_FOUND:${target}`);
  }
  let data;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('BILI_CREDENTIALS_INVALID_JSON');
  }
  const clean = (v) => String(v ?? '').replace(/^["'\s]+|["'\s]+$/g, '');
  const credentials = {
    sessdata: clean(data.sessdata),
    bili_jct: clean(data.bili_jct),
    buvid3: clean(data.buvid3),
  };
  // dsh-bili-whale 扫码返回通常只有 SESSDATA + bili_jct；buvid3 是可选增强字段。
  // 只读 GET 不依赖 CSRF 写令牌，缺少 buvid3 不应阻断采集。
  if (credentials.sessdata.length < 20) {
    throw new Error('BILI_CREDENTIALS_INCOMPLETE');
  }
  return credentials;
}

/** 日志脱敏：Cookie、SESSDATA、bili_jct、Bearer 等一律打码。 */
export function redactSecrets(input) {
  let text = typeof input === 'string' ? input : JSON.stringify(input);
  text = text.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1****');
  text = text.replace(/(SESSDATA|bili_jct|buvid3|authorization|cookie)(["']?\s*[:=]\s*["']?)([^"',;\s}]+)/gi, '$1$2****');
  return text.replace(/0e[0-9a-f]{2}[0-9a-f]{20,}/gi, '****');
}

/** 简单令牌桶：串行间隔 + 每小时/每天读预算。测试可注入 now 与 sleep。 */
export class ReadGuard {
  constructor({ minGapMs = 1500, hourly = 180, daily = 600, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    this.minGapMs = Math.max(600, minGapMs);
    this.hourlyCap = Math.max(1, hourly);
    this.dailyCap = Math.max(1, daily);
    this.now = now;
    this.sleep = sleep;
    this.lastAt = 0;
    this.events = [];
    this.tail = Promise.resolve();
  }

  prune() {
    const now = this.now();
    this.events = this.events.filter((t) => now - t < 86_400_000);
  }

  usage() {
    this.prune();
    const now = this.now();
    return {
      lastMinute: this.events.filter((t) => now - t < 60_000).length,
      lastHour: this.events.filter((t) => now - t < 3_600_000).length,
      today: this.events.length,
      hourlyCap: this.hourlyCap,
      dailyCap: this.dailyCap,
    };
  }

  async schedule(fn) {
    const run = async () => {
      const u = this.usage();
      if (u.today >= this.dailyCap) throw new BiliRiskError('READ_DAILY_BUDGET_EXHAUSTED', 'local_daily_cap');
      if (u.lastHour >= this.hourlyCap) throw new BiliRiskError('READ_HOURLY_BUDGET_EXHAUSTED', 'local_hourly_cap');
      const wait = Math.max(0, this.lastAt + this.minGapMs - this.now());
      if (wait > 0) await this.sleep(wait);
      this.lastAt = this.now();
      this.events.push(this.lastAt);
      return fn();
    };
    const p = this.tail.then(run, run);
    this.tail = p.catch(() => {});
    return p;
  }
}

export function riskCodeOf(code) {
  const n = Number(code);
  if ([-352, -412, -509, -799, 10031, 12015, 12051, 12002].includes(n)) return n;
  if (code === 'HTTP_412' || code === 'HTTP_429') return code;
  return null;
}

export function backoffMs(riskCode, attempt = 0) {
  if (riskCode === 'HTTP_412' || riskCode === -412) return Math.min(30 * 60_000, 5 * 60_000 * 2 ** attempt);
  if (riskCode === 'HTTP_429' || riskCode === -799 || riskCode === 10031) return Math.min(10 * 60_000, 10_000 * 2 ** attempt);
  return Math.min(30 * 60_000, 60_000 * 2 ** attempt);
}
