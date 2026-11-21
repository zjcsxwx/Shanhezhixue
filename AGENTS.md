# 项目约定（AI 协作说明）

本工作区同时存在多份历史快照，容易混淆。协作时请遵守以下约定。

## 1. 主线目录

- **唯一开发主线：`project/`**
- `20260610v0/`、`backup/`、`3.23备份/`、`project2/`、`project(1)/` 均为历史快照，不要在其上继续开发
- 主线最新状态以 `project/` 的 git 记录为准：`git -C project log --oneline`

## 2. 每次改代码必须写更新日志

- 位置：`project/CHANGELOG.md`
- 时机：与代码改动**同一次提交**
- 每条至少包含：提交 hash（提交前写「待提交」，提交后回填）、类型、问题背景、变更内容、涉及文件、验证方式、回滚命令
- 纯文档改动可只记一行，不需要完整模板

## 3. 环境与部署

- 本地：`npm run dev`（`.env` 是构建期注入，改完必须重启）
- 线上：Vercel（`shanhezhixue.vercel.app`），环境变量在 Vercel 后台配置，改完必须 Redeploy
- 不要把 `dist/` 直接部署：仓库里的 `dist/` 是旧构建，且旧包中残留硬编码的 API Key

## 4. 已知问题

见 `project/README.md` 的「已知限制与待办」与 `版本对比.md`。
