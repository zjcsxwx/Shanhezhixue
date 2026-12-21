# dsh-dafeiyu-second-brain

大肥鱼 AI 学习第二大脑的 DSH 固定左侧栏插件。点击左侧「大肥鱼」后在当前界面上方打开弹窗，原会话继续保留。

当前面板为独立浮动窗口：顶部标题条可按住拖动，位置记在本机，窗口外的 DSH 会话保持可操作，右上角 × 关闭后不结束任何任务。

## 连接方式

当前版本使用账号直连：在插件面板内用与网站相同的 Supabase 邮箱和密码登录。密码只提交给 Supabase Auth，插件本机只保存刷新会话；Edge Functions 使用与网站相同的主人 JWT。数据读写仍由 `butler-core` 与 RLS 约束。

面板与网站共享以下线上数据：

- 记忆：读取三层记忆、人格价值与反馈/兴趣信号；在面板里新增的短期记忆立即出现在网站脑图。
- 自主学习计划：只显示 `plan_type=autonomous` 的计划，可启动、暂停、推进、查看实时运行记录；与网站双轨计划是同一批数据库行。
- 语料：查看网站上传的语料文本与标签。
- 拖拽上传：记忆页与语料库顶部提供拖放区，可一次拖入多个 TXT、Markdown、JSON、CSV、代码文本或 DOCX。DOCX 在浏览器端解压读取 `word/document.xml` 正文；文本截取最多 80000 字后写入同一私人云端语料库，网站脑图立即可见。
- 后台自主推进：DSH 运行且前台可见时，客户端插件每 6.5 秒在后台检查一个 active 的自主计划并 tick，无需打开弹窗；窗口关闭后仍继续，DSH 退出即停止。

## 安装与配置

源码目录的 `client.js` 含 `__SUPABASE_URL__` 与 `__SUPABASE_ANON_KEY__` 占位符。安装脚本 `tools/install-dsh-plugin.mjs` 从 `project/.env` 注入公开的 URL 与 anon key，复制到 DSH desktop profile 并登记 bundle。安装或更新后需完整重启 DSH。

## 安全边界

- 仅使用公开 anon key 与用户登录会话，不包含 service_role key。
- 会话保存在 DSH 本轮 profile 的 localStorage；退出登录会清除本地会话。
- 插件无权限直接写数据库，所有动作经主人 JWT 校验的 Edge 网关。
- 当前只支持邮箱密码登录；若账号只用邮箱验证码，需要改用后续的配对码方案。
