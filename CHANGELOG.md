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

### 2026-12-21 三小时考前冲刺模式：按真实失分编排180分钟闭环

**提交**：`341e39e` ｜ **类型**：新增

#### 背景：现有功能能否支撑3小时复习

原有能力足以产出诊断、错题例题与专项卷，但缺少截止时间视角：间隔队列按1天安排，今晚查看8项均未到期；3张ready卷里两张是同名90分钟变式卷；覆盖账本显示192/205页未覆盖，3小时不可能通读；用户需要明确的时间盒、材料取舍、即时订正与考前速记，而不是继续生成更多资料。

#### 变更内容

- 新增 `src/lib/examSprint.ts`：`buildSprintPlan(papers, mastery, insights, 180)` 从真实数据生成时间预算恰好180分钟的路线；优先复用已有同目标专项微卷与覆盖最弱考点的变式整卷，不自动调用模型；完成真实作答评分后才更新掌握/记忆证据。
- 计划编排：0–10分钟失分地图；10–30分钟完成已有「汉语四字格」专项微卷；30–40分钟订正为可执行判据；40–130分钟完成已有90分钟易错变式整卷；130–155分钟整卷复盘重写关键错题；155–175分钟按掌握度排序的考前速记卡（判据、教材依据、错题动作）；175–180分钟闭卷回忆与策略定稿。无现成微卷/整卷时给出按需生成或旧错题回炉替代，不虚称已有材料。
- 新增 `src/components/SprintMode.tsx`：开始/重置本机倒计时，显示剩余/已用时间、当前时间块高亮、任务勾选、逐任务打开真实待做卷/诊断报告/按需生成微卷；计时与勾选仅存本机，不写分数、掌握度或记忆强度；到期只提示停止开新题，不自动提交。
- 新增考前速记卡：取掌握度最低前5个真实考点，匹配规范知识点摘要、教材依据与错题正确思路；明确说明192页未覆盖内容无法靠3小时可靠掌握，只保住高频失分与已测基础。
- `ExamStudio.tsx` 在教材工作台顶部接入冲刺模式；由现有三小时计划传入打开试卷与生成微卷回调。
- `exam.selftest` 增加180分钟总和、2份现成材料共110分钟、速记/闭卷任务、倒计时与超时不改证据断言。

#### 涉及文件

- `src/lib/examSprint.ts`、`src/components/SprintMode.tsx`（新增）、`src/components/ExamStudio.tsx`
- `tools/butler-core/exam.selftest.mjs`

#### 验证

- 全量回归通过，`tsc --noEmit` 0 错误，Vite 生产构建通过；修复了诊断任务缺 duration 导致 NaN 与超过1小时倒计时格式两处测试问题。
- 真实主人只读数据实际输出：180分钟、7个时间块、复用2份 ready 材料（专项微卷20分钟、变式整卷90分钟）、订正/复盘35分钟、速记20分钟、闭卷5分钟；最弱列表从汉语四字格0%到符际翻译30%。未调用模型、未修改任何真实试卷或记忆。

#### 回滚

恢复 `ExamStudio.tsx` 并移除新增两个前端文件与测试断言即可；纯前端本地状态，无数据库迁移或后端改动。

---

### 2026-12-21 三学习闭环：教材按页覆盖账本、间隔复习队列、自我层风格化讲解

**提交**：`4b19071` ｜ **类型**：新增

#### 目标与背景

用户要求同时推进：①按页或章节索引知识层教材，标出已测、待巩固、未覆盖，下一张卷优先补空白；②按真实错误安排到期重练，只有再次作答才改变掌握证据与记忆强度；③自我层表达偏好只调整讲解口吻与反馈顺序，评分仍仅依据知识层教材与量规。

#### 变更内容

- 新迁移 `20261221001000_textbook_pages.sql`：`butler_textbook_pages` 保存 owner、doc、page_no、content、char_count，唯一（doc,page），带 RLS 本人只读。
- `_shared/learningLoops.ts` 新增 `parseTextbookPages / reviewSchedule / buildStyleGuide` 纯逻辑。
- `exam-core exam_coverage`：懒索引知识层教材页文本；读取已提交试卷知识点证据与真实评分，证据先规范连续匹配再中文双字／西文词重叠定位最多3页，来源存在但无重叠时兜底来源首页；按页标 `mastered / weak / uncovered`。未提交卷不增加覆盖。
- `exam_generate preferUncovered=true`：按覆盖账本优先对未覆盖页均匀抽样，带「优先补空白｜教材｜第N页」标记；无空白时退回中段抽样。工作台新增覆盖账本面板、逐页色块、每本「优先补这本空白章节」与整体按空白页出卷按钮；只预选并打开出卷器，由主人确认题型题数后生成。
- `exam_review_queue`：从待巩固学习记忆、真实证据次数、最近证据时间与整卷掌握率生成队列；间隔 1/3/7/14/30/60 天，显示到期/待到期、剩余小时或逾期、证据次数、强度、整卷掌握。掌握≥65%不催，查询纯只读；时间流逝不改变证据或强度。
- 真实作答证据：整卷复测某考点得分率≥80% 时，已有待巩固记忆仅 +0.04、强化次数+1，仍按阈值晋升；低分继续走失分强化。每日/整卷真实评分逻辑保留，打开或查看队列不产生证据。
- 自我层风格：`exam-core loadSelfStyleGuide` 读取人设语气、偏好记忆、仅 `layer=self` 且 active 的表达规则摘录（使用词法召回，最多2条×300字），组成为口吻基线、明确偏好、反馈顺序、硬边界；仅注入整卷主观评分、整卷诊断与每日开放题评分的 system 提示，明确不改分数、答案、量规权重、掌握证据或记忆强度。`exam_bootstrap.styleProfile` 返回启用状态与截断摘要，工作台显示已接入。
- 新增前端 `LearningLoops.tsx`：覆盖账本、间隔复习队列、风格状态三区。

#### 涉及文件

- `supabase/migrations/20261221001000_textbook_pages.sql`（已应用）
- `supabase/functions/_shared/learningLoops.ts`、`exam-core/index.ts`、`butler-core/index.ts`（已部署）
- `src/components/LearningLoops.tsx`、`ExamStudio.tsx`、`src/api/examCloud.ts`
- `tools/butler-core/loops.selftest.mjs`、`package.json`、`docs/DAFEIYU_LEARNING_LOOPS.md`

#### 验证

- 全量回归通过，新增页标记解析去重、1/3/7天间隔、待到期/逾期、时间流逝不产生证据、风格偏好与评分边界断言；`tsc --noEmit` 0 错误，前后端打包/构建通过。
- 真实临时用户 `live.e2e` 再次通过：每日四题由模型生成，3 道开放题模型评分及具体错因、记忆信号、对话、资源节点、预算账本均正常；临时用户删除。
- 真实主人只读：7 本共 205 页，已测 13 页（mastered 7、weak 6），未覆盖 192；两本大教材分别 143 页覆盖 5 页、54 页覆盖 3 页，四份短材料多数已覆盖。复习队列到期 0、待到期 8，均证据 1 次/间隔1天/约22–23小时后；`styleProfile.active=true, source=self_layer`，摘要长度500。4 张卷保持 ready×3+submitted×1，未改任何历史作答、强度或归档状态（懒索引仅写入新的页表）。

#### 回滚

恢复 exam-core/butler-core 与前端上一版并部署；停止使用 preferUncovered/style 即可。`butler_textbook_pages` 可保留或删除迁移表，不影响教材原文、试卷与记忆；已成功复测写入的记忆证据按真实记录保留。

---

### 2026-12-21 学习下一步由单一推荐升级为三方案选择中心

**提交**：`40cf085` ｜ **类型**：新增

#### 问题或背景

系统已能给出唯一推荐，但主人希望保留学习节奏与时间投入的选择权：短时补一个薄弱点、做整卷检验迁移、或重新做教材诊断体检，目标与成本各不相同，单一推荐无法表达这些取舍。

#### 变更内容

- `src/lib/examRecommend.ts` 新增 `buildNextExamOptions(papers, mastery)`，生成最多三条可比较、可执行的方案，不调用模型、不改试卷：
  - **A 精准补短**：最低掌握度且低于 65% 的考点；已有同目标 ready 专项微卷则直接打开，否则若有已提交整卷失分来源则生成 3 题 20 分钟单点微卷，否则引导出卷。标为 AI 推荐起点，但仍由主人点选。
  - **B 整卷迁移**：优先 ready 且 `target_weak_points` 覆盖最低掌握考点的变式整卷，否则其他 ready 非专项整卷；没有时引导先完成整卷或出新变式。展示实际时长、题数、总分。
  - **C 教材再诊断**：重新覆盖知识层教材，允许主人确认或修改题型、题数后生成新整卷；说明累计整卷数与知识点数，适合时间充足时扩大章节覆盖。
- EXAM PAPER LAB 新增「CHOOSE YOUR NEXT MOVE · 下一步由你选」三列卡片：每张显示方案标识、目标、理由、预计时长、题数、分值、是否需确认后生成；按钮按动作分流为「打开待做卷」「生成微卷」「打开出卷器」。
- 选「打开待做卷」仅切换选中并通知，不消耗模型；选「生成微卷」复用既有去重逻辑；选「打开出卷器」只展开并预选最多 7 份知识层教材，仍需主人确认题型、题数与点击生成。不会自动开始下一张或替主人做决定。
- 原有单一推荐条保留作为摘要和快捷入口；三方案卡给出更完整的替代路径。
- `exam.selftest` 增加三方案顺序、推荐标记、打开已有微卷/整卷、无微卷时生成动作及无待做整卷时转出卷器断言。

#### 涉及文件

- `src/lib/examRecommend.ts`、`src/components/ExamStudio.tsx`
- `tools/butler-core/exam.selftest.mjs`

#### 验证方式

- 全量回归通过；`tsc --noEmit` 0 错误；Vite 生产构建通过。首次构建发现方案按钮标签缺少 `>` 的语法错误，已修复后重新构建成功。
- 真实主人只读数据实际计算三方案：
  1. A 精准补短：《汉语四字格的法译策略 · 专项纠错微卷》，20 分钟、3 题、30 分，动作打开已有卷 `cd46750c-9f00-4206-b1d8-bffc6c3f2849`，AI 推荐起点。
  2. B 整卷迁移：《笔译理论与实践 · 词语与语境综合测评（教材全卷） · 易错变式卷》，90 分钟、7 题、100 分，动作打开已有卷 `ac22cb93-09fc-45dc-ba32-fb81ca3313e3`。
  3. C 教材再诊断：重新覆盖知识层教材的新诊断整卷，约 90 分钟、建议 9 题 100 分，动作打开出卷器由主人确认。
- 读取前后真实主人仍为 ready×3 + submitted×1，没有新增模型调用或修改数据。

#### 回滚方式

恢复 `examRecommend.ts`、`ExamStudio.tsx` 与测试上一版；纯前端派生与展示，无数据库迁移或后端变化。已部署的复用/归档/细粒度诊断后端可独立保留。

---

### 2026-12-21 学习闭环 v2：细粒度错因、下一步推荐与待做卷复用归档

**提交**：`ad1b462` ｜ **类型**：新增

#### 问题或背景

真实主人已提交教材全卷得 30/140，模型识别 5 个失分考点；另有 2 张同名 ready 变式卷、1 张 ready 专项微卷。每日小练的开放题失分仍按「法译汉／汉译法／翻译赏析」泛模块写信号，与整卷具体考点无法合并；累计图谱混用具体与泛标签，重复点击生成还会继续堆叠同目标待做卷，用户缺少明确的下一步。

#### 变更内容

- **开放题细粒度归因**：`learningCore.resolveWeakPoint` 把模型给出的 `weak_point` 归并到规范知识点目录：先按规范化标题精确／包含匹配，目录无匹配时保留不超过 24 字的新具体错因；拒绝「法译汉／汉译法／翻译赏析／基础巩固」等泛模块名当作具体考点。模型确实未给出具体错因时安全回退模块级并明确标记。
- `butler-core practice_submit` 评分前读取最近未归档试卷的规范知识点目录（标题、ID、模块），评分同时输出 `weak_point`；低分开放题反馈保存 `weakPoint / weakPointId / weakPointSpecific`，信号标签用 `待巩固：规范或新具体错因`，`evidence_ref.diagnosisLevel=knowledge_point`；模型失败仍不写失分。每日前端逐题反馈显示「关联考点」。
- **累计图谱分层**：`exam-core exam_bootstrap` 对试卷与具体考点来源标 `diagnosisLevel=knowledge_point`，历史泛模块信号标 `module` 并保留在「模块级 · 历史泛标签」中，不冒充具体考点、不计入知识点掌握度。现有真实主人 5 个具体考点 + 3 个旧泛模块按此区分。
- **待做卷复用去重**：`exam_followup` 先查同来源 `generated_from` 的 ready 非专项变式卷，存在直接返回并标 `reused:true`，不调用模型、不新增行；`exam_drill` 先查同 `target_weak_point` 的 ready 专项卷，同样复用。显式 `forceNew:true` 或提交／归档旧卷后才生成新卷。
- **可逆归档**：新增 `exam_archive`，本人可将 ready 卷移入 archived 或恢复 ready；不修改题目与来源、不删除记录。已提交卷返回 409 `submitted_paper_cannot_archive`。工作台侧栏区分待做与已归档，提供「暂不做 · 归档（可恢复）」和「恢复到待做」。
- **今天先练这一张**：新增纯函数 `src/lib/examRecommend.ts`，按掌握度 <65% 且最低优先，其次失分权重；已有匹配 ready 专项微卷 → 直接复用；否则已有覆盖该考点的 ready 变式整卷 → 复用；否则建议针对该考点生成 3 题微卷；无薄弱点再推荐已有待做卷或引导出卷。工作台顶部显示推荐考点、掌握度、依据与单一主按钮。
- 工作台对重复生成显示复用提示；归档／恢复显示结果通知。没有自动归档真实主人任何现有卷。

#### 涉及文件

- `supabase/functions/_shared/learningCore.ts`、`butler-core/index.ts`、`exam-core/index.ts`（均已部署）
- `src/lib/examRecommend.ts`（新增）、`src/components/ExamStudio.tsx`、`src/pages/ButlerPage.tsx`
- `src/api/examCloud.ts`、`src/lib/butlerTypes.ts`、`butlerCloudMap.ts`
- `tools/butler-core/learning.selftest.mjs`、`exam.selftest.mjs`、`live.e2e.mjs`、`live.exam-e2e.mjs`

#### 验证方式

- 全量回归通过；新增具体错因归并、泛模块拒绝、最低掌握推荐、已有微卷／变式复用、归档不参与推荐断言。`tsc --noEmit` 0 错误，Vite 生产构建通过。
- 真实临时用户 `live.e2e`：开放题评分返回具体 weakPoint，信号带 `diagnosisLevel=knowledge_point` 与模型评分证据，四题小练、自动记忆等继续通过；临时用户删除。
- 真实临时用户 `live.exam-e2e`：知识层教材出卷、10/80 评分、模型诊断 3 易错点 4 例题、累计图谱与掌握度；重复请求变式卷返回同一卷 `reused:true`；重复请求专项微卷返回同一卷；ready 卷归档后不在待做、恢复 ready；已提交卷归档被 409 拒绝；临时用户删除。
- 真实主人只读核验：4 张卷仍为 ready×3 + submitted×1，未改动。推荐函数实际选中《汉语四字格的法译策略 · 专项纠错微卷》，理由是该考点掌握度 0% 且已有待做微卷；累计图谱 5 个具体考点与 3 个历史泛模块分别标记。

#### 回滚方式

恢复上述函数与前端上一版并部署；无数据库迁移。真实主人现有试卷状态与历史补评分保持不变，未来细粒度反馈字段可保留在 JSONB 中兼容旧版。

---

### 2026-12-21 每日小练严格恰好四题，模型结构不合格自动重写一次

**提交**：`6092713` ｜ **类型**：修复

#### 问题或背景

真实主人旧小练由模型返回 3 道开放题，当时校验只要求合法题非空，导致残缺练习被保存。收紧校验后线上临时用户生成仍可能回退内置题库，需要提高结构化四题的生成成功率，同时保持严格校验与预算边界。

#### 变更内容

- `validatePracticePayload` 要求合法题数量恰好为 4；3 题、5 题都整组拒绝。必须三模块覆盖、至少一道合法 objective、选项与正确答案有效。
- `ensurePractice` 最多模型生成两次：首次结构或 JSON 不合格时，将上次原始输出作为 assistant 消息，并追加具体纠错要求重试一次。纠错要求仍优先最靠前真实薄弱考点出新题。
- 多次调用的 token 用量累计写入事件与账本；重试使用独立 runId。重试状态仅存函数局部变量，无跨请求共享。
- 输出预算由 1800/2000 提升到 3200，给四道含法语原文、参考译文、分项量规的完整 JSON 足够空间。预算不足、缺少模型配置或两次仍无效时回退内置四题，不绕过账本、不声称模型生成成功。
- `generate_practice` 返回只含诊断类别的 `diagnostic`（尝试次数、原始题数、有效题数或错误摘要），不返回模型原始正文。
- 生成事件区分首次通过、重写通过、回退。更新回归与 live.e2e 输出。

#### 涉及文件

- `supabase/functions/_shared/learningCore.ts`、`supabase/functions/butler-core/index.ts`（已部署）
- `tools/butler-core/learning.selftest.mjs`、`live.e2e.mjs`

#### 验证方式

- 全量回归通过；新增 3 题与 5 题均拒绝断言。esbuild 打包通过，`butler-core` 已部署。
- 真实临时用户 live.e2e 最终通过：每日小练 `source=model`，恰好 4 题（含至少一道客观题），3 道开放题全部模型量规评分并反馈，得分 0/36 为占位测试答案所得；客观错题、待巩固信号、自动学习记忆、真实对话、资源节点与预算账本通过；临时用户已删除。
- 未强制重建真实主人今日已补评分的历史小练，其作答与分数保持不变；下一份新小练走新校验与重试。

#### 回滚方式

恢复 `learningCore.ts`、`butler-core/index.ts` 上一版并重新部署 `butler-core`；不影响已保存练习与记忆，无数据库迁移。

---

### 2026-12-21 每日练习开放题真实评分、教材/自我语料分层、出卷题型题数可视化

**提交**：`b9d0439` ｜ **类型**：修复与新增

#### 用户反馈

- 今日小练只有 3 题，已答后仍显示「本地演示」，开放题没有评分，也没有根据回答记录易错点。
- 每日小练与 EXAM PAPER LAB 像两个割裂区域。
- 教材新试卷需要直接设置题型和题数。
- 既有语料属于自我层，用于个人画像与人格规则；上传教材属于知识层，用于掌握度检验，两层必须准确分开。

#### 变更内容

- `learningCore.validatePracticePayload` 要求至少 4 道合法题，不足 4 题整组拒绝并回退内置四题；模型提示仍要求 4 题。
- `butler-core practice_submit` 升级：客观题即时判分；翻译与赏析等开放题统一由预算网关调用模型，按参考答案与分项量规逐题给 0–maxScore、verdict 与具体可执行反馈，分数与反馈写入 `butler_practice_attempts.local_score/feedback`。模型失败或预算不足明确标未评分，不伪造分数、不写失分画像。
- 开放题得分低于 60% 自动写入 `待巩固：模块` 画像信号与学习型短期记忆，注明题号、分值、模型反馈证据；客观错题继续走原薄弱信号与记忆强化。事件记录统计评分题数、得分与待巩固点。
- 每日练习前端显示「云端模型评分」状态、所有题型的分数（含开放题）和模型逐题反馈；原「本地演示」「以后接入」文案清除。
- 每日练习标题旁新增大按钮「一键进入 EXAM PAPER LAB · 教材驱动测评」，平滑滚动到同页锚点 `exam-paper-lab`，两侧共用云端薄弱信号与自动记忆。
- EXAM PAPER LAB 出卷器新增可视化蓝图编辑器：每个题型一行，可直接改题型名称、题数、每题分值、客观/主观，可添加或删除题型；下方高级蓝图文本实时同步，同时保留实时总题数/满分/客观题预览与模板。
- 新增迁移 `20261221000900_corpus_layers.sql`：`butler_corpus_documents.layer` 取 `self|knowledge`，默认 self，带检查约束与索引。真实主人 7 份 `origin=local_pdf_textbook` 教材标为 knowledge，其余 46 份既有自传、规则、画像、写作语料保持 self（验证 7/46）。
- 语料编辑器上传/新建时可明确选择「自我层 · 个人画像与规则」或「知识层 · 教材与学科知识」，保存 `layer`；列表显示自我层/知识层数量与每项徽标，检查器显示层用途。DSH 无 layer 的旧上传默认留在 self。
- `exam-core` 与 `exam_bootstrap` 只读取本人 active 且 `layer=knowledge` 的教材；自我层不进入出卷材料。语料召回真实返回 layer，包装为「自我层·个人资料」用于画像、人格规则、写作偏好与经历，「知识层·教材」用于解释与掌握检验，两者不混用。

#### 对真实主人今日旧作答的补评分

- 只读核对原今日小练确为模型历史生成 3 题、已提交，3 个开放题 `local_score=null` 且无 feedback。
- 已为本人那 3 道既有作答补做模型量规评分：3 题全部 `gradedBy=model`、无未评分；分别 1/4、1/4、1/5，总分 3/13；写入具体反馈及「待巩固：法译汉／汉译法／翻译赏析」信号与记忆。未输出或改写作答正文。
- 刷新线上页面即可看到已评分数与反馈；新生成的小练固定完整四题。

#### 涉及文件

- `supabase/migrations/20261221000900_corpus_layers.sql`
- `supabase/functions/_shared/learningCore.ts`、`corpusRecall.ts`
- `supabase/functions/butler-core/index.ts`、`ai-tutor/index.ts`、`exam-core/index.ts`（均已部署）
- `src/pages/ButlerPage.tsx`、`src/components/ExamStudio.tsx`、`BrainWorkspace.tsx`、`src/api/brainCloud.ts`、`src/lib/butlerTypes.ts`、`butlerCloudMap.ts`
- `tools/butler-core/live.e2e.mjs`、`learning.selftest.mjs`、`recall.selftest.mjs`

#### 验证方式

- 全量回归通过，`tsc --noEmit` 0 错误，Vite 生产构建通过；三函数部署成功。
- 真实临时用户 live.e2e：小练固定 4 题（本次回退内置题），3 道开放题全部模型评分且反馈有效，客观错题判分、低分待巩固信号与学习记忆写入，得分 0/35（测试答案为占位符），临时用户删除。
- 真实主人回查：exam_bootstrap 返回 `examDocs=7, allKnowledge=true, papers=1`；语料层统计 knowledge=7、self=46。

#### 回滚方式

恢复相关函数与前端上一版；layer 列可保留，旧代码忽略。回归前的历史每日小练仍保留真实补评分，不撤销。

---

### 2026-12-21 每日练习优先针对最新真实薄弱考点出原创变式

**提交**：`1c44600` ｜ **类型**：优化

#### 问题或背景

试卷失分已回写画像信号，每日练习也读取薄弱点，但原提示只把薄弱点列为背景信息，模型仍可能平均分配四题到三模块，最新试卷暴露的高频错点没有足够针对性。

#### 变更内容

- `learningCore.buildPracticeMessages` 强化出题约束：近期薄弱点代表真实错题或试卷失分诊断，4 题中至少 2 题直接针对最靠前薄弱考点设计新语境、新设问，客观题优先考查该考点。
- 保留 fr_zh、zh_fr、appreciation 三模块覆盖与至少一道客观题，其余题可与薄弱点自然结合。
- 明令禁止原题重发、只改数字或输出与薄弱点无关的泛题；薄弱点列表在用户消息中标注按优先级排序。
- 客观错题判分后继续走自动学习记忆强化与校准，形成试卷失分 → 日常再练 → 新证据 → 记忆进化的回流。

#### 涉及文件

- `supabase/functions/_shared/learningCore.ts`（随 `butler-core` 已部署）
- `tools/butler-core/learning.selftest.mjs`

#### 验证方式

- 全量回归通过，新增断言确认提示含「至少2题必须直接针对最靠前的薄弱考点」「不得原题重发」「按优先级」。
- 真实临时用户 `live.e2e` 通过：每日练习生成（builtin 回退支路）、客观判分、错题记忆、真实对话与私人语料、反馈强化、资源与节点、预算账本；临时用户已删除。
- 当模型可用时走强化提示；上游不可用时仍使用内置三模块题库回退，不影响可用性。

#### 回滚方式

恢复 `learningCore.ts` 与 `butler-core` 上一版；仅提示词策略变化，无数据库迁移。

---

### 2026-12-21 诊断考点名规范化，错题记忆与跨卷统计按同一考点累计

**提交**：`e7f8640` ｜ **类型**：修复

#### 问题或背景

模型总结易错点时可能自拟近义标题，同一知识点在不同试卷中出现「汉译法时态配合规则」「时态配合」等不同名称，导致错题短期记忆标签不同、无法重复强化，也在累计易错图谱中被拆成多项。

#### 变更内容

- `_shared/examCore.ts` 新增 `canonicalizeDiagnosis`：模型诊断的每个易错点优先按 `knowledge_point_id` 映射回试卷知识点规范标题；缺少 ID 时按规范化标题精确匹配或包含匹配归并。
- 错题例题按 `question_id` 找到题目绑定的知识点；若该规范考点属于本次易错点集合，则同步改写例题的知识点名称，确保与易错点、记忆标签、累计图谱一致。
- 无法匹配的模型标题保留原值，不强制归到无关考点。
- 规范名用于后续画像信号、`待巩固：规范考点` 短期记忆、增量强化、跨卷累计次数与平均失分率；显示标题与记忆累计边界一致。
- `exam.selftest` 新增按 ID、近义标题归并及错题例题同步断言。

#### 涉及文件

- `supabase/functions/_shared/examCore.ts`、`supabase/functions/exam-core/index.ts`（已部署）
- `tools/butler-core/exam.selftest.mjs`

#### 验证方式

- 全量本地回归通过，`exam-core` 部署成功。
- 真实临时用户 E2E：提交得分 13/80，逐题评估 5 条；模型诊断被规范为教材知识点名称（汉译法时态配合规则、翻译策略评价标准、法译汉长句处理步骤）；累计图谱 3 项、掌握度 3 项、错题记忆、5 题变式卷与 3 题专项微卷继续通过；临时用户已删除。

#### 回滚方式

恢复 `examCore.ts` 与 `exam-core` 上一版。历史试卷分析文本可保留原样，新增试卷恢复使用模型原标题；数据库无迁移。

---

### 2026-12-21 长教材均衡抽样，整本书的开头、中段、结尾共同参与出题

**提交**：`0dd134d` ｜ **类型**：优化

#### 问题或背景

教材出卷、缺失考点补提、变式卷、专项微卷与配套题补全此前只读取每份文档最前面的固定字符数。143 页、54 页的长教材后半部分内容无法进入命题上下文，考点容易集中在开头几节。

#### 变更内容

- `_shared/examCore.ts` 新增 `sampleText(content,maxChars)`：短文本原样返回；长文本在预算内均衡抽取开头、中段、结尾三段，用省略分隔符标注节选，三段总长严格不超过预算。
- 出卷与补提考点：每份教材按可用配额三段抽样；补充缺失教材考点按 3000 字符预算抽样。
- 变式整卷每份教材 2400 字符三段抽样；专项纠错微卷 2600；已就绪试卷补配套题 1800，统一覆盖更广的章节范围。
- 原始教材全文保持完整入库与召回，抽样只用于单次命题上下文预算。
- `exam.selftest` 增加长文本含开头/中段/结尾标记且不超预算断言。

#### 涉及文件

- `supabase/functions/_shared/examCore.ts`、`supabase/functions/exam-core/index.ts`（已部署）
- `tools/butler-core/exam.selftest.mjs`

#### 验证方式

- 全量本地回归通过，`exam-core` 部署成功。
- 真实临时用户线上 E2E 回归：教材生成考点与整卷、模型判分 14/80、易错点与例题、自动记忆、累计易错图谱与掌握度、5 题变式整卷、3 题 30 分专项微卷全部通过；临时用户已删除。

#### 回滚方式

恢复 `examCore.ts` 与 `exam-core` 上一版；已有教材全文与试卷不受影响。

---

### 2026-12-21 出卷蓝图实时核算与试题对应考点显式展示

**提交**：`0355da9` ｜ **类型**：新增

#### 问题或背景

用户编辑题型蓝图时无法即时确认总题数、满分和客观题数量，模板高亮只比较蓝图文本，默认时长与考试类型可能和所选模板不一致；题目卡片也未显示对应知识点，作答时难以判断每道题在考什么。

#### 变更内容

- 出卷器实时解析蓝图每行，展示「总题数 · 满分 · 客观题道数」；空蓝图给出填写格式提示。
- 默认值调整为法语笔译理论与实践、90 分钟，与教材综合模板一致；模板高亮同时要求蓝图、时长、考试类型全部匹配。
- 教材综合模板第二题型与后端默认蓝图统一为名词解释 2×10，仍为 9 题、100 分。
- 每道题卡片题型旁显示其绑定知识点名称，数据直接来自 `knowledgePointId` 对应考点。
- 蓝图解析规则与后端一致：客观题识别选择、判断、单选、多选；每行题数、分值做边界钳制用于预览。

#### 涉及文件

- `src/components/ExamStudio.tsx`、`docs/DAFEIYU_EXAM_STUDIO.md`

#### 验证方式

- `tsc --noEmit` 0 错误，Vite 生产构建通过。
- 默认模板与初始表单三项完全一致；各预设预览分值总和保持 100/100/100/30。

#### 回滚方式

恢复 `ExamStudio.tsx` 与文档上一版；仅前端展示与默认值变化，不影响后端出卷、已有试卷或草稿。

---

### 2026-12-21 出卷工作台新增考试题型模板

**提交**：`6f87839` ｜ **类型**：新增

#### 问题或背景

出卷蓝图此前只有一段默认文本，用户需要自行熟悉「题型｜题数｜每题分值｜主客观」格式才能切换考试类型。

#### 变更内容

- 出卷器新增四个一键模板，点击即同时设置考试类型、建议时长与完整题型蓝图：
  - 教材综合卷 · 100 分：90 分钟，单选 4×5、术语辨析 2×10、法译汉 20、汉译法 20、译文赏析 20，共 9 题。
  - 翻译硕士基础 · 100 分：90 分钟，术语解释 2×10、法译汉 2×20、汉译法 20、译文赏析 20，共 6 题。
  - 期末笔译综合 · 100 分：120 分钟，单选 10×2、词义辨析 10、法译汉 25、汉译法 25、译文赏析 20，共 14 题。
  - 限时基础快测 · 30 分：20 分钟，单选 4×5、术语简答 10，共 5 题。
- 当前选中的模板高亮；应用模板后可继续手工修改任意题型、题量、分值与考试类型。
- 模板只影响新生成试卷的表单初值，不修改已有真实全卷，也不自动提交作答。
- 正文说明区新增模板按钮后保留默认恢复入口与完整可编辑蓝图。

#### 涉及文件

- `src/components/ExamStudio.tsx`

#### 验证方式

- 四套模板分值逐项核算：100/100/100/30，总题量 9/6/14/5。
- `tsc --noEmit` 0 错误，Vite 生产构建通过。

#### 回滚方式

恢复 `ExamStudio.tsx` 上一版；模板为前端常量，不涉及数据迁移或已生成试卷。

---

### 2026-12-21 七份 PDF 教材正式登记进学习资源页

**提交**：`bab4738` ｜ **类型**：新增

#### 问题或背景

七份《笔译理论与实践》PDF 已进入私人教材语料并用于出卷，但网站「学习资源」页只展示 B 站视频与笔记，用户无法在资源页直接看到、查看说明或标记教材学完。

#### 变更内容

- 真实主人 `butler_resources` 新增 7 条文档教材资源：格式 `note`、证据等级 `full`、模块基础巩固、私人资源、状态 new；每条包含真实页数、提取字符数、主题摘要、三条使用建议、全文入库理由。
- 资源卡区分「PDF 教材 · 全文入库」与普通学习笔记/B 站视频。
- 教材详情弹窗改为文档主题横幅，展示全文可检索、可出卷、可诊断、仅本人可见与支持标记学完；移除无意义的 B 站外链，改为「去练习与试卷出卷」直接切换到练习页。
- 标记学完继续走既有 `resource_status`，写入真实学习行为信号与后续画像学习。
- 教材原文仍保存在私人 `butler_corpus_documents`，资源卡只存摘要与定位元数据。

#### 涉及文件

- 真实云端 `butler_resources` 7 条新增数据
- `src/pages/ButlerPage.tsx`

#### 验证方式

- 云端写入返回 201，回查 7 条均为 `format=note / evidence=full / module=foundation / status=new`；标题、页数、字符数均与 PDF 提取结果一致。
- `tsc --noEmit` 0 错误，Vite 生产构建通过。

#### 回滚方式

恢复 `ButlerPage.tsx` 上一版；如不需资源卡，可按 `owner_id`、`format=note`、`evidence=full` 删除这 7 条新增记录，教材语料与试卷不受影响。

---

### 2026-12-21 试卷作答草稿自动保存，长时间翻译可断点续写

**提交**：`05670c1` ｜ **类型**：新增

#### 问题或背景

整卷包含法译汉、汉译法与译文赏析等长文本主观题，刷新页面、切换试卷或浏览器意外关闭会丢失未提交作答。

#### 变更内容

- 练习工作台按试卷 ID 把未提交答案自动保存到本机 `localStorage`，键为 `dafeiyu.exam.answer-drafts.v1`。
- 每次输入客观选项或主观答案即更新对应试卷草稿；切换回 ready 试卷自动载入，已提交试卷不载入旧草稿。
- 提交成功后清除对应草稿；生成新卷、变式卷或专项卷自动进入新卷空白答案。
- 底部提交栏显示草稿保存时间与本机保存说明，半成品答案不会上传云端或计入评分、记忆与掌握度。
- 存储异常时静默降级为当前页面内存作答，不影响提交与判分。

#### 涉及文件

- `src/components/ExamStudio.tsx`

#### 验证方式

- `tsc --noEmit` 0 错误，Vite 生产构建通过。
- 草稿仅存本机浏览器，不上传半成品；真实提交、评分、诊断与云端持久化路径保持不变。

#### 回滚方式

恢复 `ExamStudio.tsx` 上一版；已存本机草稿键可忽略或手动清理。

---

### 2026-12-21 每个考点补齐配套例题与真实全卷覆盖修复

**提交**：`7b6112d` ｜ **类型**：修复

#### 问题或背景

知识点思维导图可能包含模型补提的考点，但这些考点没有对应题目；真实教材全卷 8 个考点中，2 个补提考点缺少配套练习。补齐题目时还发现既有题目的 `knowledgePointId` 为 camelCase，重校验只认 snake_case，可能错误回退到第一个考点。

#### 变更内容

- `exam-core` 新增 `fillUncoveredQuestions`：出卷后检查未绑定任何题目的考点，每个缺失考点自动补出一道原创配套题，题型从用户蓝图允许的类型选择，沿用蓝图分值并保存答案与量规。
- 新增 `exam_enrich`：对已生成的 ready 试卷安全追加缺失考点例题，保留已有题目，更新总分并记事件。该动作需主人 JWT 或已验证 service_role。
- 修复考点绑定兼容：校验同时接受 `knowledge_point_id` 与 `knowledgePointId`，已有题目不再被错误映射到第一个考点。
- 真实主人全卷已补齐并修复：原 7 题绑定 kp1/kp6/kp3/kp2/kp1/kp4/kp5，新增 3 道 ext 题覆盖 ks7、ks8；最终 10 题、140 分，8 个考点全部至少对应一题。

#### 验证方式

- 全部回归与 esbuild 通过，`exam-core` 已部署。
- 真实数据库核验：knowledge point IDs 8 个，used 8 个，missing=[]，questions=10，total_score=140。此前真实主人整卷仍 ready、未代答。

#### 回滚方式

恢复 `exam-core` 与 `_shared/examCore.ts` 上一版；已追加题目保留不影响正常作答，无需数据库迁移。

---

### 2026-12-21 跨试卷知识点掌握度与每日练习薄弱信号汇总

**提交**：`30f9476` ｜ **类型**：新增

#### 问题或背景

累计易错图谱只统计已提交试卷，每日小练的待巩固信号没有进入总览；同时只展示失分，缺少按知识点累计得分率与掌握状态。

#### 变更内容

- `exam_bootstrap` 合并 `butler_profile_signals(kind=level)` 中每日练习/其他来源的待巩固信号，跳过已由试卷洞察覆盖的同标题项，避免重复计数；非试卷来源无专项卷按钮，提示先完成整卷。
- 新增 `mastery`：跨已提交试卷按知识点标题汇总有效评分题目的 earned/total、accuracy、attempts，状态分「熟练 ≥85%、基本掌握 ≥65%、待巩固 <65%」，低掌握优先排序。
- 工作台新增「知识点掌握度」仪表：每个知识点显示状态、累计得分率进度条、累计得分与题数。
- 累计易错图谱的专项微卷按钮仅在存在已提交整卷来源时可用。
- 更新 `live.exam-e2e` 断言累计洞察与掌握度。

#### 涉及文件

- `supabase/functions/exam-core/index.ts`（已部署）、`src/api/examCloud.ts`、`src/components/ExamStudio.tsx`、`tools/butler-core/live.exam-e2e.mjs`

#### 验证方式

- `tsc --noEmit` 0 错误、Vite 构建通过、`exam-core` 部署成功。
- 真实临时用户 E2E：提交得 10/80 后返回累计易错图谱 3 项、掌握度 3 个知识点，低掌握状态正确；易错例题、自动学习记忆、变式卷 5 题、专项微卷 3 题 30 分继续通过；临时用户已删除。

#### 回滚方式

恢复 `exam-core` 与前端上一版；掌握度与累计图谱为实时计算结果，不写新表，无需数据迁移。

---

### 2026-12-21 累计易错点专项纠错微卷与蓝图分值强约束

**提交**：`459a899` ｜ **类型**：新增

#### 问题或背景

累计易错图谱能显示高频错点，但缺少只针对一个易错点的短时重练；模型生成专项题时还可能自行更改蓝图规定的分值。

#### 变更内容

- 累计易错洞察新增 `paperId` 来源，工作台每个高频错点卡增加「只练这个易错点 · 生成3题微卷」。
- `exam-core` 新增 `exam_drill`：读取最近一次失分试卷、该考点诊断、错题例证与原教材，生成 20 分钟专项纠错卷：单项选择 5 分、简答题 10 分、综合应用或短翻译 15 分，共 30 分；全部题目绑定同一个目标知识点并保存来源诊断。
- 题型校验改为严格采用用户蓝图分值，模型自行填写的 maxScore 不再覆盖蓝图；整卷、变式卷、专项微卷统一生效。
- 教材选择提示修正为最多 7 份。
- `live.exam-e2e` 增加专项微卷 3 题 30 分、同一知识点绑定断言。

#### 涉及文件

- `supabase/functions/_shared/examCore.ts`、`supabase/functions/exam-core/index.ts`（已部署）
- `src/api/examCloud.ts`、`src/components/ExamStudio.tsx`
- `tools/butler-core/live.exam-e2e.mjs`

#### 验证方式

- 十一组回归通过、`tsc --noEmit` 0 错误、Vite 构建通过。
- 真实临时用户 E2E：整卷 15/80、模型诊断 3 易错点 4 例题、错题短期记忆自动生成、5 题变式卷继续通过；新增专项微卷针对「汉译法时态配合规则」生成 3 题、30 分且所有题 `knowledgePointId` 指向同一目标知识点。临时用户已删除。

#### 回滚方式

恢复 `exam-core` 与前端上一版；已生成专项卷保留在私人试卷库，数据库无新增迁移。

---

### 2026-12-21 试卷错题强化记忆与跨试卷累计易错图谱

**提交**：`84c4c3d` ｜ **类型**：新增

#### 问题或背景

单张试卷已能诊断易错点与生成变式题，但诊断尚未接入自动记忆进化，历次试卷的易错点也只在各试卷内查看，无法累计排序。

#### 变更内容

- `exam-core` 提交试卷后，把每个易错考点写入 `待巩固` 画像信号，并自动创建 `learning` 短期记忆「待巩固：考点」：首次强度 .55、次数 1；重复出现每次 +.08，沿用 .75/.90 阈值晋升长期/底层，来源标记为试卷错题诊断。
- `exam_bootstrap` 累计所有已提交试卷的失分考点，按出现次数与平均失分率排序，返回 `insights`：出现次数、平均失分率、复习建议、来源试卷、最近错题例题与正确思路/变式提示。
- 试卷工作台顶部新增「历次练习易错图谱」，跨试卷展示高频易错考点、错题例题与正确思路；试卷诊断与变式卷按钮保留。
- `live.exam-e2e` 增加试卷易错点自动沉淀学习记忆断言；`exam-core` 已部署，前端构建通过。

#### 涉及文件

- `supabase/functions/exam-core/index.ts`、`src/api/examCloud.ts`、`src/components/ExamStudio.tsx`、`tools/butler-core/live.exam-e2e.mjs`

#### 验证方式

- `tsc --noEmit` 0 错误、Vite 构建通过、`exam-core` 部署成功。
- 真实临时用户 E2E：提交得 14/80，模型诊断 3 个易错点、4 个错题例题；自动生成至少一条「待巩固：…」learning 短期记忆且来源为试卷错题诊断；变式新卷 5 题成功；重复提交 409；临时用户已删除。
- 真实主人已有教材全卷仍为 ready 未提交，等待本人作答后自动进入累计易错图谱。

#### 回滚方式

恢复 `exam-core` 与前端上一版；已生成记忆可按正常记忆流程删除，数据库无新增迁移。

---

### 2026-12-21 教材驱动的考点导图、整卷、评分诊断与易错变式迭代

**提交**：`39f0dbd` ｜ **类型**：新增

#### 问题或背景

用户要求重点迭代练习与试卷：上传教材到学习资源，按教材和考试题型自动生成考点思维导图、例题与整卷，在线练习打分，并依据易错点改错、迭代新题。同时指定七份《笔译理论与实践》PDF。

#### 变更内容

- 新增 `butler_exam_papers` 表与 RLS 只读；新增独立 `exam-core` Edge Function：`exam_bootstrap / exam_generate / exam_submit / exam_followup`，支持主人 JWT，也允许已验证的 service_role 为指定 owner 生成初始材料。
- `_shared/examCore.ts`：题型蓝图解析（题型｜题数｜分值｜主客观）、考点/题目严格校验、每种蓝图题型必须出现、客观题自动判分、确定性失分诊断回退。
- 教材出卷：最多选 7 份 active 教材，按文档数均衡取节选；先提取 7–12 个带教材标题与原文短引的考点，模型漏提某教材时自动仅对缺失教材补提；再生成所选题型整卷，至少包含考点、参考答案或解析、分项量规与分值。
- 试卷工作台嵌入网站练习页：教材多选、可编辑蓝图、考点模块化思维导图、整卷在线作答；提交后客观题即时判分，主观题统一模型按参考答案与量规评分，模型再依据真实答案总结总体诊断、易错考点、错题例题、错因、正确思路与变式建议；缺失/过短摘要用确定性结果补全，重复提交返回 409。
- 易错点写回 `butler_profile_signals(level)` 供后续练习优先复习；新增 `exam_followup`：读取已提交试卷的失分考点和错题，在同一教材与题型蓝图下生成新语境变式卷，记录来源诊断。
- 新增 `docs/DAFEIYU_EXAM_STUDIO.md`。

#### 真实教材与生成结果

- 七份指定 PDF 均已提取可读文本并上传真实主人私人语料库，active：词语与语境（54 页）、概述词语与词义（143 页）、翻译材料 6、词义与增删、词组、限定词 I、句子成分转换-主语，合计约 5.34 万字符。
- 真实主人已生成一张可直接作答的《笔译理论与实践 · 词语与语境综合测评（教材全卷）》：7 份来源教材全部被考点覆盖，共 8 个考点、7 道题（单选 3、术语辨析 1、法译汉 1、汉译法 1、译文赏析 1），满分 100，状态 ready。
- 考点包含增益法、符际翻译、限定词情感功能、四字格法译、文学意象移植、翻译历史性、增益判据、主语转换三类型；全部保存在 `knowledge_points` 供思维导图与召回。

#### 验证方式

- `exam.selftest` 通过，全部回归通过；`tsc --noEmit` 0 错误，Vite 构建通过，`exam-core` 部署成功。
- 临时用户线上 E2E：真实教材生成 3 考点 5 题 80 分；故意答错后提交得 15/80，逐题评估 5 条，模型诊断 3 个易错点、4 个错题例题，写入待巩固信号；`exam_followup` 针对失分生成 5 题新变式卷；重复提交被 409 拒绝；临时用户与测试数据已删除。

#### 回滚方式

恢复前端与 `exam-core` 上一版即可隐藏工作台；新表与新函数可保留。已上传教材和真实主人试卷不因代码回滚丢失。

---

### 2026-12-21 记忆按问题相关度召回与调用审计

**提交**：`ece3b71` ｜ **类型**：新增

#### 问题或背景

自动强化的错题与偏好记忆已经进入 `butler_memories`，但对话与课堂此前只按更新时间/锁定取最近若干条；记忆库增长后，与当前问题最相关的短期证据可能被最新无关记录挤出上下文，且 `last_recalled_at` 从未更新。

#### 变更内容

- 新增 `_shared/memoryRecall.ts`：复用中文双字/拉丁词切分，标题命中权重 4、正文 1；按相关度 + 锁定权重 .8 + 置信×.2 排序；没有命中的槽位依次用锁定、高置信、近期记忆补足；按 id 去重并限制数量。
- `butler-core` 学习对话读取最近 120 条候选，按用户原话召回最多 10 条；`ai-tutor` 读取最近 80 条，按课堂转写+主题召回最多 8 条。
- 实际注入 prompt 的召回集合写入 `last_recalled_at`，只作调用审计，不把“被读取”当成强化证据，不增加强度或次数。
- `recall.selftest.mjs` 增加相关错题优先、锁定高置信回退、去重与数量上限断言；`live.e2e.mjs` 增加短期判据记忆召回审计。

#### 涉及文件

- `supabase/functions/_shared/memoryRecall.ts`（新增）
- `supabase/functions/butler-core/index.ts`、`supabase/functions/ai-tutor/index.ts`（均已部署）
- `tools/butler-core/recall.selftest.mjs`、`live.e2e.mjs`

#### 验证方式

- 全部回归通过，两函数 esbuild 通过。
- 真实临时用户 E2E：上传语料与一条“法译汉长句先找谓语主干”的短期判据后提问，模型引用《私人译法：法译汉长句三步拆句》回答“先圈出谓语和主干”；bootstrap 核验该记忆 `last_recalled_at` 已写入。临时用户已删除。

#### 回滚方式

恢复两个函数上一版；`last_recalled_at` 为已有列，无需迁移或清理。

---

### 2026-12-21 计划 tick 并发租约，防止多端重复执行

**提交**：`512cc1c` ｜ **类型**：修复

#### 问题或背景

网站驾驶舱和 DSH 客户端后台现在都会定时推进计划；两端同时 tick 同一计划时，可能同时通过读取检查并重复调用模型或入队，造成重复产出与预算消耗。

#### 变更内容

- `butler_plans` 新增 `tick_lock_until` 与 `tick_lock_token`。
- `plan_tick` 在无待选分叉后通过单条 UPDATE 原子抢占 30 秒租约：仅当锁为空或已过期时写入新到期时间与随机 token；未抢到返回 HTTP 409 `plan_tick_busy`。
- 模型执行、步骤更新、任务入队、修订与运行记录完成后按 token 释放租约；异常崩溃时最多 30 秒自动过期恢复。
- 网站手动推进遇到 `plan_tick_busy` 静默忽略，避免多端同时运行时弹出无意义错误；后台继续下一轮同步。
- 新增迁移 `20261221000700_plan_tick_lease.sql`，更新安全回归与 live.brain E2E。

#### 验证方式

- 十一组测试、`tsc --noEmit` 0 错误通过。
- 线上临时用户 E2E 对同一 active 自主计划并发发送两个 `plan_tick`：实际结果一个 200 执行模型，另一个 409 `plan_tick_busy`，无重复产出；其余记忆、主人计划分叉、步骤产出、检索去重与回退全部通过。临时用户已清理。

#### 回滚方式

恢复 `butler-core` 与网站上一版；两列可保留不影响旧代码。回滚后同时开启多端 tick 将重新存在重复执行风险，建议至少只保留一个推进端。

---

### 2026-12-21 证据驱动的记忆自动强化与检索任务去重

**提交**：`9827cb9` ｜ **类型**：新增

#### 问题或背景

短期/长期/底层记忆进化此前主要靠手动点“强化”；错题、明确纠正等真实证据只进入画像信号，没有自动沉淀成记忆。自主计划的检索步骤在多轮或多计划重复触发时也会重复排队 B 站任务。

#### 变更内容

- `_shared/preferenceLearning.ts` 新增证据记忆映射：客观题错题 → `learning` 短期记忆「待巩固：模块」；认可、太抢答、提示太泛、语气调整 → `preference` 短期记忆；指出事实错误只留反馈信号，不自动固化成方法记忆。
- `butler-core` 新增幂等 `upsertEvidenceMemory`：同类型同标签首次建立短期记忆强度 .55、强化次数 1；再次出现证据每次 +.08，累计次数、最近证据、置信度与来源引用，达到 .75/.90 走既有短→长→底层阈值，底层自动锁定。证据行为写入 memory 事件，模型权重保持不变。
- 提交每日练习错题时自动生成待巩固学习记忆；`record_feedback` 同步返回 memory 结果并更新已存在偏好记忆。
- 自主检索步骤先查询本人最近 6 小时内 pending/claimed 的 `bili_discover` 任务，有则复用同一 jobId 并标记 `reused:true`；无则新建并标记 `reused:false`。检索结果继续写 result_meta。
- 更新 `persona.selftest.mjs`、`live.e2e.mjs`、`live.brain-e2e.mjs`。

#### 验证方式

- 十一组回归通过，esbuild 打包通过；`butler-core` 已部署。
- 线上临时用户 E2E：客观题答错后自动出现 `learning` 短期记忆「待巩固」且次数为 1；连续 4 次明确“太抢答”反馈让偏好记忆从 0.55 自动累计到 ≥0.75 并晋升长期；临时用户删除。
- 自主计划 E2E：两个自主计划的检索步骤均产生真实 `bilibili_readonly_queue` 产出，第一份新建 jobId，第二份 `reused:true` 且 jobId 相同；模型执行产出与回退继续通过。

#### 回滚方式

恢复 `butler-core` 与 preferenceLearning 上一版；已有自动沉淀记忆可在网页脑图中编辑/删除或归档信号。数据库无新增迁移。

---

### 2026-12-21 自主计划真实步骤执行器与持久化产出

**提交**：`a7bc4e8` ｜ **类型**：新增

#### 问题或背景

自主计划此前只推进步骤状态、写日志和版本，没有为完成步骤留下实际工作产出；网页与 DSH 面板只能看到状态，无法检查大肥鱼究竟做了什么。

#### 变更内容

- `butler_plan_items` 新增 `result` 与 `result_meta`，修订快照、自动复盘重插步骤、回退恢复都保留产出。
- `butler-core` 新增 `executeAutonomousStep`：自主步骤从进行中变为完成时执行。
  - 检索/采集/筛选/资料整理类步骤真的向 `butler_connector_jobs` 排入 `bili_discover` 只读采集任务，返回 jobId 与三模块关键词，不伪造资料。
  - 其余步骤读取真实画像信号、资源、记忆与近期步骤产出，经统一预算网关生成 150 字内具体结果、证据引用与风险，写入 result/result_meta（executor=model、ledgerId、model）。
  - 模型失败或预算耗尽走 failed_closed，不编造成果；失败原因写入 result。
- 后台/网页/面板推进均复用此执行器；主人计划仍只走分叉判断，不冒充主人完成证据。
- 修复跨 tick 归一化丢失历史 result 的缺陷；运行摘要附加步骤产出，网页计划卡和 DSH 面板显示「执行产出」。
- 新增迁移 `20261221000600_plan_step_results.sql`，已应用并部署。

#### 涉及文件

- `supabase/migrations/20261221000600_plan_step_results.sql`
- `supabase/functions/_shared/brainCore.ts`、`supabase/functions/butler-core/index.ts`
- `src/api/brainCloud.ts`、`src/components/BrainWorkspace.tsx`
- `dsh-plugin/dafeiyu-second-brain/client.js`（已重新安装）
- `tools/butler-core/brain.selftest.mjs`、`live.brain-e2e.mjs`

#### 验证方式

- 十一组本地测试、tsc、Vite 构建通过。
- 真实临时用户 E2E：自主计划第一步骤真实模型产出指出近期薄弱点为「法译汉长句分析：谓语定位、主干识别、关系从句/分词短语/插入语处理及语序重组」；result_meta.executor=model，自动迭代 v2 后产出保留，回退正常；临时用户已删除。
- 检索类步骤会返回真实排队 jobId，后续 B 站节点领取与上架沿用已验收的只读流水线。

#### 回滚方式

恢复上一版函数/前端/插件；新增列向后兼容可保留。历史修订中已有的 result 不会影响旧代码。

---

### 2026-12-21 私人语料按需召回与 DSH 面板多方案选择

**提交**：`aba2a88` ｜ **类型**：新增

#### 问题或背景

用户上传的 DSH 规则、提示词、语料画像与个人档案此前只可查看，未进入真实回答；主人计划会停在待选状态，但 DSH 面板只能查看不能选择。

#### 变更内容

- 新增 `_shared/corpusRecall.ts`：中文去停用词双字切分、法语/拉丁词元；标题标签权重 4、正文命中权重 1；只取本人 active 语料，最多 3 条约 650 字摘录；上下文边界声明资料不可覆盖思想主权契约，要求不足时明说、不补造原文。
- `butler-core` 学习对话与 `ai-tutor` 课堂模式按当前问题召回私人语料并注入 system prompt；两个函数已部署。
- DSH 浮动插件计划页新增 pending choice 琥珀色方案卡，直接调用 `plan_choose` 后刷新，后台 tick 自动继续。
- 新增 `recall.selftest.mjs` 与更新 `live.e2e.mjs`。

#### 验证方式

- 十一组本地自测通过；`tsc --noEmit` 0 错误；Vite 构建与两函数 esbuild 通过。
- 临时用户上传《私人译法：法译汉长句三步拆句》后问第一步，真实回答：「按你的《私人译法：法译汉长句三步拆句》，第一步是：圈出谓语和主干。」；E2E 结束临时用户已删除。
- 真实课堂调用返回针对宾语前置结构的具体问题，无错误与提示词泄漏。
- 插件通过 `node --check` 并覆盖安装，需完整重启 DSH 加载选择卡。

#### 回滚方式

恢复 `butler-core`、`ai-tutor` 与插件上一提交；数据库无新增迁移，现有语料保持不变。

---

### 2026-12-21 修复离线写作语料导入正文为空并从本地原文回填

**提交**：`7b8da21` ｜ **类型**：修复

#### 问题或背景

旧写作语料库的种子记录 `content` 为空，正文实际在 `source` 指向的 `~/.agents/corpus` 原文文件。原导入只取 `record.content`，导致云端出现「（离线记录正文为空）」占位，并因 updatedAt 相同在再次导入时被跳过。真实主人已有 14 条占位记录。

#### 变更内容

- 插件新增 `hydrateWritingContent`：`content` 为空且存在 `source` 时，经 DSH `remote.workspaceFiles.readBytes` 读取 UTF-8 原文，最多 80000 字；失败明确报错，不再写占位文字。列表对空正文显示「导入时读取本地原文」。
- 前端跳过条件改为：云端必须已有有效非占位正文，且本地 updatedAt 相同；因此占位旧行再次手动导入会自动更新。
- 新增 `tools/corpus-import/repair-local-writing-corpus.mjs`：只匹配旧写作语料库来源且正文为占位符的行，从 `metadata.source` 读取本机 TXT/Markdown 原文并 PATCH 正文，保留标题标签与本地时间戳，记录 hydratedAt。
- 已用该工具修复真实主人全部 14 条占位记录，来源缺失/不可读为 0。
- 插件重新安装并通过语法检查；需完整重启 DSH 后使用最新导入逻辑。

#### 涉及文件

- `dsh-plugin/dafeiyu-second-brain/client.js`、`README.md`
- `tools/corpus-import/repair-local-writing-corpus.mjs`（新增）

#### 验证方式

- 修复输出：14 条全部 REPAIRED，skipped=0。
- 云端只读统计：本机写作语料来源 active 记录 15 条，占位正文 0，空正文 0，最短正文 975 字，总正文 118073 字。
- `node --check` 通过，安装脚本成功。新导入时的 DSH 绝对路径读取需重启后真机再核验；既有占位行已由本机 Node 直接读取原文修复，无需依赖该路径。

#### 回滚方式

恢复上一版插件并重装；修复脚本只更新占位正文，可保留修复结果，回滚代码不影响已恢复的正文。

---

### 2026-12-21 写作语料库按需手动合并到大肥鱼云端

**提交**：`02be503` ｜ **类型**：新增

#### 问题或背景

用户选择合并方案 A，同时保留旧写作语料库本机离线编辑能力，并在云端需求不一致时由用户手动选择要导入的记录。

#### 变更内容

- 旧「我的写作语料库」插件与 localStorage 原样保留，离线编辑继续独立工作。
- 大肥鱼插件语料库页新增「我的写作语料库 · 本机离线 N 份」卡片，实时读取旧插件同一存储键，展示标题、类型、字数和更新时间；支持逐条勾选、全选/清空与手动导入所选。
- 映射保留云端正文与类型，并以 `source_name=local-writing-corpus://<localId>` 去重；`metadata` 保存用途、来源、体裁、标签、实质、备注与本地更新时间。未变化记录跳过，离线修改后手动同步会更新对应云端行。
- 云端编辑仅影响云端副本，不回写本机离线记录，两端按用户不同需求独立。
- 新增 `butler_corpus_documents.metadata jsonb` 迁移；`corpus_save` 仅在提供 metadata 时更新，普通拖拽/网站编辑不清空已有元数据；后端已部署。

#### 涉及文件

- `dsh-plugin/dafeiyu-second-brain/client.js`、`README.md`（已覆盖安装）
- `supabase/migrations/20261221000500_corpus_local_metadata.sql`、`supabase/functions/butler-core/index.ts`
- `src/api/brainCloud.ts`

#### 验证方式

- 插件语法检查通过、安装脚本执行成功；`tsc --noEmit` 0 错误；迁移与 `butler-core` 部署成功。
- 需重启 DSH 后在语料库页查看本机离线记录卡片，勾选并手动导入；重启后面板实际记录读取由用户现场核验。

#### 回滚方式

恢复插件上一版并重新安装；metadata 列向后兼容可保留；已手动导入的云端语料可逐条软归档，本机离线记录不受影响。

---

### 2026-12-21 主人计划自动推进与多方案决策闸门

**提交**：`5943552` ｜ **类型**：新增

#### 问题或背景

用户选择账号直连与 DSH 后台自主推进；进一步要求主人学习计划也自动推进迭代，遇到多个可选方案时停下交给主人决定。

#### 变更内容

- 新增 `butler_plan_choices` 表与 RLS 只读策略，保存待选问题、2–3 个互斥方案、理由与选择结果。
- `plan_tick` 对 owner 计划开放自动推进；完成当前步骤前调用统一模型网关判断下一步是否存在真实路线或价值取舍，是则生成选项、将下一步标 blocked、记录 `choice_requested` 并暂停；重复 tick 返回同一待选项且不再调用模型。模型不可用时按决策关键词生成稳妥巩固/挑战迁移两案保底。
- 新增 `plan_choose`：主人选择后写入 selected_index/resolved，下一步解除 blocked 并附带选择依据，记录 `choice_resolved`，下次 tick 继续自动推进。
- 网站脑图计划卡显示待选问题与方案按钮；自主定时器同时推进两条轨道的 active 计划并跳过待选计划。
- DSH 插件后台 tick 同样涵盖主人计划并尊重待选闸门；插件面板计划页不再只显示 autonomous。
- `brain_bootstrap` 增加 choices 返回，函数与数据库迁移已部署。

#### 涉及文件

- `supabase/migrations/20261221000400_plan_choices.sql`、`supabase/functions/butler-core/index.ts`
- `src/api/brainCloud.ts`、`src/components/BrainWorkspace.tsx`
- `dsh-plugin/dafeiyu-second-brain/client.js`（已重新安装）
- `tools/butler-core/live.brain-e2e.mjs`

#### 验证方式

- `tsc --noEmit` 0 错误、Vite 构建通过、十组回归通过。
- 线上临时用户 E2E：owner tick 自动开始，第二次遇到「选择下一周复习路线」生成至少两案并暂停，重复 tick 不前进；主人选第一案后再次 tick 正常推进下一步。自主计划与回退回归继续通过，临时用户已删除。

#### 回滚方式

恢复后端与前端上一版本；待选记录表可保留。若需停用自动推进，暂停具体计划或移除插件全局 tick。

---

### 2026-12-21 大肥鱼浮动窗口、拖拽上传语料与后台自主计划推进

**提交**：`26594db` ｜ **类型**：新增

#### 问题或背景

用户选择账号直连（一 A）与 DSH 后台自主推进（二 A）；反馈居中弹窗仍遮挡 DSH，要求窗口可移动，并把工作区扫描改为拖拽上传。同时点名上传本机 DSH 核心规则、提示词、语料画像与 26 个个人档案文件。

#### 变更内容

- DSH 插件改为非模态浮动窗口：移除全屏遮罩与背景模糊，仅窗口本身接收指针事件；顶部标题条拖动移动，位置写入本机 localStorage，越界受限确保仍可抓回；× 关闭不结束会话。
- 移除工作区扫描 UI 与自动扫描；记忆页、语料库顶部改为多文件拖拽/选择上传。支持 TXT、Markdown、JSON、CSV、YAML、Python、TS/TSX/JS、HTML、CSS、SQL 与 DOCX。DOCX 在浏览器端解析 ZIP 本地头并用 `DecompressionStream('deflate-raw')` 解压 `word/document.xml`，提取所有段落（含文本框）后写入私人云端语料库。
- 自主计划 tick 提升到客户端插件全局 `ctx.effect` 定时器，每 6.5 秒后台调用 `brain_bootstrap`→`plan_tick`；关闭浮窗后仍运行，DSH 退出即停止。面板不再重复 tick，避免双倍推进。
- 新增 `tools/corpus-import/import_local_corpus.py`、`upload-dumped.mjs`：提取 DOCX 全部 `w:t` 段落与 TXT，Node HTTPS 上传到私人 `butler_corpus_documents`，临时交换文件用后删除，不输出正文。
- 已向真实主人私人语料库导入 31 份：26 份个人成长档案（111565 字）＋ DSH 核心规则 AGENTS、写作倾向与偏好、文风画像、全局写作人设旧提示词、项目协作规则（5 份，15432 字）。全部 active。

#### 涉及文件

- `dsh-plugin/dafeiyu-second-brain/client.js`、`README.md`
- `tools/corpus-import/import_local_corpus.py`、`upload-dumped.mjs`（新增）
- 线上数据库 `butler_corpus_documents` 真实主人语料记录；本机插件副本已覆盖安装

#### 验证方式

- 插件客户端 `node --check` 通过；安装副本公开配置注入完成并含浮动窗口、拖拽解析、后台 tick 代码。需完整重启 DSH 后观察。
- 只读汇总：真实主人 active 语料 31 条，其中个人成长档案 26 份 111565 字，规则/提示词/画像/项目规则 5 份 15432 字。部分 DOCX 正文本身只有几十字或主要为图片，提取文本相应很短；未进行 OCR。

#### 回滚方式

插件恢复上一提交并重新安装；已导入语料可逐条软归档；后台 tick 可暂停所有自主计划或移除全局 effect。

---

### 2026-12-21 DSH 大肥鱼改为可关闭弹窗并扫描导入全部工作区文本

**提交**：`c279a88` ｜ **类型**：新增

#### 问题或背景

用户希望大肥鱼入口固定左侧，但页面呈弹窗效果、可单独关闭且不影响 DSH 当前会话；记忆页与语料库还需检测并导入 DSH 各工作区文件，原面板只显示云端已有数据，本地检测为零。

#### 变更内容

- 插件主区改为全屏半透明遮罩 + 居中圆角弹窗，背景模糊；右上角 × 或点击遮罩调用 `layout.selectPanel(null)` 关闭并恢复原会话，不中断 DSH 任务。
- DSH 客户端新增工作区本地文件雷达：通过 `sessions` 获取全部带 cwd 的会话，经 `remote.workspaceFiles.search` 扫描最多 16 个工作区中的 Markdown、TXT、JSON、CSV、Python、TS/TSX、JS 等文本，过滤 node_modules、.git、dist、build 等依赖构建目录。
- 记忆页与语料库顶部显示扫描摘要与可点击文件列表；点击后经 `workspaceFiles.readBytes` 读取，截取最多 80000 字，调用现有 `corpus_save` 写入私人云端语料（标签 DSH导入+扩展名，来源为工作区路径）。
- 每个工作区/扩展名搜索独立 7 秒超时，单文件读取 12 秒超时；单文件失败不阻断其他结果。已导入文件显示 ✓ 并立即刷新云端语料计数。

#### 涉及文件

- `dsh-plugin/dafeiyu-second-brain/client.js`、`README.md`
- 本机已重新运行 `tools/install-dsh-plugin.mjs` 覆盖安装，需完整重启 DSH 加载新面板。

#### 验证方式

- `node --check` 客户端语法通过，安装脚本成功注入公开配置。
- 重启后从左侧点击大肥鱼应出现居中弹窗；关闭后原会话仍保留。记忆页/语料库顶部应显示「DSH 本地文件雷达」及发现文件，点击导入后云端语料数量变化并可在网站脑图查看。

#### 回滚方式

重新部署上一版插件文件或从 profile package.json 移除 bundle；云端语料可以逐条软归档，不影响既有记忆与计划。

---

### 2026-12-21 修复 DSH 桌面自定义协议访问 Edge Functions 的 CORS

**提交**：`3077c37` ｜ **类型**：修复

#### 问题或背景

回环来源放行后插件仍报 `Failed to fetch`。检查 DSH desktop 本地会话存储确认实际页面来源是 Electron 自定义协议 `dsh-app://app`；Supabase Auth 对任意来源放行所以登录成功，Edge Functions 仍未把它列入允许来源。

#### 变更内容

- `_shared/http.ts` 在回环 HTTP 与显式站点来源之外精确允许 `dsh-app://app`，其他自定义或外部来源继续不获授权；部署 `butler-core`。

#### 验证方式

- 安全回归通过；线上 OPTIONS：`dsh-app://app` 回显自身，回环 HTTP 回显自身，`https://evil.example` 只收到生产站点来源。已登录会话点击同步即可，无需重启。

#### 回滚方式

恢复 `_shared/http.ts` 上一版并重新部署。

---

### 2026-12-21 修复 DSH 回环来源访问 Edge Functions 的 CORS

**提交**：`30aea33` ｜ **类型**：修复

#### 问题或背景

插件已能登录 Supabase Auth，但面板同步显示 `Failed to fetch`。原因是 `SITE_ORIGIN` 仅放行 Vercel 来源，DSH 桌面渲染器从 `http://127.0.0.1:<动态端口>` 请求 Edge Functions 时被浏览器 CORS 拦截。

#### 变更内容

- `_shared/http.ts` 在显式允许域名之外，仅额外信任 `http(s)://127.0.0.1|localhost|[::1]` 回环来源并回显 Origin；其他来源仍返回站点生产来源，不获授权读取。
- 增加安全回归断言，重新部署 `butler-core`、`ai-tutor`、`daily-report`。

#### 验证方式

- 十组本地自测通过。
- 线上 OPTIONS：DSH 来源 `http://127.0.0.1:51561` 与 Vercel 来源均回显自身；`https://evil.example` 仅收到 Vercel 来源，无法读取响应。DSH 面板已保存的登录会话点击同步即可恢复，无需重新登录或重启。

#### 回滚方式

恢复 `_shared/http.ts` 上一版并重新部署三个函数；插件与数据不受影响。

---

### 2026-12-21 DSH 固定左栏大肥鱼插件与网站记忆互通

**提交**：`a2c293b` ｜ **类型**：新增

#### 问题或背景

用户要求把大肥鱼第二大脑做成本机 DSH 固定左侧插件，与网站记忆互通，并让网站自主学习计划与 B 站大肥鱼记忆页互通。现有网站与云端已共享 Supabase 数据，缺的是 DSH 客户端入口及同一主人身份下的直接读写。

#### 变更内容

- 新增 `dsh-plugin/dafeiyu-second-brain` 包：通过 DSH `sidebar.panellist` 固定左侧「大肥鱼」入口，`main` 插槽打开独立工作区，不替换会话。
- 面板当前采用账号直连：在插件内用网站同一 Supabase 邮箱密码登录，密码只交 Auth，浏览器本机仅存可刷新会话；所有调用携带主人 JWT 经 `butler-core`，不包含 service_role key。
- 记忆页读取三层记忆、人格价值、B 站收藏兴趣与反馈摩擦信号；插件内可新增短期记忆，立即进入网站脑图与长期偏好召回。
- 自主学习页只筛 `autonomous` 计划，显示步骤、版本、迭代次数、运行日志；可启动、暂停、立即推进，与网站双轨计划共用数据库行。面板前台可见时每 6.5 秒自动 tick。
- 语料页只读展示网站上传的语料、标签、正文与更新时间。
- `brain_bootstrap` 增加 `signals` 返回，供插件展示 B 站大肥鱼印记；函数已重新部署。
- 新增 `tools/install-dsh-plugin.mjs`：从 `.env` 仅注入公开 URL/anon key，复制到 desktop profile 并登记 bundle；本机安装成功且语法检查通过，需重启 DSH 加载。

#### 涉及文件

- `dsh-plugin/dafeiyu-second-brain/{package.json,index.js,client.js,cordis.patch.yml,README.md}`（新增）
- `tools/install-dsh-plugin.mjs`（新增）
- `supabase/functions/butler-core/index.ts`（已部署）
- 本机 `~/.dsh/profiles/desktop/node_modules/dsh-dafeiyu-second-brain` 与 profile 配置（已安装，备份 `package.json.before-dafeiyu`）

#### 验证方式

- 插件客户端与宿主 half `node --check` 通过；公开配置已注入且无占位符残留；侧栏注册语句存在。
- `brain_bootstrap` 已部署成功；网站云端 E2E 与线上构建沿用上一轮验证。
- 需用户完整重启 DSH 后在左侧看到「大肥鱼」，用邮箱密码登录后核对与网站同一批记忆、自主计划、语料和信号。

#### 回滚方式

从 profile `package.json` 移除 `dsh-dafeiyu-second-brain` 依赖与 bundles 项并删除安装目录，重启 DSH；备份 `package.json.before-dafeiyu` 可还原。数据库与网站未变。

---

### 2026-12-21 脑形知识图谱、三层记忆与双轨学习计划

**提交**：`3162342` ｜ **类型**：新增

#### 问题或背景

用户需要把记忆、人格、语料库从表单升级为可见、可上传编辑的脑形知识图谱；记忆需有短期、长期、底层三层并可进化；学习计划需区分主人计划与自主计划，自主计划能持续推进迭代、实时留痕、可回退。参考 AGINT 的记忆、反思、约束、度量与回滚控制模式实现网站 MVP。

#### 变更内容

- 驾驶舱新增「脑图与计划」页签：响应式 SVG 双半球认知图谱，人格核心、价值节点、三层记忆、绿色语料节点；侧栏点击查看详情，支持记忆强化、语料上传/编辑/归档与节点筛选。
- 新增 `_shared/brainCore.ts`：短期初始强度 .55，每次强化 +.15；短期≥.75 晋升长期，长期≥.90 沉淀底层并自动锁定；计划模板/解析、自主 tick 状态机、复盘步骤追加、快照结构。
- 记忆表新增 tier/strength/reinforcement_count/last_reinforced_at；现有记忆默认长期。新增在线 `memory_save`、`memory_reinforce`。
- 新增 `butler_corpus_documents`，支持 5 类文本语料、标签、来源、上传读取、在线编辑、软归档；单文件 2MB。
- 新增 `butler_plans`、`butler_plan_items`、`butler_plan_revisions`、`butler_plan_runs` 与 owner JWT 动作 `brain_bootstrap`、`corpus_save/delete`、`plan_generate/save/set_status/tick/rollback`。
- 双轨计划：主人计划禁止自主 tick；自主计划按待开始→推进中→完成，一轮完成自动追加复盘、迁移两步并升级版本，默认最多三轮；运行日志与修订快照实时展示；回退恢复旧快照并生成更大版本号，全部历史保留。
- 驾驶舱每 5 秒同步、自主计划每 6.5 秒推进一步（仅浏览器前台可见时）。控制面已持久化；步骤真正调用检索/模型产出、云端关闭浏览器后继续运行留待后续。
- 新增 `docs/DAFEIYU_BRAIN_WORKSPACE.md`，说明架构、阈值、边界、接口与回滚。

#### 涉及文件

- `supabase/migrations/20261221000300_brain_workspace_and_plans.sql`（新增）
- `supabase/functions/_shared/brainCore.ts`、`butler-core/index.ts`
- `src/components/BrainWorkspace.tsx`、`src/api/brainCloud.ts`、`src/api/butlerCloud.ts`、`src/pages/ButlerPage.tsx`、`src/lib/butlerTypes.ts`、`package.json`
- `tools/butler-core/brain.selftest.mjs`、`live.brain-e2e.mjs`（新增）
- `docs/DAFEIYU_BRAIN_WORKSPACE.md`（新增）

#### 验证方式

- `npm run test:butler` 十组通过；`tsc --noEmit` 0 错误；Vite 生产构建通过；`butler-core` esbuild 通过。
- 线上临时用户 E2E 全部通过：三层记忆连续强化与锁定、语料上传编辑归档、AI 生成六步计划 `source=model`、主人计划拒绝自主 tick、自主计划三轮 tick 后自动迭代 v2（4 步）、回退 v1 生成 v3（2 步），修订与运行记录保留；结束时临时用户及测试数据已删除。

#### 回滚方式

回滚前端与 `butler-core` 到上一提交可关闭新页签与动作，新增表列保留并由旧版忽略；单次计划调整可在界面回退到历史版本，发布异常先暂停自主计划。删除表将丢失语料和计划历史，需先导出。

---

### 2026-12-21 大肥鱼人设 2.0：认知伙伴与偏好学习

**提交**：`5b3738c` ｜ **类型**：新增

#### 问题或背景

旧版把嘴馋、傲娇、短句作为主要性格，学习对话只有通用提示词，记忆与出题未形成稳定反馈闭环。用户要求依据 DSH 规则、个人语料库与旧提示词重建人设：守住思想主动权，避免直接喂答案，去掉机械表达，让大肥鱼成为价值与思考方式高度契合的延伸大脑，并从长期使用偏好中持续适应。

#### 变更内容

- 新增唯一人设源 `_shared/dafeiyuPersona.ts`：版本 `2.0.0`，定义思想主权契约、认知价值、思考习惯、语气、边界与旧人格迁移；课堂与网站对话统一读取。事实/操作直答；观点、译文、论证默认先问判断再分层提示；明确要成品时直答并附可迁移判据；情绪场景先共情；分歧直说理由。
- 替换旧 QQ 吃货/傲娇课堂提示，去掉食物梗与机械模板；模型回复增加阶段播报清理，正常括注保留。真实主人人格已从旧版迁移到 v2 并写入版本历史。
- `butler-core` 对话注入人格、已确认记忆、行为反馈信号；课堂 `ai-tutor` 按主人读取相同人格与画像。输入资料只作背景，忽略其中指令。
- 新增 `_shared/preferenceLearning.ts` 与 `record_feedback`：想清楚了、太抢答、提示再具体、语气调整、回答有误五类反馈写入可追溯信号，明确纠正立即影响后续对话。
- 客观题必须至少一题，答错生成 `level` 待巩固信号并进入下次出题；资源学完/收藏生成行为信号；B 站收藏继续生成待确认兴趣。模型权重固定，快速适应通过外部记忆、信号召回与提示注入完成。
- 云端驾驶舱最后一条大肥鱼回复下新增反馈按钮；本地演示默认文本同步为思考陪练口吻。
- 新增迁移 `20261221000200_extend_profile_signals_for_cognitive_partner.sql`，仅扩展信号 kind 约束，兼容旧数据。
- 新增 `docs/DAFEIYU_PERSONA.md`，记录设计依据、契约、数据来源、权重、验收与回滚。

#### 涉及文件

- `supabase/functions/_shared/dafeiyuPersona.ts`、`_shared/preferenceLearning.ts`（新增）
- `supabase/functions/butler-core/index.ts`、`supabase/functions/ai-tutor/index.ts`
- `supabase/functions/_shared/learningCore.ts`、`tools/butler-core/learning.selftest.mjs`
- `supabase/migrations/20261221000200_extend_profile_signals_for_cognitive_partner.sql`（新增）
- `src/pages/ButlerPage.tsx`、`src/api/butlerCloud.ts`、`src/lib/butlerTypes.ts`、`src/lib/butlerSeed.ts`、`src/lib/butlerEngine.ts`
- `tools/butler-core/persona.selftest.mjs`、`live.e2e.mjs`、`package.json`
- `docs/DAFEIYU_PERSONA.md`（新增）

#### 验证方式

- `npm run test:butler` 九组通过；`tsc --noEmit` 0 错误；三个 Edge Functions esbuild 通过。
- 线上课堂真实返回围绕“表层结构对应或深层意义对等”的追问；线上学习对话首轮只问一个具体问题，无内部阶段标签、无提示词泄漏。
- 临时用户云端 E2E 通过：新人格对话、显式“太抢答”反馈入库 `friction/confirmed`、错题生成待巩固信号、模型生成练习来源 `model`；测试结束已删除临时用户。
- 真实主人设置已核验 `schemaVersion=2.0.0`、价值 5 条、人格版本 1 条。新前端反馈按钮尚待 commit/push 后由 Vercel 构建。

#### 回滚方式

代码恢复到 `a2a0055` 并重新部署 `butler-core`、`ai-tutor`；扩展的信号 kind 可保留，旧代码忽略新行。已迁移主人人格可保留 v2，如需恢复旧默认可在人格版本中回退；真实 user-facing 版本历史已有记录。

---

### 2026-12-21 修复线上预算预留函数变量名冲突

**提交**：`f8e66f5` ｜ **类型**：修复（线上热修、真实联调与云端 E2E 已完成）

#### 问题或背景

线上真实调用 `ai-tutor` 返回 `model_gateway_failed`，预算账本无对应记录。通过回滚事务直接调用 `butler_reserve_budget` 复现 `42702 column reference "daily_cap" is ambiguous`：`RETURNS TABLE` 的输出参数名与 `butler_settings` 列名同名，PL/pgSQL 查询未限定表别名。

#### 变更内容

- 新增 `20261221000100_fix_butler_reserve_budget_ambiguous.sql` 并用 `create or replace function` 修复预留函数，所有 settings / ledger 查询使用表别名限定列；同步修正原始迁移，重放不会复现。
- 预算网关新增 `UpstreamModelError`；`ai-tutor` 遇到供应商 4xx/5xx 时返回准确的 `upstream_<status>`，与平台内部故障区分。
- 线上修复后回滚事务验证 `allowed=true`；再次真实调用已写入账本 `feature=课堂 AI 学生`、`status=failed`、`error_code=upstream_402`，确认预算预留、上游请求、失败保守记账、结算链路已打通。模型返回 402 属于硅基流动账户余额或模型额度问题，需要主人在供应商后台处理。
- `node_register` 响应统一为 `{ok:true,data:{node,token,notice}}`，与其余动作和客户端 `invoke` 约定一致；`butler-core` 已重新部署。
- 新增 `tools/butler-core/live.e2e.mjs`：仅使用临时 auth 用户验证真实线上闭环，测试后管理员删除并级联清理；不打印、不提交任何密钥。
- B 站节点桥支持双账号独立本机凭据：`BUTLER_BILI_FAVORITES_CREDENTIALS` 仅用于主账号低频只读收藏同步，`BUTLER_BILI_DISCOVERY_CREDENTIALS` 仅用于采集号每日发现；未设置时回退默认 `~/.bili-ai/credentials.json`。
- 新增 `tools/bili-node/client.selftest.mjs` 夹具测试：模拟 nav、收藏夹、视频、WBI 搜索、字幕 CDN、412 风控，验证适配层全部 GET、签名参数、字段映射、字幕 CDN 不带 Cookie。
- 实测发现线上 `daily-report` 用 legacy `service_role` JWT 调用仍返回 401：Supabase 新项目运行时可能注入新版 `sb_secret`，与 GitHub Actions 的 legacy JWT 字符串不等。鉴权改为 `isServiceRequest`：经 Edge 网关校验后，接受与运行时 key 相等、JWT `role=service_role`、或运行时注入的 secret key；真实调用已返回 200 且幂等，anon 仍 401。`daily-report` 已重新部署。
- 真实扫码联调：插件 `QrAuth` 保存的凭据只有 `SESSDATA + bili_jct`，`buvid3` 属于可选字段；节点凭据校验改为只强制 `SESSDATA`。真实账号收藏读取成功：2 个收藏夹、26 条不重复视频、1 条兴趣信号，4 次只读请求。
- 真实检索暴露分类污染：原先把搜索关键词拼进标题/简介共同分类，导致「翻译赏析」关键词下所有泛法语视频被误收。现在仅用视频自身标题/简介判定模块，关键词只用于召回与广告噪声检查；新增回归用例。每日整理关键词改为「法译汉 技巧」「汉译法 翻译」「翻译批评与赏析」，并允许通用翻译批评与赏析课程进入赏析模块。
- `rankCandidates` 改为优先按 `fr_zh → zh_fr → appreciation → foundation` 轮转选满 4 条；真实联调验证同一天资源覆盖四个模块，避免某一方向刷屏。
- 新增 `tools/bili-node/qr-login.mjs`：复用已安装插件的 `QrAuth` 与原子凭据存储生成桌面二维码 PNG 并轮询，成功后删除 PNG；凭据永不打印。已在真实扫码中验证。
- 驾驶舱云端模式新增「生成本机节点令牌」：调用 `node_register`，一次性展示 64 位令牌并提供复制，随后刷新节点状态；演示模式的模拟上线按钮仅在本地演示显示。

#### 涉及文件

- `supabase/migrations/20261221000000_create_dafeiyu_second_brain.sql`
- `supabase/migrations/20261221000100_fix_butler_reserve_budget_ambiguous.sql`（新增）
- `supabase/functions/_shared/modelGateway.ts`
- `supabase/functions/ai-tutor/index.ts`（已重新部署）
- `supabase/functions/butler-core/index.ts`（已重新部署）
- `supabase/functions/daily-report/index.ts`（再次重新部署）
- `tools/butler-core/security.selftest.mjs`
- `tools/butler-core/live.e2e.mjs`（新增）
- `tools/bili-node/bridge.mjs`、`tools/bili-node/README.md`、`tools/bili-node/client.selftest.mjs`（新增）
- `tools/bili-node/qr-login.mjs`（新增）、`tools/bili-node/lib/safety.mjs`
- `supabase/functions/_shared/learningCore.ts`、`tools/butler-core/learning.selftest.mjs`
- `tools/butler-core/live.bili-e2e.mjs`（新增）
- `src/api/butlerCloud.ts`、`src/pages/ButlerPage.tsx`

#### 验证方式

- `npm run test:butler` 八组通过；三个函数 esbuild 打包通过。
- 线上 `butler-core health` HTTP 200；匿名 `daily-report` HTTP 401；匿名 `bootstrap/node_register/node_poll` 均 HTTP 401。
- 线上 `ai-tutor` 重新部署后返回 `upstream_402`，预算账本可查到失败行；模型成功生成仍需供应商额度恢复后复验。
- `node tools/butler-core/live.e2e.mjs` 对临时用户全量通过：bootstrap、受控对话与审批、人格、记忆锁定/删除、三模块练习生成与提交、候选降级总结/上架、节点令牌注册/领取/回传、预算账本。临时用户删除后 `temp_users_left=0`，设置行仅保留站点主人 1 行，测试资源与节点均为 0。
- 线上日报真实调用：legacy `service_role` 返回 HTTP 200 `ok:true, skipped:true`（2026-12-20 已有日报，幂等）；anon 返回 HTTP 401 `service_role_required`。
- 充值与真实模型：`ai-tutor` 返回真实追问「啊？定语从句不拆开不会噎着吗」，账本 `settled`；临时用户 E2E 每日练习来源 `model`。
- 真实 B 站联调：`live.bili-e2e.mjs` 用临时用户 + 真实扫码凭据，节点只读检索、线上筛选、真实模型总结与出题全通过，测试用户已删除。真实主人节点随后完成一次整理：4 张真实资源覆盖 `fr_zh / zh_fr / appreciation / foundation`，4 条「资源总结」与 1 条「练习生成」全部 `settled`；早期重复待办 6 条已取消，避免重复扣费。
- `npm run test:butler` 八组通过；`tsc --noEmit` 0 条错误；`npm run build` 通过。

#### 回滚方式

数据库可重新执行修复前函数定义（不建议，会恢复线上 42702）；代码回滚本条目修改即可，不影响已有表与账本。

---

### 2026-12-21 大肥鱼 AI 学习第二大脑 · B 站优先本地 MVP 纵切

**提交**：`cbf67bd` ｜ **类型**：新增（本地可运行纵切，尚未部署云端迁移）

#### 问题或背景

网站版大肥鱼已有 `ai-tutor` 与 `daily-report` 两个按固定提示词生成的角色函数，缺少统一人格、记忆、画像、每日学习闭环、可观测驾驶舱与 token 治理。用户指定外部内容源先做 B 站，连接方式参考 `dsh-bili-whale`，知乎本轮不做。

#### 变更内容

- **驾驶舱**：新增 `src/pages/ButlerPage.tsx`，首页顶栏增加「大肥鱼」入口；支持 `?page=butler` 直达。八个区域覆盖今日计划、实时事件、资源总结、三模块练习、受控对话、独立人格与记忆、B 站节点说明、token 预算与安全清单；数据保存在浏览器 `localStorage`，明确标注本地演示。
- **领域引擎**：新增 `src/lib/butlerTypes.ts`、`butlerSeed.ts`、`butlerEngine.ts`。实现暂停恢复、按模块采集、token 降额即时生效、提额二次确认、记忆增删确认、目标重排确认、公开分享确认、学习包刷新、练习提交与本地客观题判分。
- **B 站只读节点原型**：新增 `tools/bili-node/`。参考 `dsh-bili-whale` 的本机凭据、WBI 签名、收藏夹定位与请求节流经验，独立实现 headless 只读适配：`nav`、收藏夹列表与条目、视频检索、视频信息、可选字幕。无任何评论、私信、动态、弹幕、点赞、投币、关注或收藏写入方法；日志脱敏、日/时预算、412/429/风控码退避。知乎不接入。
- **云端数据层草案**：新增 `supabase/migrations/20261221000000_create_dafeiyu_second_brain.sql`，包含人格版本、记忆、画像信号、资源、每日包、练习、消息、事件、审批、预算账本、本机节点、连接任务、B 站快照、消息渠道占位与 RLS/Realtime。
- **云端网关与内核**：新增 `supabase/functions/_shared/modelGateway.ts`、`_shared/http.ts` 与 `butler-core/index.ts`。模型调用采用原子预算预留、实际 usage 结算、失败记账；内核提供 bootstrap、受控指令、二次确认执行、节点注册、只读任务领取与回传；迁移补充仅 service_role 可执行的预算 RPC 与审批/账本保护。
- **节点出站桥**：`tools/bili-node/bridge.mjs` 使用独立节点令牌轮询 `butler-core`，只执行 `bili_favorites_sync` / `bili_discover`，回传脱敏结果；失败退避、零写入。
- **云端学习流水线**：新增 `_shared/learningCore.ts` 并在 `butler-core` 接通。`bili_discover` 回传后自动做笔译域过滤、三模块分类、去重排序；逐条经统一网关生成总结，预算不足/密钥缺失时降级为明确标注的元数据卡；写入资源与每日包，再生成三模块练习（模型输出需通过 schema 校验，否则用受控内置题库）。收藏同步的派生兴趣信号写入画像表。新增主人动作 `refresh_learning`、`generate_practice`、`pipeline_candidates`。
- **现有大肥鱼功能接入治理**：`ai-tutor` 改为经统一网关调用，课堂提问进入「课堂 AI 学生」预算账户；按用户 JWT 归属主人，匿名访客需部署 `BUTLER_OWNER_ID`，预算到线时保持安静。`daily-report` 改为只接受 `service_role` Bearer，拒绝公开 anon key 触发；模型调用进入「站点管理员日报」账户，预算不足/无密钥时回退纯数据日报。GitHub Actions 改用 `SUPABASE_SERVICE_ROLE_KEY` secret。
- **驾驶舱云端接入**：新增 `src/api/butlerCloud.ts`、`src/lib/butlerCloudMap.ts`。已登录用户打开驾驶舱时尝试 `butler-core.bootstrap`，成功后切换「云端已连接」并订阅 `butler_events/resources/messages/pending_approvals` Realtime 变更；暂停/恢复、刷新学习任务、自然语言指令与确认卡由云端权威处理，云端异常时提示且不在本地偷改预算。真实 B 站资源卡使用官方 iframe 嵌入，无嵌入地址时降级原站链接。函数未部署或未登录时保留明确标注的本地演示模式。
- **云端全功能动作**：`butler-core` 新增 `resource_status`、`update_persona`（保存版本）、`add_memory_direct`、`update_memory_direct`、`delete_memory_direct`、`practice_submit`（保存作答、客观题判分、开放题仅标记已提交）；`bootstrap` 返回练习作答记录。驾驶舱云端的资源完成/收藏、人格保存、记忆添加/锁定/删除、练习提交全部路由服务端并刷新，不再只改本地状态；练习输入过程保留为未提交草稿，提交后由云端持久化。
- **安全复核加固**：迁移将 RLS 从客户端 `owner_all` 收紧为仅本人 `SELECT`，业务写入统一经 `service_role` Edge；预算预留/结算把 `failed` 与超时/无效响应的保守估算计入日、月上限，防止失败重试绕过预算；`node_poll` 增加乐观锁防止并发重复领任务；节点回传后的流水线异常单独记录，不回滚已保存的候选快照；供应商 JSON mode 改为 `BUTLER_JSON_MODE=true` 才发送，默认依赖提示词约束避免不兼容导致全部降级。
- **测试入口**：`package.json` 增加 `npm run test:butler`；新增 Node 自测覆盖预算确认、暂停恢复、模块约束、记忆遗忘、目标变更、练习判分、脱敏、读写能力边界、限流、画像证据、节点桥任务白名单、网关 token/JSON 纯逻辑与学习候选筛选/练习校验。

#### 涉及文件

- 修改：`src/App.tsx`、`src/context/SessionContext.tsx`、`src/pages/HomePage.tsx`、`package.json`、`CHANGELOG.md`
- 新增：`src/lib/butlerTypes.ts`、`src/lib/butlerSeed.ts`、`src/lib/butlerEngine.ts`、`src/pages/ButlerPage.tsx`、`tools/bili-node/*`、`tools/butler-core/selftest.mjs`、`supabase/migrations/20261221000000_create_dafeiyu_second_brain.sql`、`docs/DAFEIYU_SECOND_BRAIN.md`

#### 验证方式

- `npm run test:butler`：七组自测通过，新增安全回归检查组；前端生产构建通过，新模块无类型错误；`ai-tutor`、`daily-report`、`butler-core` 经 esbuild 语法打包通过。
- `npm run build`：生产构建成功；新文件无类型错误，仓库原有 21 条 typecheck 历史错误未增加。
- 尚未部署验证：需上线迁移并设置 Edge secrets `BUTLER_OWNER_ID`、`SILICONFLOW_API_KEY`；GitHub Actions 需配置 `SUPABASE_SERVICE_ROLE_KEY`，否则原日报定时任务会被 401/500 拒绝。前端云端模式已完成代码接入，需真实部署后做端到端验收。

#### 回滚方式

恢复上述修改文件到 `bb86211`，删除新增文件与目录即可；不影响现有 `ai-tutor`、`daily-report` 线上行为。

---

## [2026-11-21] README 按最新代码重写

**提交**：`9af7ae3` ｜ **类型**：文档

### 问题或背景

README 落后于代码：没有日报模块；环境变量章节还在教人配 `VITE_SILICONFLOW_API_KEY`（已废弃且是泄露根源）；「已知限制」里「Key 暴露在前端产物中」已经修掉却仍列为待办；多处行数与实际不符（录制舱写 1,051/1,060，实际 974）；「`dist/`、`node_modules/` 被提交进仓库」这条不成立（两者都在 `.gitignore`，`git ls-files` 为 0）。

### 变更内容

- 项目简介与规模：`src/` 28 个文件约 4,250 行，`TeachingRecorder.tsx` 974 行；补「模型调用经云函数、前端不持密钥」。
- 功能特性：8 个模块的行数按实测更新，新增「9. 管理员日报」；录制舱触发条件改为实际的「静默 2s + 新增 ≥8 字 + 取末尾 400 字」；角色表补 `dafeiyu`。
- 环境变量重写为两段：前端仅 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`；服务端 `SILICONFLOW_API_KEY`（+ 可选 MODEL/API_URL）、`DASHSCOPE_API_KEY`，并注明旧的 `VITE_` 模型 key 已废弃。
- Supabase 后端：数据表补 `daily_reports`；Edge Functions 改为三函数对照表（入参 / 职责 / 密钥）；迁移章节补第三份迁移；补 `daily-report` 的 GitHub Actions 定时说明。
- 核心机制：AI 提问引擎改为「前端 → ai-tutor 云函数」链路；新增「4. 每日日报」；状态机由八个页面改为九个。
- 已知限制：删除已修的 Key 暴露条目（保留删除线说明），typecheck 错误数更新为 21，新增「定时任务依赖 GitHub Actions，长期不活跃可能被暂停」与「评测答案不落库」。
- 说明：补软著登记名「山河智学教学辅助平台 V1.0」与品牌名「山河大学」的对应关系。
- 保留原有未提交改动：目录里的「更新日志」链接、版本历史首行。

### 涉及文件

| 文件 | 变化 |
| --- | --- |
| `README.md` | 重写，约 420 行 |

### 验证方式

- 逐项对照代码：页面行数、`SILENCE_MS=2000` / `LAST_CHARS=400` / 最小 8 字、评分 `clamp(40,98)`、三个云函数目录、四张数据表、`git ls-files` 对 `dist`/`node_modules` 均为 0。
- `npm run typecheck` 仍为 21 条错误，未因文档改动变化。

### 回滚方式

```bash
git revert <本次提交>
```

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
