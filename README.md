# 山河大学 · AI 虚拟课堂

> **FeynmanAI — Learn by Teaching**
> 把「费曼学习法」做成一个可以开口讲的 AI 课堂：你讲，AI 学生听懂、举手提问、给你打分。

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38BDF8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-2.x-3FCF8E?logo=supabase&logoColor=white)
![DeepSeek](https://img.shields.io/badge/DeepSeek--V3-SiliconFlow-4D6BFE)

---

## 目录

- [项目简介](#项目简介)
- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [环境变量](#环境变量)
- [Supabase 后端](#supabase-后端)
- [核心机制](#核心机制)
- [页面与路由](#页面与路由)
- [目录结构](#目录结构)
- [扩展指南](#扩展指南)
- [已知限制与待办](#已知限制与待办)
- [更新日志](#更新日志)
- [版本历史](#版本历史)

---

## 项目简介

传统学习是「输入」，本项目把它翻转成「输出」——用户选定一个知识点，打开摄像头开讲，若干虚拟学生（小山 / 李华 / 莉萍 / 大肥鱼，也可自定义）会实时听讲，在讲解卡顿、逻辑跳跃或偷换概念时举手打断、提出问题；讲完后系统从**流畅度、信息密度、启发互动、教学闭环**四个维度给出 0–100 的课堂评分与复盘报告，课程还可以发布到「知识共享空间」，被其他人观看、评论、点赞。另有一个管理员日报模块，每天汇总前一天的课堂数据。

- 品牌名：**山河大学**（`index.html` 中的页面标题仍为 `FeynmanAI - Learn by Teaching`）
- 形态：纯前端 SPA + Supabase（Auth / Postgres / Storage / Edge Functions）+ SiliconFlow 上的 DeepSeek-V3
- 模型调用边界：**前端不持有任何模型密钥**，提问与日报都经 Supabase Edge Function 转发
- 代码规模：`src/` 28 个文件约 4,250 行；核心组件 `TeachingRecorder.tsx` 单文件 974 行

---

## 功能特性

### 1. 知识大厅（HomePage，463 行）

- **知识树分类**：全部 / 理工 / 人文 / 社科 / 编程 / 职场 / 生活（按 `tags` 数组过滤）
- **学院入口**：4 个学院卡片，点击后引导先做「思维评测」才能查看专属课程
- **搜索**：按 `topic` 模糊匹配，500ms 防抖
- **排序**：最新（`created_at`）/ 热门，热度公式
  `hotness = AI 评分 × 0.5 + 点赞 × 15 + 评论数 × 25`
- **课程卡片**：封面或视频首帧、评分角标（≥85 分高亮）、`免费 / Pro` 标签、作者、互动数、点赞
- **顶部入口**：消息通知、管理员日报、个人主页
- **开始分享**：输入主题 → 进入录制舱

### 2. 虚拟录制舱（TeachingRecorder，974 行，项目心脏）

| 能力 | 实现 |
| --- | --- |
| 视频录制 | `getUserMedia` + `MediaRecorder`，`video/webm;codecs=vp8,opus`（视频 500 kbps / 音频 64 kbps），失败自动降级 `video/webm`，无摄像头时仅录音 |
| 语音转写 | Web Speech API（`zh-CN` / `en-US`），连续监听 + 临时结果，AI 说话时自动暂停收音 |
| AI 实时打断 | 转写停顿 2 秒且新增文本 ≥8 字时发起一次提问（取末尾 400 字），TTS 朗读，读完自动恢复收音 |
| 课堂布局 | `casual` / `balanced` / `strict` 三种，可拖拽分屏比例，摄像头支持浮动小窗（可拖动） |
| AI 学生 | 小山（基础，免费）、李华（逻辑）、莉萍（人文）、大肥鱼（摸鱼），Pro 可多选；「雅思导师」为互斥的导师模式 |
| 自定义学生 | 输入人设 prompt + 调用 Edge Function 用通义万相生成头像，也可手动上传图片到 `persona_avatars` |
| 知识库 | 上传 `.txt` / `.md` 文本文件，内容截取前 1,500 字注入 system prompt，用于限定提问范围 |
| 发布 | 停止录制后弹出发布框：公开 / 付费（Pro 限定）/ 私有，最多 3 个标签 |

发布链路：视频上传 `course_media` 桶 → 取 `publicUrl` → 计算评分 → `study_sessions` 插入记录 → 跳转复盘报告。

### 3. 课堂复盘报告（ReportPage，178 行）

- 综合得分环形图（≥80 紫 / ≥60 橙 / 其余红）与等级文案（极佳 / 优秀 / 良好 / 一般 / 需提升）
- 四项指标：总时长、讲话字数、字数/分钟、互动数
- 课堂实录回放（读取 `media_url`）、授课原声字幕
- AI 提问记录列表（标注提问角色，无提问时显示「讲解逻辑严密」）
- 规则化表现反馈（语速 <80 或 >160、句数 <5 或 ≥15 分别给建议）

### 4. 创作者中心（DashboardPage，297 行）

- 等级体系：见习讲师（0）→ 骨干教师（1,000）→ 资深专家（3,000）→ 首席教授（10,000）→ 山河泰斗（50,000）
- 综合影响力 = `点赞 × 10 + 评论 × 20 + 播放量`
- 数据面板：总播放量、共获赞同、社区讨论热度、预估分润（付费课程数 × ¥9.9）
- 作品管理：一键切换公开 / 付费（付费需 Pro）、跳转观看
- 昵称修改（同步 `profiles` 与 `auth.user_metadata`）、学院徽章、「学生画像」占比统计（逻辑 / 人文 / 基础）

### 5. 观看页（WatchPage，214 行）

- 视频播放、点赞 / 点踩（登录后可用，可切换）
- 评论：发布、对评论点赞 / 点踩，整体以 JSONB 数组存回 `study_sessions.comments`
- 私信作者：写入 `messages`（`type = 'dm'`）
- 安全举报：累计 `report_count`，≥5 次自动把 `status` 置为 `under_review`
- 付费课程解锁 UI（`is_paid` + `isUnlocked`）

### 6. 通知中心（NotificationsPage，233 行）

- 四种类型：`dm` 私信 / `system` 系统 / `like` 点赞 / `comment` 评论
- 筛选：全部 / 未读 / 私信；单条已读、全部已读、删除
- 关联 `profiles` 取发送者昵称与头像；点赞 / 评论类通知可点击跳转到对应课程（私信暂不跳转）

### 7. 思维评测（AssessmentPage，662 行）

- 20 道题，分四类：量表题 10 道、排序题 4 道、二选一 3 道、动机题 2 道、开放题 1 道
- 四大学院维度：**G** 全球胜任力 / **L** 青年领导力 / **C** 跨界创想力 / **R** 红色感召力
- 计分：量表直接累加；排序题按名次给分（`4 - (rank - 1)`）；二选一每题 3 分（选项 E 为「功利项」不计分）
- 修正规则：第 10 题 ≥4 分则 L 维度 ×0.8；动机纯度低则各维度封顶 17.5；量表排名与行为排名偏差 ≥2 位的维度 ×0.9
- 输出：主修（≥15 分且纯度非低、无偏差）/ 辅修（≥10 分）/ 双学位（前二差 ≤3 分）/ 待体验
- 结果写入 `profiles.college_id`、`college_name`（答案与四维分数**未落库**，无法回溯）

### 8. 课程竞标（BidPage，228 行）

课程选题竞标的原型页：进行中 / 已结束两个 Tab、参与人数、当前最高分、报名弹窗。**目前为 `mockBids` 静态数据，未接后端。**

### 9. 管理员日报（DailyReportPage，133 行）

- 入口：知识大厅顶部「日报」
- 列表：按 `report_date` 倒序展示最近 30 篇
- 统计标签：课堂场次、平均分、公开课程数、AI 提问次数、最热话题
- 正文：由 Cloud Function `daily-report` 生成的日报文本（模型不可用时降级为统计数字拼接）
- 数据来自 `daily_reports` 表，匿名可读、客户端不可写

---

## 技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | React 18 + TypeScript 5.5 | 函数组件 + Hooks，无路由库 |
| 构建 | Vite 5 | `@vitejs/plugin-react` |
| 样式 | Tailwind CSS 3.4 | 自定义色板（`accent #4C8DAE`、`bgLight #F2FDFF` 等）与动画/阴影 |
| 图标 | lucide-react | 全站图标 |
| 后端 | Supabase | Auth（邮箱密码）、Postgres、Storage、Edge Functions（Deno） |
| 大模型 | DeepSeek-V3（SiliconFlow） | 由 Edge Function `ai-tutor` / `daily-report` 调用，密钥只在服务端 |
| 文生图 | 通义万相 `wanx-v1`（DashScope） | 经 Edge Function `generate-persona-avatar` 调用，异步任务轮询 |
| 语音 | Web Speech API + SpeechSynthesis | 浏览器原生，无第三方 SDK |
| 依赖 | openai（`^6.22.0`） | 已安装，当前代码未直接使用 |

---

## 快速开始

> 环境要求：Node.js ≥ 18，推荐 Chrome / Edge（Web Speech API 仅 Chromium 系完整支持）。

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（见下一节）
#    在项目根目录创建 .env

# 3. 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 4. 生产构建 / 本地预览 / 类型检查 / 代码检查
npm run build
npm run preview
npm run typecheck
npm run lint
```

摄像头与麦克风属于安全上下文能力：`localhost` 可直接使用，**部署到线上必须 HTTPS**，否则 `getUserMedia` 与语音识别都会失败。

> 只部署前端只能看界面：AI 学生提问与日报依赖 Supabase Edge Functions，需按下一节完成部署，否则相关功能静默返回空结果。

---

## 环境变量

### 前端（`VITE_` 前缀，会被打包进浏览器产物）

| 变量 | 必填 | 用途 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | ✅ | Supabase 项目地址 |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase 匿名公钥（受 RLS 保护） |

> 前端**不再需要**任何模型 API Key。历史上用过的 `VITE_SILICONFLOW_API_KEY`、`VITE_OPENAI_API_KEY` 已废弃：`VITE_` 变量会被打进前端产物，任何人可在浏览器里取出，切勿再填。

### 服务端（Supabase Secrets，不下发到浏览器）

| 变量 | 必填 | 用途 |
| --- | --- | --- |
| `SILICONFLOW_API_KEY` | ✅ | 硅基流动 API Key，`ai-tutor` 与 `daily-report` 共用 |
| `SILICONFLOW_MODEL` | ⭕ | 默认 `deepseek-ai/DeepSeek-V3` |
| `SILICONFLOW_API_URL` | ⭕ | 默认 `https://api.siliconflow.cn/v1/chat/completions` |
| `DASHSCOPE_API_KEY` | ⭕ | 通义万相头像生成（只用自定义学生头像时需要） |

设置方式：

```bash
supabase secrets set SILICONFLOW_API_KEY=sk-xxxx
supabase secrets set DASHSCOPE_API_KEY=sk-xxxx
```

---

## Supabase 后端

### 数据表

| 表 | 关键字段 | 用途 |
| --- | --- | --- |
| `study_sessions` | `topic` `transcript` `ai_questions`(text) `media_url` `user_id` `author_name` `is_published` `is_paid` `score` `likes` `dislikes` `views` `tags`(text[]) `comments`(jsonb) `report_count` `status` `created_at` | 课堂记录 / 课程内容，全站核心表 |
| `profiles` | `id` `username` `avatar_url` `college_id` `college_name` | 用户资料与评测结果 |
| `messages` | `sender_id` `receiver_id` `type` `content` `related_entity_id` `is_read` `created_at` | 私信与通知 |
| `daily_reports` | `report_date`(unique) `title` `body` `stats`(jsonb) `created_at` `updated_at` | 每日日报，RLS 只读 |
| `sessions` | 早期版本表 | **仅存在于迁移文件，当前代码未使用**（见「已知限制」） |

### Storage 桶

| 桶 | 访问 | 限制 | 用途 |
| --- | --- | --- | --- |
| `course_media` | 公开读 | 视频 webm | 课堂录像 |
| `persona_avatars` | 公开读，登录用户仅可写自己 UID 目录 | 5 MB，`png/jpeg/webp` | AI 学生头像（`defaults/{id}.png` 为预设头像） |

### Edge Functions

共三个，均位于 `supabase/functions/`：

| 函数 | 入参 | 职责 | 密钥 |
| --- | --- | --- | --- |
| `generate-persona-avatar` | `{ prompt }`（需登录 JWT） | 提交通义万相异步任务 → 轮询取图 → 以 `service_role` 上传 `persona_avatars/{uid}/{uuid}.png` → 返回 `publicUrl` | `DASHSCOPE_API_KEY` |
| `ai-tutor` | `{ transcript, topic, language, personas, dynamicPersonas, knowledgeBase, lastQuestion }` | 组装系统提示词 → 调 DeepSeek-V3 → 校验并返回 `{ questions: [...] }`；异常统一返回空数组 | `SILICONFLOW_API_KEY` |
| `daily-report` | `{ date?, force? }` | 按北京时间取前一天 → 聚合 `study_sessions` → 生成日报 → upsert `daily_reports`；幂等 | `SILICONFLOW_API_KEY` |

部署：

```bash
supabase functions deploy ai-tutor
supabase functions deploy daily-report
supabase functions deploy generate-persona-avatar
```

`daily-report` 的定时触发由仓库内 `.github/workflows/daily-report.yml` 负责：每天 UTC 00:00（北京时间 08:00）调用一次，使用公开的 anon key（函数幂等，重复调用不会重复生成），也可在 Actions 页面手动补跑。

### 迁移

`supabase/migrations/`：

1. `20260219070232_create_teaching_sessions.sql`：创建 `sessions` 表并开启 RLS（**该表线上未部署，代码也未使用**）
2. `20260405000000_persona_avatars_bucket.sql`：创建 `persona_avatars` 桶与读写策略
3. `20261121000000_create_daily_reports.sql`：创建 `daily_reports` 表与只读 RLS

`study_sessions`、`profiles`、`messages`、`course_media` 桶目前**没有对应 SQL**，需要在 Supabase 控制台手工创建，或补充迁移文件后再初始化。

---

## 核心机制

### 1. AI 提问引擎（前端 `src/api/aiTutor.ts` + 云函数 `ai-tutor`）

```
语音转写 → 静默 2s 且新增文本 ≥8 字
        → getAITutorQuestion({ transcript: 末尾 400 字, topic, language, personas, dynamicPersonas, knowledgeBase, lastQuestion })
        → supabase.functions.invoke('ai-tutor')          // 前端不持有密钥
        → [云函数] 组装 system prompt → DeepSeek-V3（temperature 0.4，max_tokens 600）
        → 剥离 <think> 思考块 → 截取 [ ... ] → JSON.parse → 校验 persona / 问题长度
        → 返回 { questions } → TTS 朗读并暂停收音 → 用户继续讲解
```

System Prompt 的硬约束（写在云函数里，前端不参与）：

1. 只能从【活跃学生名单】中选角色发言，禁止输出名单外 ID
2. 不允许重复上一轮问题；若已回应上一问，`is_resolved` 置 `true`
3. 讲解连贯时保持安静，**直接返回空数组 `[]`**
4. 仅输出合法 JSON 数组：`[{ "persona": "...", "question": "...", "is_resolved": true|false }]`
5. 名单含 `dafeiyu` 时附加大肥鱼人设：短句、口语、不装懂

### 2. 评分算法（`src/lib/aiQuestions.ts`）

| 维度 | 满分 | 公式 |
| --- | --- | --- |
| 流畅度 | 30 | 以 160 字/分钟为中心的高斯曲线 `30·exp(-(wpm-160)²/(2·50²))` |
| 信息密度 | 30 | 对字数的对数饱和 `30·(1-e^(-字数/250))` |
| 启发互动 | 20 | 按 AI 提问次数指数饱和 `20·(1-e^(-提问数/2.5))` |
| 教学闭环 | 20 | 按已解答问题数饱和 `20·(1-e^(-resolved/1.5))` |

- 少于 15 字或时长 <10s：直接给惩罚分 `min(20 + 字数, 45)`
- 最终分限制在 **40–98** 之间（`clamp`）
- 同时输出 `wordsPerMinute`、`sentenceCount`，写库时一并保存

### 3. 角色体系

| ID | 名称 | 人设 | 音色（rate / pitch） | 解锁 |
| --- | --- | --- | --- | --- |
| `xiaoshan` | 小山（基础） | 来自乡村的留守儿童，渴望用常识理解世界 | 1.15 / 1.6 | 免费 |
| `lihua` | 李华（逻辑） | 县中理科生，专找逻辑漏洞 | 1.0 / 0.8 | Pro |
| `liping` | 莉萍（人文） | 社会学本科生，关注知识的社会价值 | 0.9 / 1.1 | Pro |
| `dafeiyu` | 大肥鱼（摸鱼） | DeepSeek 图标上的蓝色小鲸鱼，嘴馋、爱摸鱼、有点傲娇，听不懂会老实举手 | 1.05 / 1.35 | Pro |
| `ielts_tutor` | 雅思导师 | 前考官，纠语法 / 发音 / 逻辑断层，英文追问 | 1.0 / 1.0 | 互斥导师模式 |

预设头像地址：`{SUPABASE_URL}/storage/v1/object/public/persona_avatars/defaults/{id}.png`，未上传时自动降级为占位图形。

### 4. 每日日报（云函数 `daily-report`）

1. 取前一天（北京时间）或入参指定日期
2. 幂等检查：该日期已有日报且未 `force` 时直接返回
3. 聚合 `study_sessions`：场次、平均分、公开数、讲稿总字数、AI 提问数、热门话题前五
4. 交模型按管理员口吻生成 200–400 字；模型不可用时用统计数字拼固定文本
5. 按 `report_date` upsert 并保存统计快照

### 5. 状态与鉴权

- **无 React Router**：`SessionContext` 维护 `currentPage` 字符串状态机，`navigate(page)` 切换九个页面；同时持有 `topic`、`sessionData`、`watchSessionId`、`language`
- **鉴权**：`AuthContext` 监听 `supabase.auth.onAuthStateChange`；需要登录的操作（发布、点赞、评论、私信、举报）在未登录时弹出 `AuthPage` 模态框，登录成功后回放暂存动作
- **国际化**：左下角悬浮按钮在 `zh / en` 间切换，覆盖报告页与部分页面文案

---

## 页面与路由

| `currentPage` | 页面 | 说明 |
| --- | --- | --- |
| `home` | HomePage | 默认页，知识大厅 |
| `recording` | RecordingPage → TeachingRecorder | 录制舱 |
| `report` | ReportPage | 复盘报告 |
| `dashboard` | DashboardPage | 创作者中心（未登录弹登录框） |
| `watch` | WatchPage | 课程播放与互动 |
| `notifications` | NotificationsPage | 消息中心（未登录回首页） |
| `assessment` | AssessmentPage | 思维评测 |
| `bid` | BidPage | 课程竞标（原型） |
| `daily` | DailyReportPage | 管理员日报 |

---

## 目录结构

```
project/
├── index.html                     # 入口，标题 FeynmanAI - Learn by Teaching
├── vite.config.ts                 # Vite 配置（含 /google-api 代理，当前未使用）
├── tailwind.config.js             # 主题色板、动画、阴影
├── .env                           # 环境变量（勿提交）
├── .github/workflows/
│   └── daily-report.yml           # 每天 08:00（北京时间）触发日报生成
├── supabase/
│   ├── config.toml                # 三个函数的 verify_jwt 登记
│   ├── migrations/                # sessions 表、persona_avatars 桶、daily_reports 表
│   └── functions/
│       ├── ai-tutor/index.ts                # AI 学生提问（DeepSeek-V3）
│       ├── daily-report/index.ts            # 每日日报生成
│       └── generate-persona-avatar/index.ts # 通义万相头像生成
└── src/
    ├── main.tsx                   # ReactDOM 挂载
    ├── App.tsx                    # Provider 组合 + 页面状态机 + 语言切换
    ├── index.css                  # Tailwind 指令与全局样式
    ├── types.ts / types/index.ts  # 旧版 / 新版类型定义（两套并存）
    ├── api/
    │   ├── aiTutor.ts             # 调 ai-tutor 云函数并解析结果
    │   └── transcribe.ts          # 空文件（预留）
    ├── components/
    │   ├── TeachingRecorder.tsx   # 录制舱（974 行）
    │   ├── AIAvatar.tsx           # 2.5D 视差头像 + 入场 TTS
    │   ├── AuthPage.tsx           # 登录 / 注册模态框
    │   └── SessionReport.tsx      # 空文件（预留）
    ├── context/
    │   ├── AuthContext.tsx        # Supabase 会话
    │   ├── SessionContext.tsx     # 页面 / 主题 / 语言全局状态
    │   └── AuthPage.tsx           # 旧版副本，未被引用
    ├── hooks/
    │   ├── useAITutor.ts          # 旧版规则提问（引用了已不存在的导出，未被使用）
    │   └── useSpeechRecognition.ts# 语音识别封装
    ├── lib/
    │   ├── aiQuestions.ts         # 句数统计 + 四维评分
    │   ├── personaAvatars.ts      # 预设头像 URL / Edge Function 调用
    │   └── supabase.ts            # Supabase 客户端单例
    └── pages/                     # 9 个页面（见上表）
```

---

## 扩展指南

**新增一位 AI 学生**

1. 在 `TeachingRecorder.tsx` 的 `BASE_PERSONA_DATA` 中增加条目（`id / icon / label / color / bg / border / bio / voice / avatarUrl`）
2. 若需要在「可选名单」中显示，把它加入 `PERSONA_ORDER`
3. 若要它有专属说话方式，在云函数 `ai-tutor` 的 `buildSystemPrompt` 里补一段人设（前端只传 `bio`）
4. 上传预设头像到 `persona_avatars/defaults/{id}.png`（否则显示占位）
5. 如需付费门槛，在 `toggleStudent` 中补充 Pro 判断

**调整评分口味**

修改 `src/lib/aiQuestions.ts`：中心语速（160）、信息密度饱和字数（250）、互动/闭环系数，或 40–98 的区间上下限。

**接入新的模型供应商**

改云函数 `ai-tutor`（以及 `daily-report`）里的 `SILICONFLOW_API_URL` / `SILICONFLOW_MODEL`，保持「输出 JSON 数组 + 名单约束 + 空数组表示不提问」的契约。**不要在 `src/` 里直连模型**：前端一旦持有密钥就会被打包公开。

---

## 已知限制与待办

**缺陷**

- `src/pages/NotificationsPage.tsx` 在模板里使用 `<PlayCircle />` 却没有 import（第 224 行），**任何带 `related_entity_id` 的 like / comment 通知都会触发 `ReferenceError` 导致页面崩溃**
- `src/hooks/useAITutor.ts` 从 `lib/aiQuestions` 导入 `generateAIQuestion` / `getLastNSentences`，但这两个导出已不存在，该 Hook 当前无法通过类型检查（也未被任何页面引用）
- `npm run typecheck` 目前报出 21 处错误，除上述外多为 `noUnusedLocals` 未使用变量、`AssessmentPage` 第 668 行 boolean/string 比较
- `ai_questions` 字段用字符串存 JSON，且用 `'讲解连贯，无须提问。'` 作为「空」的哨兵值，多处 `JSON.parse` 需要额外判断，容易踩坑
- 举报只做前端计数，未按用户去重，刷新后可重复举报
- 学院命名两处不一致：首页为「外语与国际视野学院 / 领导力与公共表达学院 / 批判思维与创新实践学院 / 红色传承与公共服务学院」，评测页为「全球胜任力 / 青年领导力 / 跨界创想力 / 红色感召力」
- 思维评测的答案与四维分数不落库，只写 `college_id` / `college_name`，无法回溯与重算

**工程与安全**

- ~~SiliconFlow Key 暴露在前端产物中~~：已改为 Edge Function 代理，旧 key 已吊销；前端只剩 Supabase 匿名公钥（受 RLS 约束）
- `sessions` 迁移与代码实际使用的 `study_sessions` 不一致，且核心表缺少迁移脚本；建议删除无效迁移，避免后来者照它写查询
- `BidPage` 为 mock 数据；`src/api/transcribe.ts`、`src/components/SessionReport.tsx` 为空文件；`src/context/AuthPage.tsx` 为未被引用的旧副本；`src/types.ts` 与 `src/types/index.ts` 并存
- `daily-reports` 的定时任务依赖 GitHub Actions，仓库长期不活跃时 scheduled workflow 可能被 GitHub 暂停，需定期手动触发一次
- 无单元测试 / E2E；`npm run lint` 与 `typecheck` 需在 CI 中固化

**运行环境**

- 语音识别仅 Chromium 系支持，Safari / Firefox 无法使用核心功能；线上必须 HTTPS
- 移动端浏览器对连续录音与后台收音限制较多，长课堂建议桌面端

---

## 更新日志

每次改动代码，都在同一次提交里更新 [CHANGELOG.md](CHANGELOG.md)，记录：提交号、类型（修复 / 新增 / 变更 / 重构）、问题背景、变更内容、涉及文件、验证方式、回滚命令。

格式示例见 `CHANGELOG.md` 顶部说明，最近三条为：

- **2026-11-21** `6f2fa59` 定时任务改用公开 anon key（函数已幂等）
- **2026-11-21** `cbcca27` 日报改用 `study_sessions` 真实字段
- **2026-11-21** `3cfc532` 新增管理员日报（表 / 云函数 / 页面 / 定时）

---

## 版本历史

| 日期 | 提交 |
| --- | --- |
| 2026-11-21 | feat: 新增管理员日报（表 / 云函数 / 页面 / 定时）`3cfc532`、`cbcca27` |
| 2026-11-21 | fix: AI 学生提问改走服务端，密钥移出前端；新增大肥鱼学生 `07718d8` |
| 2026-11-08 | fix: 修复 AI 问答失灵（`71d9412`） |
| 2026-06-11 | feat: 修改网站画风，新增思维评测与课程竞标功能 v6.11 |
| 2026-04-05 | feat: 新增 2.5D 动态头像与雅思导师互斥模式 |
| 2026-03-27 | fix: 彻底修复 AI 学生提问死循环与状态同步问题 |
| 2026-03-24 | feat: 完善分类导航与搜索，重构 Dashboard 与安全举报机制 |
| 2026-03-23 | feat: 重构评分算法并建立通知中心生态 |
| 2026-02-25 | 部署上线：重构虚拟课堂引擎，新增小山 / 李华 / 莉萍多视角并发互动 |
| 2026-02-24 | 修复 WatchPage 与 ReportPage 排版，更新多角色 UI |
| 2026-02-24 | 部署上线并增加 AI 人设与知识库功能 |

---

## 说明

本项目为教育与个人实践用途的原型系统，仓库内未附带开源许可证。图片、音色与角色设定均为虚构教学场景；接入真实用户前请补齐隐私政策、内容审核与付费合规能力。

软件著作权登记材料中，本软件登记名称为**山河智学教学辅助平台 V1.0**，「山河大学」为对外展示用的品牌名，二者指同一套软件。
