# 更新日志

> **约定：每次改动代码，必须在同一次提交里更新本文件。**
> 项目尚未发布正式版本，条目用「日期 + 标题 + 提交号」标识；格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。
> 默认追加到本文件；如果需要「一次变更一个独立文件」，可改为 `changelogs/YYYY-MM-DD-标题.md`。

每条记录至少包含五项：

| 字段 | 要求 |
| --- | --- |
| 提交 / 类型 | commit hash（提交前先写「待提交」，提交后回填）+ 修复 / 新增 / 变更 / 重构 / 性能 / 文档 |
| 问题或背景 | 为什么改，不改会怎样 |
| 变更内容 | 具体改了什么，按要点列 |
| 涉及文件 | 路径 + 增删行数 |
| 验证方式 | 怎么确认它生效了 |
| 回滚方式 | 一行命令，能退回去 |

---

## [未发布]

> 下一次改代码时，把内容写在这里；提交时改成 `## [YYYY-MM-DD] 标题` 并补上 commit hash。

### 新增

- 2026-11-08 更新《更新计划.md》至 v5（工作区根目录，纯文档）：改为按需求提出顺序编号 1–6，补充分项挂在需求 6 下，取消重要性分级，优先级仅作建议

### 修复

- （待填）

---

## [2026-11-21] 更新计划升到 v6，三份文档入库

**提交**：`f0b1d13` ｜ **类型**：文档

### 问题或背景

`更新计划.md`（v5，11-08）已落后：今天上线的 ai-tutor、大肥鱼学生、日报都没进计划；计划里引用的 `api/runAiTutor.ts` 从未创建。更要紧的是 `更新计划.md`、`版本对比.md`、`AGENTS.md` 三份文件一直是 untracked，仓库里看不到，而 CHANGELOG 11-08 却写着「更新《更新计划.md》至 v5」。

### 变更内容

- `更新计划.md` 升 v6：新增「需求 7：接入大肥鱼（AI 学生换人格 + 管理员日报）」并标为已完成，写清剩余待办；修正两处失效文件引用；预估汇总加需求 7 并注明「合计」为剩余；新增「十四、已上线记录」。
- 三份文档入库：`更新计划.md`、`版本对比.md`、`AGENTS.md`。
- `.gitignore` 补 `supabase/.temp/`（CLI 本地状态，不应提交）。

### 涉及文件

| 文件 | 变化 |
| --- | --- |
| `更新计划.md` | 新增需求 7、已上线记录，修正引用，章节重编号 |
| `版本对比.md` / `AGENTS.md` | 首次入库（内容未改） |
| `.gitignore` | +3 行 |

### 验证方式

- `git ls-files` 确认三份文档已跟踪；`git status` 里不再出现 `supabase/.temp/`。
- 计划内抽查 4 处现状描述与代码一致（`SILENCE_MS = 2000`、`AssessmentPage` 只写 `college_id/college_name`、`study_sessions` 为真实表、`runAiTutor.ts` 已改为 `src/api/aiTutor.ts`）。

### 回滚方式

```bash
git revert <本次提交>
```

---

## [2026-11-21] 新增每日日报（管理员日报）

**提交**：`3cfc532`（功能）+ `cbcca27`（统计口径修正） ｜ **类型**：新增

### 问题或背景

站里没有「管理员每天发日报」的能力：`study_sessions` 只有原始课堂记录，没有任何汇总，也没有面向用户的日报页面。早期迁移里写的 `sessions` 表从未部署，别照它写查询。

### 变更内容

- 新增表 `daily_reports`：一天一条（`report_date` 唯一），带 `stats` 统计快照；RLS 只开放读，写入只走 service_role。
- 新增云函数 `daily-report`：按北京时间取前一天，聚合 `study_sessions`（场次、平均分、公开数、讲稿字数、AI 提问数、热门话题），用大肥鱼（网站管理员）口吻生成 200–400 字日报并 upsert；幂等（同一天已生成则直接返回），模型不可用时退化成纯数据日报。
  - 注意：实际库里的表是 `study_sessions`（`supabase/migrations/20260219070232_create_teaching_sessions.sql` 里的 `sessions` 从未部署，也没有 duration、语速字段），统计口径只取真实存在的列，不补造数字。
- 新增页面 `DailyReportPage`（路由 `daily`），首页顶栏加「日报」入口，列出最近 30 天日报与统计标签。
- 新增 `.github/workflows/daily-report.yml`：每天 UTC 00:00（北京时间 08:00）POST 调函数，也支持手动补跑；函数幂等，定时任务用前端包里本来就公开的 anon key 调用即可，**不需要额外配置 secret**。

### 涉及文件

| 文件 | 变化 |
| --- | --- |
| `supabase/migrations/20261121000000_create_daily_reports.sql` | 新增建表 + RLS |
| `supabase/functions/daily-report/index.ts` | 新增，约 190 行 |
| `src/pages/DailyReportPage.tsx` | 新增页面 |
| `src/App.tsx` | +2 行路由 |
| `src/pages/HomePage.tsx` | +9 行「日报」入口 |
| `.github/workflows/daily-report.yml` | 新增定时任务 |
| `supabase/config.toml` | +5 行函数登记 |

### 验证方式

- `npm run typecheck`：新增文件无类型错误（仓库原有 21 条未增加）。
- 已实测（2026-11-21）：`daily_reports` 建表成功；`daily-report` 已部署；用 anon key 调用返回 200 并生成 `2026-11-20` 一条日报；anon key 通过 REST 能读到该条，说明 RLS 读策略可用。
- 定时：`.github/workflows/daily-report.yml` 每天 UTC 00:00 触发；函数用公开的 anon key 调用即可（幂等，重复调不会重复生成）。

### 回滚方式

```bash
git revert <本次提交>
```
同名迁移用 `DROP TABLE daily_reports;` 回滚数据表。

---

## [2026-11-21] AI 学生改为服务端提问，新增「大肥鱼」学生

**提交**：`07718d8` ｜ **类型**：修复 + 新增

### 问题

1. `src/api/aiTutor.ts` 在浏览器里直连硅基流动，密钥取自 `VITE_OPENAI_API_KEY`。`VITE_` 前缀的变量在 `vite build` 时会被内联进前端 JS，任何人打开开发者工具就能拿到 key 刷额度，而线上包已经部署。
2. 课堂里没有「大肥鱼」这个学生，提示词里也没有任何角色语气，只有每个角色一句 bio。

### 变更

- 新增 Supabase Edge Function `ai-tutor`：密钥只存服务端，组装系统提示词、调用硅基流动 `deepseek-ai/DeepSeek-V3`，只回 JSON 数组，上游失败一律回空数组。
- `src/api/aiTutor.ts` 不再读任何模型 key，改为 `supabase.functions.invoke('ai-tutor')`；失败返回 `{ questions: [] }`，不抛错、不影响录制。
- 提示词内置「大肥鱼」学生人设（嘴馋、爱摸鱼、傲娇、短句，与大肥鱼配置包 `persona/大肥鱼.md` 同源，改成学生身份），其他角色仍按前端 bio 走。
- `TeachingRecorder.tsx`：新增 `dafeiyu` 学生（`PERSONA_ORDER` + `BASE_PERSONA_DATA`，Fish 图标）；开始录制前的提示语从「没有 AI 密钥」改为「Supabase 未配置」。
- `supabase/config.toml`：登记 `[functions.ai-tutor] verify_jwt = true`。

### 涉及文件

| 文件 | 变化 |
| --- | --- |
| `supabase/functions/ai-tutor/index.ts` | 新增，约 200 行 |
| `src/api/aiTutor.ts` | 重写：去密钥、改调云函数、保留原导出签名 |
| `src/components/TeachingRecorder.tsx` | 图标导入 +1、`PERSONA_ORDER` +1 项、`BASE_PERSONA_DATA` +1 条、提示语改写 |
| `supabase/config.toml` | +5 行函数登记 |
| `CHANGELOG.md` | 本条 |

### 验证方式

- `npm run typecheck`：本次改动的文件没有新增类型错误（仓库原有 21 条未增加）。
- 上线前置：Supabase 执行 `supabase secrets set SILICONFLOW_API_KEY=sk-xxxx`，再 `supabase functions deploy ai-tutor`；Vercel 删掉 `VITE_OPENAI_API_KEY` 后 Redeploy。
- 验收：录制页勾选「大肥鱼 (摸鱼)」，讲 3–5 句后停顿，她应按大肥鱼语气提问；开发者工具 Network 里不再出现带 `Bearer sk-` 的前端请求。

### 回滚方式

```bash
git revert <本次提交>
```

---

## [2026-11-08] 修复 AI 学生不提问

**提交**：`71d9412` ｜ **类型**：修复

### 问题

录制时 AI 学生从不开口。原因：`src/api/aiTutor.ts` 只读取 `VITE_SILICONFLOW_API_KEY`，而 `.env` 里只有 `VITE_OPENAI_API_KEY`；取不到 key 时函数直接 `return { questions: [] }`，请求根本没有发出去，界面也不报错。

### 变更内容

- Key 读取改为多级回退：`VITE_SILICONFLOW_API_KEY` → `SILICONFLOW_API_KEY` → `VITE_OPENAI_API_KEY` → `OPENAI_API_KEY`
- 修复 `!response.ok` 分支引用未定义变量 `errBody`（应为 `errText`）的问题，此前 401/402 的真实错误会被吞掉
- 补充 401 / 403 的明确提示；模型名支持用 `VITE_SILICONFLOW_MODEL` 覆盖
- 新增导出 `isAIConfigured()`；录制舱在开录前检测不到 key 时弹窗提醒，不再静默失败

### 涉及文件

| 文件 | 变化 |
| --- | --- |
| `src/api/aiTutor.ts` | +71 / −15，环境变量读取、错误处理、模型可配置 |
| `src/components/TeachingRecorder.tsx` | +6 / −1，开录前缺少 key 的提示 |
| `README.md` | 新增项目文档（非代码） |
| `CHANGELOG.md` | 新增：变更记录规范（非代码） |
| `public/vite.svg` | 补充站点图标（非代码） |

### 验证方式

- `npx tsc --noEmit -p tsconfig.app.json`：两个改动文件无新增类型错误
- 本地 `npm run dev` → 开始录制 → F12 Console 确认不再出现「未读取到任何 AI Key」
- 线上 Vercel：配置 `VITE_SILICONFLOW_API_KEY` 后重新部署，硬刷新验证

### 回滚方式

```bash
git revert 71d9412
```

---

## 更早的版本

2026-02-19 ~ 2026-06-11 的 9 次提交可用 `git log --oneline` 查看，摘要见 [README 的「版本历史」](README.md#版本历史)。

| 日期 | 提交 |
| --- | --- |
| 2026-06-11 | 修改网站画风，新增思维评测与课程竞标功能 v6.11 |
| 2026-04-05 | 新增 2.5D 动态头像与雅思导师互斥模式 |
| 2026-03-27 | 修复 AI 学生提问死循环与状态同步问题 |
| 2026-03-24 | 完善分类导航与搜索，重构 Dashboard 与安全举报机制 |
| 2026-03-23 | 重构评分算法并建立通知中心生态 |
| 2026-02-25 | 重构虚拟课堂引擎，新增小山 / 李华 / 莉萍多视角并发互动 |
