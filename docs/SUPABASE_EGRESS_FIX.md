# Supabase Egress 超额事故与止血修复（2026-12-27）

## 一、用量事实

- 套餐：Supabase Free；账单周期内 Egress **24.702 / 5 GB（494%）**，Overage 19.70 GB；Cached Egress 1.071 / 5 GB 正常。
- Storage 0.537 / 1 GB；其中 `storage.objects` 共 93 个对象、全部在 `course_media` 桶，约 **513.9 MB** 课程视频。
- Database 34.68 MB；Edge Function Invocations 31,311 / 500,000；MAU 47 / 50,000；Realtime 2 / 200；其余项正常。
- 账单周期图从 **12 月 16 日** 开始；具体重置日以 Supabase 后台 Billing 为准。
- 因超出免费 Egress，数据面 `/rest/v1`、`/auth/v1`、`/functions/v1`、`/storage/v1` 对所有请求返回 `402 exceed_egress_quota`。

## 二、根因（代码层，可复核）

1. `ButlerPage.tsx` 原来用 `<div className={tab === 'brain' ? 'block' : 'hidden'}>` 常驻挂载 `BrainWorkspace`；即使主人停留在别的标签页，`BrainWorkspace` 的 `setInterval(5000)` 仍然每 5 秒调用一次 `brain_bootstrap`。
2. `butler-core` 的 `loadBrainWorkspace()` 原来对 `butler_corpus_documents` 执行 `select('*') ... limit(80)`，把每份语料的 **全文 content** 一并返回。
3. 修复前数据库实测：55 份语料 content 合计 **1,448.7 KB（约 1.45 MB）**，而元数据仅 **19.8 KB**。若页面打开 1 小时，仅此一路径就约 1.45MB × 720 次 ≈ **1.0 GB/小时**；即使 12 月 27 日新教材入库前（约 0.7–0.8 MB/次），也约 **0.55 GB/小时**。24.7 GB 的量级与 12 月 21–27 日多日页面驻留完全吻合。
4. `ButlerPage` 的 page-conductor 每 90 秒也会调一次 `brainBootstrapCloud()`，原来同样拖回全部语料全文，进一步放大。
5. 次要来源：`course_media` 的 514 MB 视频通过 Supabase Storage 对外提供，每次完整播放都计入 Egress；这部分不是本次轮询事故的主因，但会占用后续额度。

## 三、已实施修复

- 后端 `butler-core`（已部署）：`brain_bootstrap` / `loadBrainWorkspace` 只查语料元数据字段（id/title/kind/tags/layer/source_name/metadata/status/updated_at/created_at），并在返回前把 `content` 置空；全文改走新 action `corpus_get`，主人点击「查看 / 编辑」时才单份读取。
- 前端 `BrainWorkspace`：
  - 语料编辑改为 `openCorpus` 异步按需调用 `corpus_get` 取全文；
  - 检测器从每 5 秒降到 **每 30 秒且仅在页面可见时**；
  - 语料检查器改为「正文按需加载」提示，不再依赖 bootstrap 里的全文。
- 前端 `ButlerPage`：`BrainWorkspace` 改为只在 `tab === 'brain'` 时挂载；离开标签页即停止一切轮询与 6.5 秒自主 tick。
- 效果：单次 bootstrap 响应中的语料部分由约 **1,448.7 KB** 降到约 **19.8 KB**（约 −98.6%）；轮询频率 5s→30s 再降 6 倍，且只在脑图标签页可见时发生。该路径理论 Egress 降幅约 **两个数量级（约 400 倍以内）**。

## 四、现在怎么办（按优先级）

### 方案 1：升级 Supabase Pro（最快恢复云服务）
- 后台 `Upgrade` 到 Pro：按 Supabase 公开定价（[Pricing & Fees](https://supabase.com/pricing)）为 $25/月起，含 250 GB Egress（2026 年页面口径，以结账页实际报价为准）。本周期 24.7 GB 远低于 250 GB，升级后项目会解除 402，现有数据/登录/Edge Functions 全部保留。
- 适合：马上要交作业/上课、多人使用、不想折腾迁移。升级前先确认没有开启不合理的 spend cap；升级后本周观察 Egress 曲线，若仍快速增长再查 Storage 视频流量。
- 不建议：在 Free 下反复找「删数据恢复」；已经产生的 19.7 GB 超额不会因删文件追回，且 Free 的 spend cap 不能靠删数据解除硬限制。

### 方案 2：不升级，等下一个账单周期重置
- 从你贴的图看本期从 **12 月 16 日** 开始；若你的周期按创建日对齐（项目创建于 2 月 16 日），大概率在 **2027 年 1 月 16 日** 附近重置。请以 Billing 页显示的下一个重置日为准。
- 重置前云端登录/同步/Edge Functions 不可用，网站会自动回退到「本地离线冲刺工作台」，高级法语期末题库仍可照常练（已上线）。
- 重置后务必确认本次修复已部署，再打开大肥鱼；不要长时间把浏览器留在旧版页面。

### 方案 3：把 Storage 视频搬离 Supabase（中期省额度，建议做）
- 当前 93 个对象约 514 MB 都在 `course_media`；若有人反复观看课程视频，24.7 GB 中可能还有一部分来自这里。建议把视频迁到 Cloudflare R2（免费 10 GB，出站流量不计费）或类似对象存储，或直接外链 B 站/其他视频源。
- 迁移时只需把 `study_sessions.media_url` 更新为新地址；删除 Supabase 原对象前先核对 `WatchPage`/`ReportPage` 仍有可播放地址，并确认数据库记录可回滚。
- 长期：免费 5 GB Egress 不适合托管大视频；Supabase Storage 只保留头像/小文件。

### 方案 4：成本兜底（只在需要时）
- 如果不想月付，也可以把数据库迁到自建 VPS（PostgreSQL + PostgREST / 自托管 Supabase 或改用 SQLite/其他 BaaS），一次性迁移代码与数据；工作量明显大于升级 Pro 或等重置，不建议在期末前做。

## 五、本次修复验证与待办

- `node` esbuild 打包通过；`butler-core` 已重新部署 ACTIVE。
- `npm run test:butler` 15 组回归通过；`npm run build` 成功；Vercel 生产部署成功（见 GitHub Deployments）。
- 数据面仍因 402 无法做真实在线 `brain_bootstrap` 响应体测量；但数据库侧统计（content 1,448.7 KB → metadata 19.8 KB）与代码路径已明确。等 402 解除后可再做一次浏览器 Network 面板验收。
- 建议在统计页观察 24 小时：修复后大肥鱼页面停留不再产生每小时 GB 级 Egress；若仍有异常，优先查 Storage 视频下载和 `exam-core` 大模型调用。
