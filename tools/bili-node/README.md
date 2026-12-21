# 大肥鱼 B 站本地只读采集节点

参考 [`dsh-bili-whale`](https://github.com/Alterssss/dsh-bili-whale) 的本地凭据、WBI 请求与节流思路实现的 headless 采集原型。它只读取公开或本人账号可见的收藏夹、视频元数据、检索结果与可选字幕。

## 安全边界

- 只读方法：`nav`、`favoriteFolders`、`favoriteItems`、`searchVideos`、`videoInfo`、`videoSubtitles`。
- 不包含评论、回复、私信、动态、弹幕、点赞、投币、关注、收藏写入、稍后再看修改等任何写操作。
- Cookie 只从本机 `~/.bili-ai/credentials.json` 读取，格式与 dsh-bili-whale 兼容；不打印、不上传、不写日志。推荐由原插件扫码后生成该文件，或使用你自己账号的存储状态。
- 采集号用于每日检索，主人主账号只做低频收藏夹读取。不要用主账号高频轮询。

## 运行

```powershell
cd project
node tools/bili-node/selftest.mjs
node tools/bili-node/index.mjs collect --json
node tools/bili-node/index.mjs collect --search "法语笔译 汉译法" --max-folders 2 --json
```

`collect` 只返回公开元数据、兴趣候选证据和请求用量，不返回 Cookie。遇到 HTTP 412/429 或 B 站风控码会立即停止并返回脱敏错误。真实接口属于 B 站 Web 接口，可能随 WBI 或风控调整失效；固定适配层并保留手动提交视频链接的降级路径。

当前节点是本地采集适配器原型。云端队列配对见 `supabase/functions/butler-core`；生产启用前必须在真实账号上逐命令验证并遵守平台规则。

## 云端出站队列桥

`bridge.mjs` 只向 `BUTLER_EDGE_URL` 发起出站 HTTPS，不需要公网入站端口。先在网站云端调用 `butler-core` 的 `node_register`（主人 JWT）取得只显示一次的节点令牌，再把令牌与公开 anon key 放进本机环境变量：

```powershell
$env:BUTLER_EDGE_URL = 'https://<project-ref>.supabase.co/functions/v1/butler-core'
$env:BUTLER_NODE_TOKEN = '<只显示一次的64位节点令牌>'
$env:BUTLER_SUPABASE_ANON_KEY = '<Supabase anon key>'
node tools/bili-node/bridge.mjs --selftest
node tools/bili-node/bridge.mjs          # 轮询一次；节点离线时返回 idle
node tools/bili-node/bridge.mjs --loop   # 每 15 秒轮询；按 Ctrl+C 停止
```

队列只接受 `bili_favorites_sync` 与 `bili_discover` 两类只读任务；其它类型在本地直接拒绝。桥不会上送 Cookie，只回传公开元数据、派生兴趣证据与请求用量。失败时按云端退避重试，遇风控停手。

双账号分工时，可让主账号与采集号各用独立的本机凭据文件，避免共用同一登录态：

```powershell
# 可选：两份文件都由本机扫码生成或手工保存在受保护目录，不要提交、不要发进聊天
$env:BUTLER_BILI_FAVORITES_CREDENTIALS = 'D:\private\bili-owner-readonly.json'
$env:BUTLER_BILI_DISCOVERY_CREDENTIALS = 'D:\private\bili-collector.json'
```

`bili_favorites_sync` 读取前者，`bili_discover` 读取后者；都没有配置时沿用默认 `~/.bili-ai/credentials.json`。两个文件都必须保持 `dsh-bili-whale` 兼容的 `sessdata / bili_jct / buvid3` 字段格式，节点代码不打印、不上传、不记录其中的值。

若养鱼设置页因旧插件与当前 DSH 不兼容而暂不可用，可在本机用插件自带的 `QrAuth` 独立扫码：`node tools/bili-node/qr-login.mjs` 会把一次性二维码写到桌面，成功后自动删除图片并把凭据交给插件的原子凭据存储。`buvid3` 为可选字段，扫码通常只提供 `SESSDATA` 与 `bili_jct`，只读 GET 同样可用。

在线验收可运行 `live.bili-e2e.mjs`（需要临时服务端密钥环境变量，结束后删除临时 auth 用户）或让已注册节点运行 `bridge.mjs --loop`。真实主人节点的一次性令牌保存在 `~/.bili-ai/butler-node-token.txt`，只用于本机 `BUTLER_NODE_TOKEN`，不要提交或发到聊天。
