# 大肥鱼 AI 学习第二大脑（B 站优先）

## 当前状态

本轮交付的是可本地运行的纵切原型与云端数据层草案。现有网站版大肥鱼（`ai-tutor` + `daily-report`）保持原样；没有部署新迁移、没有读取任何真实 B 站 Cookie、没有调用真实模型生成学习包。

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
