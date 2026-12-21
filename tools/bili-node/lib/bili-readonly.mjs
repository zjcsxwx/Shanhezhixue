import { assertReadOnlyAction, BiliRiskError, ReadGuard, riskCodeOf } from './safety.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const NAV_URL = 'https://api.bilibili.com/x/web-interface/nav';
const MIXIN_TAB = [46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];

export function makeCookieHeader(cred) {
  return `SESSDATA=${cred.sessdata}; bili_jct=${cred.bili_jct ?? ''}; buvid3=${cred.buvid3 ?? ''}`;
}

export function extractWbiKeys(imgUrl = '', subUrl = '') {
  const name = (u) => String(u).split('/').pop().split('.')[0];
  const orig = name(imgUrl) + name(subUrl);
  if (orig.length < 64) throw new Error('WBI_KEYS_UNAVAILABLE');
  const mixed = MIXIN_TAB.map((i) => orig[i]).join('').slice(0, 32);
  return { imgKey: name(imgUrl), subKey: name(subUrl), mixinKey: mixed };
}

/** WBI 签名仅用于 READ_ONLY_METHODS 中的检索/字幕读取。 */
export function signWbi(params, mixinKey, wts = Math.floor(Date.now() / 1000)) {
  const filtered = Object.fromEntries(
    Object.entries({ ...params, wts }).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
  const query = Object.keys(filtered)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(filtered[k]).replace(/[!'()*]/g, ''))}`)
    .join('&');
  return `${query}&w_rid=${createHashHex(mixinKey + query)}`;
}

import { createHash } from 'node:crypto';
function createHashHex(text) {
  return createHash('md5').update(text).digest('hex');
}

function parseDuration(raw) {
  if (typeof raw === 'number') return Math.round(raw / 60);
  const parts = String(raw ?? '').split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  return Math.round(parts.reduce((acc, n) => acc * 60 + n, 0) / 60);
}

export function normalizeFavorite(item) {
  return {
    bvid: String(item?.bvid ?? item?.bv_id ?? ''),
    aid: item?.id ?? item?.aid ?? null,
    title: String(item?.title ?? ''),
    creator: String(item?.upper?.name ?? item?.author ?? ''),
    intro: String(item?.intro ?? item?.description ?? '').slice(0, 600),
    durationMinutes: parseDuration(item?.duration ?? item?.length),
    tags: Array.isArray(item?.tname) ? item.tname : [item?.tname].filter(Boolean),
    favoritedAt: item?.fav_time ? new Date(Number(item.fav_time) * 1000).toISOString() : null,
  };
}

export class BiliReadOnlyClient {
  constructor(cred, { guard, fetchImpl = globalThis.fetch, sleep } = {}) {
    if (!cred?.sessdata) throw new Error('MISSING_BILI_CREDENTIALS');
    this.cred = cred;
    this.guard = guard ?? new ReadGuard({ sleep });
    this.fetchImpl = fetchImpl;
    this.wbi = null;
    this.mid = null;
  }

  async read(action, params = {}) {
    assertReadOnlyAction(action);
    return this[action](params);
  }

  async rawGet(url) {
    return this.guard.schedule(async () => {
      const r = await this.fetchImpl(url, {
        method: 'GET',
        headers: {
          'user-agent': UA,
          referer: 'https://www.bilibili.com/',
          cookie: makeCookieHeader(this.cred),
          accept: 'application/json,text/plain,*/*',
        },
        redirect: 'manual',
      });
      if (r.status === 412 || r.status === 429) throw new BiliRiskError(`BILI_HTTP_${r.status}`, `HTTP_${r.status}`);
      if (!r.ok) throw new Error(`BILI_HTTP_${r.status}`);
      const json = await r.json();
      const risk = riskCodeOf(json?.code);
      if (risk !== null) throw new BiliRiskError(`BILI_RISK_CODE_${json.code}:${json.message ?? ''}`, String(json.code));
      return json;
    });
  }

  async nav() {
    const j = await this.rawGet(`${NAV_URL}?timestamp=${Date.now()}`);
    if (j?.code !== 0 || j?.data?.isLogin !== true) throw new BiliRiskError('BILI_NOT_LOGGED_IN', String(j?.code ?? 'unknown'));
    this.mid = String(j.data.mid);
    const img = j.data.wbi_img?.img_url ?? '';
    const sub = j.data.wbi_img?.sub_url ?? '';
    if (img && sub) this.wbi = extractWbiKeys(img, sub);
    return { mid: this.mid, uname: String(j.data.uname ?? '') };
  }

  async ensureIdentity() {
    if (!this.mid || !this.wbi) await this.nav();
    return { mid: this.mid, wbi: this.wbi };
  }

  async favoriteFolders({ page = 1, pageSize = 20 } = {}) {
    const { mid } = await this.ensureIdentity();
    const url = `https://api.bilibili.com/x/v3/fav/folder/created/list?up_mid=${mid}&pn=${page}&ps=${pageSize}`;
    const j = await this.rawGet(url);
    if (j?.code !== 0) throw new Error(`BILI_FAVORITE_FOLDERS_${j?.code}`);
    return (j.data?.list ?? []).map((f) => ({
      id: String(f.id), title: String(f.title ?? ''), mediaCount: Number(f.media_count ?? 0), isDefault: Boolean(f.default),
    }));
  }

  async favoriteItems({ mediaId, page = 1, pageSize = 20 } = {}) {
    if (!mediaId) throw new Error('MISSING_MEDIA_ID');
    const url = `https://api.bilibili.com/x/v3/fav/resource/list?media_id=${encodeURIComponent(mediaId)}&pn=${page}&ps=${pageSize}&platform=web`;
    const j = await this.rawGet(url);
    if (j?.code !== 0) throw new Error(`BILI_FAVORITE_ITEMS_${j?.code}`);
    return {
      hasMore: Boolean(j.data?.has_more),
      info: j.data?.info ? { title: String(j.data.info.title ?? ''), mediaCount: Number(j.data.info.media_count ?? 0) } : null,
      items: (j.data?.medias ?? []).map(normalizeFavorite).filter((x) => x.bvid && x.title),
    };
  }

  async searchVideos({ keyword, page = 1, pageSize = 12 } = {}) {
    if (!keyword || String(keyword).trim().length < 2) throw new Error('MISSING_SEARCH_KEYWORD');
    const { wbi } = await this.ensureIdentity();
    const query = signWbi({ search_type: 'video', keyword: String(keyword).trim(), page, page_size: pageSize }, wbi.mixinKey);
    const j = await this.rawGet(`https://api.bilibili.com/x/web-interface/wbi/search/type?${query}`);
    if (j?.code !== 0) throw new Error(`BILI_SEARCH_${j?.code}`);
    return (j.data?.result ?? []).map((v) => ({
      bvid: String(v.bvid ?? ''), title: String(v.title ?? '').replace(/<[^>]+>/g, ''), creator: String(v.author ?? ''),
      durationMinutes: parseDuration(v.duration), play: Number(v.play ?? 0), favorites: Number(v.favorites ?? 0),
      description: String(v.description ?? '').replace(/<[^>]+>/g, '').slice(0, 500), publishedAt: v.pubdate ? new Date(v.pubdate * 1000).toISOString() : null,
    })).filter((v) => v.bvid);
  }

  async videoInfo({ bvid } = {}) {
    if (!/^BV[0-9A-Za-z]{10}$/.test(String(bvid ?? ''))) throw new Error('INVALID_BVID');
    const j = await this.rawGet(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`);
    if (j?.code !== 0) throw new Error(`BILI_VIDEO_${j?.code}`);
    const d = j.data ?? {};
    return {
      bvid, aid: d.aid, cid: d.cid, title: String(d.title ?? ''), creator: String(d.owner?.name ?? ''), durationMinutes: parseDuration(d.duration),
      description: String(d.desc ?? '').slice(0, 1200), publishedAt: d.pubdate ? new Date(d.pubdate * 1000).toISOString() : null,
      url: `https://www.bilibili.com/video/${bvid}`,
    };
  }

  /** 字幕为可选增强；没有字幕轨或平台不返回时静默返回空，不下载视频、不绕过权限。 */
  async videoSubtitles({ bvid, cid } = {}) {
    const { wbi } = await this.ensureIdentity();
    const info = cid ? { cid } : await this.videoInfo({ bvid });
    const query = signWbi({ bvid, cid: info.cid }, wbi.mixinKey);
    const j = await this.rawGet(`https://api.bilibili.com/x/player/wbi/v2?${query}`);
    if (j?.code !== 0) return { available: false, items: [] };
    const tracks = (j.data?.subtitle?.subtitles ?? []).filter((t) => t?.subtitle_url);
    if (!tracks.length) return { available: false, items: [] };
    const picked = tracks.find((t) => /^zh|ai-zh/i.test(String(t.lan))) ?? tracks[0];
    const url = picked.subtitle_url.startsWith('//') ? `https:${picked.subtitle_url}` : picked.subtitle_url;
    const res = await fetchJsonPublic(url, this.fetchImpl);
    return { available: true, language: String(picked.lan ?? ''), items: (res.body ?? []).map((x) => ({ from: x.from, to: x.to, text: x.content })) };
  }
}

async function fetchJsonPublic(url, fetchImpl) {
  // 字幕 CDN 是独立域名，不带 Cookie。
  const r = await fetchImpl(url, { headers: { 'user-agent': UA, referer: 'https://www.bilibili.com/' } });
  if (!r.ok) throw new Error(`BILI_SUBTITLE_HTTP_${r.status}`);
  return r.json();
}

/** 从收藏标题/标签/简介提取可解释的候选兴趣信号，不把兴趣当能力。 */
export function deriveInterestSignals(items = []) {
  const rules = [
    { label: '法译汉技巧与长句拆解', detail: '收藏标题或标签频繁出现法译汉、长句、拆句、理解', re: /法译汉|法翻汉|长句|拆句|理解原文|汉译技巧/ },
    { label: '汉译法表达与语法重组', detail: '收藏包含汉译法、时态、搭配、句式转换相关内容', re: /汉译法|汉翻法|时态|搭配|句式转换|汉法对比/ },
    { label: '译本比较与翻译赏析', detail: '收藏偏向译文对比、名家译评与翻译策略', re: /赏析|译本|译文对比|名家|译评|归化|异化|目的论/ },
    { label: '政经与文学题材', detail: '收藏主题集中于政经、外刊、文学、文化负载词', re: /政经|外刊|文学|文化|时政|经济|小说|诗歌/ },
  ];
  const total = Math.max(1, items.length);
  return rules.map((rule) => {
    const hits = items.filter((it) => rule.re.test(`${it.title ?? ''} ${it.intro ?? ''} ${(it.tags ?? []).join(' ')}`));
    return { label: rule.label, detail: rule.detail, count: hits.length, confidence: Number(Math.min(0.95, 0.35 + hits.length / total * 0.6).toFixed(2)), evidence: hits.slice(0, 3).map((h) => ({ bvid: h.bvid, title: h.title })) };
  }).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
}

