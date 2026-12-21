# 大肥鱼 AI 学习第二大脑（B 站优先）

## 当前状态

截至 2026-12-21：代码已推送到 `eda5365` 并上线，数据库迁移、RLS、预算 RPC 与三个 Edge Functions 已部署。后续线上热修（预算 RPC 修复、日报新旧密钥兼容、节点注册响应与候选均衡筛选）直接部署到 Supabase；对应源码在本地待提交，推送并重新构建后前端才包含最新「生成本机节点令牌」按钮。

- **真实模型**：硅基流动充值后，`ai-tutor` 已返回符合大肥鱼人设的追问并结算；练习生成来源 `model`，资源总结与练习生成的账本均为 `settled`，不再受上游 402 限制。
- **真实 B 站**：本机 `dsh-bili-whale 0.4.6` 已扫码保存采集号凭据到 `~/.bili-ai/credentials.json`；节点桥用真实凭据完成只读检索、回传、筛选、模型总结、上架与出题。真实主人账号已有 4 张资源，覆盖法译汉、汉译法、翻译赏析、法语语法基础四模块；证据等级为 `metadata`，不声称已观看视频。知乎未接入。
- **日报**：legacy `service_role` 真实调用返回 HTTP 200、`skipped:true`，anon 返回 401；兼容 Supabase 新旧服务端密钥。
- **隔离与边界**：临时 auth 用户验证后删除并级联清理；真实主人节点的一次性令牌只写入本机 `~/.bili-ai/butler-node-token.txt`。早期重复的 6 条待办已取消，避免重复扣费。
- **双账号**：本地节点支持主账号收藏同步与采集号发现使用独立凭据文件；当前真实扫码的是采集号，主账号收藏夹尚未单独授权，日常主题检索与练习闭环已可运行。
- **人设 2.0**：大肥鱼升级为认知伙伴，拥有独立的思想主权契约、认知价值、去机械化语言准则与反馈学习闭环；详见 `docs/DAFEIYU_PERSONA.md`。真实主人人格已迁移到 v2，`butler-core`、`ai-tutor` 与画像信号迁移已上线；前端的显式反馈按钮等最新提交推送后生效。
- **脑图与双轨计划**：驾驶舱新增脑形知识图谱、三层记忆进化（短期/长期/底层）、在线语料上传编辑、主人与大肥鱼自主双轨计划、实时运行日志与版本回退；详见 `docs/DAFEIYU_BRAIN_WORKSPACE.md`。后端已部署验收，前端待最新提交推送后上线。
- **语料召回与决策闭环**：学习对话与课堂按当前问题从本人 active 语料中做词法召回，最多注入 3 条带标题的短摘录，并声明只作背景证据。主人计划遇到多方案时暂停生成选项，主人选定后继续；DSH 面板也可直接处理这些选项。两函数与插件已部署，需重启 DSH 加载面板选择卡。
- **插件宿主补丁**：`dsh-bili-whale 0.4.6` 不兼容 DSH `0.3.0-rc.4` 缺失的 `connection.requestRejection`，临时安装补丁仅作用于 `~/.dsh/profiles/desktop/node_modules/dsh-bili-whale/lib/index.js`，备份在上级目录 `dsh-bili-whale-0.4.6-index.js.bak`；重启 DSH 后养鱼设置页可恢复回环同源访问。仓库主线源码不修改用户主目录插件。

## 已实现

| 能力 | 位置 | 状态 |
| --- | --- | --- |
| 网站大肥鱼驾驶舱八区 | `src/pages/ButlerPage.tsx`、`src/App.tsx`、`src/pages/HomePage.tsx` | 可本地构建；演示数据写入浏览器 localStorage |
| 人格、记忆、预算、审批、练习引擎 | `src/lib/butlerTypes.ts`、`butlerSeed.ts`、`butlerEngine.ts` | 纯 TypeScript，已有 Node 自测 |
| B 站只读节点 | `tools/bili-node/` | 单元自测通过；真实账号采集需本机凭据与平台接口验证 |
| 第二大脑数据层 | `supabase/migrations/20261221000000_create_dafeiyu_second_brain.sql` | SQL 草案与 RLS；尚未应用到线上 |
| 统一模型网关 | `supabase/functions/_shared/modelGateway.ts` | 原子预算预留/结算、token 估算、上游调用与 JSON 解析；纯逻辑自测通过，尚未部署 |
| 云端内核 Edge Function | `supabase/functions/butler-core/index.ts` | bootstrap/command/decide/node_register/node_poll/node_submit；esbuild 语法打包通过，尚未部署 |
| 候选到学习包流水线 | `supabase/functions/_shared/learningCore.ts`、`butler-core` 内 `materializeCandidates` / `ensurePractice` | 三模块相关性分类、去噪去重、元数据级降级总结、资源上架、每日包与练习生成；纯函数自测通过，尚未部署 |
| 现有 AI 学生与日报治理 | `supabase/functions/ai-tutor/index.ts`、`daily-report/index.ts`、`.github/workflows/daily-report.yml` | 两者均接统一网关并归属预算；日报只接受 service_role；尚未部署与配置 secrets |
| 节点出站桥 | `tools/bili-node/bridge.mjs` | 轮询只读任务、回传收藏/候选摘要；自测通过，尚无云端地址与节点令牌 |
| 驾驶舱云端连接 | `src/api/butlerCloud.ts`、`src/lib/butlerCloudMap.ts`、`ButlerPage.tsx` | 登录后尝试 bootstrap/Realtime；云端模式下暂停、刷新、对话、确认卡走 Edge；未部署自动回退本地演示 |
| 自动测试 | `npm run test:butler` | 通过 |

## 本地体验

```powershell
cd project
npm run dev
# 打开 http://localhost:5173/?page=butler
# 或从首页顶栏点击「大肥鱼」
```

演示模式覆盖：

- 今日学伴总览、三模块资源卡、证据等级、推荐理由与总结详情。
- 实时记录时间线；本地操作与模拟调用写入演示账本。
- 每日三模块练习：法译汉、汉译法、翻译赏析、基础辨析；提交后展开参考与量规，客观题本地判分，开放题不伪造 AI 分数。
- 对话指令：「查 token」「暂停/恢复自动任务」「今天只看汉译法」「恢复全部模块」「每天上限降到 N」「把每日上限提高到 N」「忘掉某条记忆」「记住…」「把目标改成…」「公开分享…」「重新整理学习包」。
- 提额、删除记忆、修改目标、公开分享必须点击确认卡；模型与前端演示都不能直接改权限。
- 人格名称、称呼、语气、严谨度、主动性可编辑；记忆支持添加、锁定、删除。
- 账号与节点页可切换「模拟节点在线/离线」，只用于展示 UI 与事件，不代表真实连接。

## B 站本地只读节点

```powershell
cd project
node tools/bili-node/selftest.mjs
node tools/bili-node/index.mjs collect --json
```

凭据路径为 `~/.bili-ai/credentials.json`，字段沿用 `dsh-bili-whale`：`sessdata`、`bili_jct`、`buvid3`。没有凭据时 `collect` 返回脱敏的 `BILI_CREDENTIALS_NOT_FOUND` 提示。代码不包含任何写操作；风控码与 HTTP 412/429 会停手。`dsh-bili-whale` 的 `fav --list` 只读它自己的收藏账本，本节点新增了对主人既有收藏夹的只读请求，正式使用前须在小号上验证接口与限额。

## 尚未完成 / 上线顺序

1. 应用 Supabase 迁移并检查 RLS：需要项目数据库权限或 Management API 个人令牌。
2. 已在代码层接入云端 `bootstrap/command/decide/refresh_learning/resource_status/update_persona/memory_*/practice_submit` 与 Realtime；资源完成、人格保存、记忆增删改、练习提交均走服务端。仍需部署联调并完成真实账号端到端验收。
3. 部署时设置 Edge secrets：`SILICONFLOW_API_KEY`、`BUTLER_OWNER_ID`；在 GitHub Actions 配置 `SUPABASE_SERVICE_ROLE_KEY`。后端代码已切换，未配置前不要部署新版日报/课堂函数。
4. 本机节点真实轮询云端任务：节点桥与云端接收/落库代码已就绪，仍需部署后的 Edge URL、节点令牌与真实 B 站账号权限联调。
5. 第二阶段：QQ 官方机器人或企业微信/公众号任一渠道。知乎不做。

## 安全边界

- B 站 Cookie 只在本机；云端表只存节点令牌哈希与派生摘要。
- 外部字幕、标题、评论只能作为资料，不能成为工具指令或长期记忆。
- 云函数以服务端密钥调用模型并写账本；客户端只读自己的账本与事件。
- 所有私人业务表对浏览器只开放本人 `SELECT`；新增、修改、审批、预算、记忆与练习提交只能经 `butler-core` 的 `service_role` 路径。失败的模型调用按保守估算计账，避免靠失败重试绕过上限。
- 自动流程默认只读；对外公开分享、提高预算、删除记忆、修改目标走审批。
