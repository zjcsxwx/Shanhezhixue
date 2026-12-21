#!/usr/bin/env node
import { BiliReadOnlyClient, deriveInterestSignals } from './lib/bili-readonly.mjs';
import { BiliRiskError, credentialSummary, loadBiliCredentials, redactSecrets } from './lib/safety.mjs';

function arg(name, fallback = '') {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback;
}

function safePrint(value) {
  process.stdout.write(`${redactSecrets(JSON.stringify(value, null, 2))}\n`);
}

async function collect() {
  const credentials = loadBiliCredentials({ file: arg('credentials') || undefined });
  const client = new BiliReadOnlyClient(credentials);
  const account = await client.nav();
  const folders = await client.favoriteFolders();
  const maxFolders = Math.max(1, Math.min(10, Number(arg('max-folders', '3')) || 3));
  const items = [];
  const foldersUsed = [];
  for (const folder of folders.slice(0, maxFolders)) {
    const page = await client.favoriteItems({ mediaId: folder.id, page: 1, pageSize: 20 });
    foldersUsed.push({ id: folder.id, title: folder.title, count: page.items.length });
    items.push(...page.items);
  }
  const seen = new Set();
  const uniqueItems = items.filter((x) => (seen.has(x.bvid) ? false : (seen.add(x.bvid), true)));
  const signals = deriveInterestSignals(uniqueItems);
  const searchKeyword = arg('search');
  let candidates = [];
  if (searchKeyword) {
    candidates = await client.searchVideos({ keyword: searchKeyword, pageSize: 8 });
  }
  return {
    ok: true,
    mode: 'bilibili_read_only',
    account: { mid: account.mid, uname: account.uname },
    credentials: credentialSummary(credentials),
    folders: foldersUsed,
    favoriteCount: uniqueItems.length,
    favorites: uniqueItems,
    derivedProfile: signals,
    candidates,
    guard: client.guard.usage(),
    safety: { writesEnabled: false, cookieUploaded: false, rawMediaDownloaded: false },
  };
}

async function main() {
  const command = process.argv[2] ?? 'help';
  if (command === 'help' || command === '--help') {
    console.log('Usage: node tools/bili-node/index.mjs <collect|selftest|usage> [--search 关键词] [--max-folders 3]');
    return;
  }
  if (command === 'usage') {
    console.log('只读命令：nav, favoriteFolders, favoriteItems, searchVideos, videoInfo, videoSubtitles。无任何评论、私信、收藏写入或动态方法。');
    return;
  }
  if (command === 'selftest') {
    await import('./selftest.mjs');
    return;
  }
  if (command === 'collect') {
    try {
      const result = await collect();
      if (process.argv.includes('--json')) safePrint(result);
      else {
        console.log(`只读采集完成：${result.account.uname}（mid ${result.account.mid}）`);
        console.log(`读取 ${result.folders.length} 个收藏夹、${result.favoriteCount} 条不重复视频；派生 ${result.derivedProfile.length} 条兴趣信号。`);
        console.log(`请求用量：${result.guard.today}/${result.guard.dailyCap} 每日；Cookie 未上传、未打印。`);
      }
      return;
    } catch (error) {
      const risk = error instanceof BiliRiskError;
      safePrint({ ok: false, code: risk ? error.code : String(error.message).split(':')[0], message: risk ? 'B站风控或限流，节点已停止，请稍后再试。' : '只读采集未完成，请检查本机凭据或网络。' });
      process.exitCode = risk ? 3 : 2;
      return;
    }
  }
  console.error(`Unknown command: ${command}`);
  process.exitCode = 1;
}

main();
