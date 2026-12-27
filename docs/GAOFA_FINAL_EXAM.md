# 高级法语期末考试（B4L4）备考更新

> 更新时间：2026-12-27。目标由「法语笔译理论与实践考试」切换为「高级法语期末考试」，命题依据为老师发来的《高法期末考试复习题型.docx》，参考教材为《法语综合教程4（第二版）学生用书.pdf》。

## 一、题型与分值（真源：题型文档）

| 部分 | 题号 | 题型 | 题数 | 分值 | 作答形式 |
| --- | --- | --- | --- | --- | --- |
| Vocabulaire | 1 | 复合名词复数 | 10 | 10（每题 1 分） | 写出复数形式（填空，自动判分） |
| Vocabulaire | 2 | 选词填空 | 5 | 5（每题 1 分） | 8 选 5 填空（自动判分） |
| Grammaire | 3 | Ne（赘或否） | 10 | 10（每题 1 分） | 四选一：否定词 ne / 赘词 ne / ne…que / 疑问 ne |
| Grammaire | 4 | 时态填空（必考先将来时） | 10 | 10（每题 1 分） | 动词变位填空（自动判分） |
| Traduction | 5 | 法译汉 | 10 句 | 20（每句 2 分） | 主观，对照参考译文自评 |
| Traduction | 6 | 汉译法 | 10 句 | 20（每句 2 分） | 主观，对照参考译文自评；考课后句与对应句型结构 |
| Lecture | 7 | 阅读理解 | 2 篇 | 25 | 主观简答，对照参考答案自评 |
| **合计** |  |  | **57 题** | **100 分** | 客观 35 分自动判分 + 主观 65 分对照自评 |

题型文档标题为「高法 期末考试 B4L4 考生词」；教材第 4 课为《Un bon médecin》，词汇表与课文（PDF 76–80 页 / printed 63–67）是选词填空与法译汉的主要来源。

## 二、教材定位（PDF 页码 = printed 页码 + 13）

- 目录与总览：PDF 10–12 页（Sommaire）。全书 345 页，342 页有可提取文字（PDF 1、2、13 无文字层），提取 642,880 字符。
- B4L1–L3 课后汉译法句：PDF 31–32 页（printed 18–19，10 句）、PDF 52 页（printed 39，12 句）、PDF 72–73 页（printed 59–60，10 句），共 32 句并各有指定表达。
- L2 语法《« Ne » négatif et « ne » explétif》：PDF 43–44 页（printed 30–31）规则与练习 I/II/III。
- L4 词汇：PDF 78–80 页（printed 65–67）；选词填空词库取自 chasse-neige / praticable / flocon / frayeur / chalet 等。
- L4 语法《Les noms composés et leur pluriel》：PDF 82–84 页（printed 69–71）规则、例外与练习 I–IV；《Deux propositions relatives spéciales》在 PDF 84–86 页（printed 71–73）。
- 先将来时：教材仅在 PDF 324 页（printed 311，Leçon 14 练习 VI）出现显式练习「Ils (s’arranger, au futur antérieur) entre eux.」；本模拟卷时态填空 10 题按考纲「必考先将来时」编写，第 7 题即教材原题，其余为同考点原创句。

## 三、题库与边界

- 复合名词复数 10 题、选词填空 5 题、Ne 赘或否 10 题、时态填空 10 题：均为可自动判分的客观题（选择题 + `acceptedAnswers` 填空）。
- 法译汉 10 句：取自 B4L4 课文原句（Texte A / Texte B），参考译文为练习用译文。
- 汉译法 10 句：考纲范围是「第三册第 8 课到第四册第 3 课课后汉译法句」。目前只收到第四册 PDF，因此题库使用**第四册 L1–L3 的真实课后原句**（L1 3 句 + L2 4 句 + L3 3 句），未编造第三册第 8–14 课内容。补充第三册 PDF 后可扩展为整范围随机抽题。
- 阅读理解 2 篇：原创练习短文（Le médecin de campagne / Publicité et esprit critique，非教材原文），用于匹配 2 篇 25 分题型；参考答案与给分点在题内。
- 参考译文不是教材唯一标准答案；先将来时等语法以标准现代法语为准，若任课教师另有口径以课堂要求为准。

## 四、网站更新

- 云端真实数据（Supabase 直连 SQL，2026-12-27）：
  - `butler_settings.goal.title` 更新为「高级法语期末考试」，`currentLevel` 更新为「法语专业在读，备考高级法语期末考试」。
  - 新教材《教材 · 法语综合教程4（第二版）学生用书》入库 `butler_corpus_documents`（active，knowledge，345 页、646,844 字符含页标记），并写入 `butler_textbook_pages` 345 行（342 行非空，prep_status=unprepared / test_status=untested，未伪造准备或掌握）。
  - 旧的 7 份《笔译理论与实践》知识层教材置 `archived`（保留页面与记录）；旧的两张 draft 计划置 `archived`。
  - 新教材登记为 `butler_resources` 文档资源（evidence=full，私有）。
  - 新全真模拟卷写入 `butler_exam_papers`：`exam_type=高级法语期末考试`、120 分钟、57 题、100 分、ready；含 10 个知识点、客观/主观标记与 `acceptedAnswers`。
- 前端：
  - `ExamStudio` 新增首选模板「高级法语期末 · 100分」，默认 title/examType/时长/蓝图改为新考试；推荐与三方案只针对当前高级法语试卷（旧笔译卷作为历史保留）。
  - 云端不可用时 `ExamStudio` 回退到 `GaofaOfflineExam` 离线冲刺工作台（客观题本地自动判分、主观题参考对照自评、localStorage 草稿与交卷状态）。
  - 填空题支持单行输入；`examCloud.ExamQuestion` 新增 `answerMode / acceptedAnswers / wordBank / hint`。
  - 大肥鱼头部、本地演示种子与计划默认名同步为高级法语期末。
- 后端（exam-core / butler-core 已部署新版本）：
  - `DEFAULT_BLUEPRINT` 改为 7 类 57 题 100 分；`parseBlueprint` 上限 40→80，`validateExamPayload` 上限 48→80，支持蓝图 `objective` 标记下的 `answer_mode=fill` 与 `acceptedAnswers` 判分；
  - 出卷提示词改为高级法语期末命题规则（7 类题型规则、客观题填/选、主观题参考与量规），`maxTokens` 8192、超时 118s；题量 >30 时不做额外补题，避免 57 题固定蓝图被追加题目改变满分；
  - `modelGateway` 的 maxTokens 上限 4096→8192；`DEFAULT_GOAL` 与若干提示词改为高级法语期末。

## 五、验证

- 题库 + 判分纯逻辑（Node/esbuild）：7 类题数/分值合计 57 题 100 分；35 道客观题全对=35/35；大小写/无冠词/无重音/首尾空格变体接受；空答 0/35；故意 3 错=32/35。PASS。
- `examCore` 纯逻辑：7 类蓝图解析、`accepted_answers` 填空验证、`gradeObjective` 填对得分/错答反馈/主观 ungraded。PASS。
- `npm run test:butler`：全部 15 组自测通过（含更新后的默认目标断言）。exit 0。
- `npm run typecheck`：仍有仓库既有 25 处错误（BrainWorkspace 未使用项、ExamStudio 既有 `grades`、TeachingRecorder、AssessmentPage 等），本次新增文件无类型错误。
- `npm run build`：构建成功（TEMP 指向工作区临时目录绕开系统临时目录清理失败）；产物 `dist/assets/index-*.js` 已更新（dist 仅本地验证，未手动部署）。
- 无头 Edge 实测 `vite preview`：点击「备考工作台」渲染高级法语期末全真模拟卷，题号 Q1–Q35、4 个客观题分区、输入 `les passeports` 后计数 1/57、交卷显示「已交卷 · 客观题 1/35」与第一题解析、输入框禁用、localStorage 写入。PASS。
- Supabase Edge Functions：`exam-core` v66、`butler-core` v73 已部署（Management API，ACTIVE）。

## 六、当前环境阻断（未完成项）

- Supabase 数据面（`/rest/v1`、`/auth/v1`、`/functions/v1`、`/storage/v1`）对所有请求返回 **402**：`Service for this project is restricted due to ... exceed_egress_quota. The project owner must upgrade their plan or remove spend caps to restore service.`
- 因此本次无法通过 REST/Edge 实际执行 `exam_bootstrap / exam_generate / exam_submit` 做云端 E2E，也无法让前端登录后在云端读取新教材/新试卷；前端已增加本地离线冲刺模式保证页面可用。
- 数据面恢复（升级套餐或 Supabase 侧解除 egress 限制/配额重置）后，无需改代码即可读取已入库的目标、教材与 57 题模拟卷；但本次未验证真实云端提交与评分路径。
- 需要的后续补录：第三册第 8–14 课 PDF（用于补全汉译法考纲范围）。教材其余 345 页的逐页模型准备（prep_status）因模型网关需经被限流的 Supabase Edge 而暂未生成，当前为 unprepared；未伪造 prepared 或 mastery。

## 七、2026-12-27 增强：独立离线页支持 AI 评分与答题导入导出

- 独立页 [public/gaofa-final.html](../public/gaofa-final.html)（同步输出到工作区 `交付物/高级法语期末考试复习.html`）新增：
  - 「AI 评分设置」标签：可配置任意 OpenAI 兼容的 Chat Completions 地址、模型与 API Key（默认预设 SiliconFlow DeepSeek-V3 / DeepSeek 官方 deepseek-chat / 自定义），配置和 Key 只存本机 localStorage；点击「AI 帮我评主观题」后分法译汉、汉译法、阅读理解三段调用模型，按题目、原文、参考答案、给分点与实际作答返回 0–maxScore（0.5 取整）分数和中文反馈，显示在每题卡片与顶部总分（客观自动分 + AI 主观分）。未作答按 0 分；模型漏评会明确报错并保留已完成评分。
  - 「导出答题记录」：下载 JSON（answers/submittedAt/aiGrades/aiSummary），可保存或发给 AI；「导入答题记录」选择该 JSON 即可恢复答案与 AI 评分；「导出 AI 评分包」：下载只含主观题题干、原文、用户作答、参考答案与给分点的 JSON，便于无 API Key 时发给 AI 评分，再把含 `aiGrades` 的 JSON 导入。
  - 提示：AI 评分请求会把题目、参考与作答发送到用户配置的第三方 API；答案仍只在本机 localStorage 保存。
- 网站主应用在云端不可用（`ExamStudio` 非 cloudMode）时自动跳转到 `/gaofa-final.html`，不再显示旧的自评版离线组件。
- 验证：无头 Edge 以 `file://` 打开独立页，模拟 `fetch` 返回评分 JSON，4 个已答题（1 客观 + 3 主观）下 AI 给 22 道主观题评分、主观 8.5/65、总分 9.5/100；导出→清空→导入后答案 4 题与 22 条 AI 评分完整恢复；按钮/标签/AI 设置切换均通过。
