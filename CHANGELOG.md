# Changelog

本文件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/) 格式。

## [0.2.0] - 2026-07-01

### Added

- 编辑器无关的前端 Loop 引擎：检测 → 分类 → 有条件修复 → 复测
- Auto 零配置探测（`package.json` 脚本、框架、包管理器）
- A/B 问题分类与 B 类人工确认流程（`blockers-review.md` + `improvement-plan.json`）
- CLI：`run`、`detect`、`init`、`watch`、`confirm`、`review`、`report`
- 可选 LLM 修复建议、飞书 / 企业微信 Webhook 通知
- Vite / Webpack 适配器与示例配置

### Changed

- 完善开源文档与 CI 工作流
