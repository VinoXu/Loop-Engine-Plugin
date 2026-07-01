# 配置参考

本文档说明 `loop.config.js` 的全部字段。TypeScript 类型定义见 [`src/types.ts`](../src/types.ts) 中的 `LoopConfig`。

## 配置文件位置

- 配置文件放在**消费项目根目录**，不在 `loop-engine-plugin` 包内
- 默认文件名：`loop.config.js`
- 可通过 CLI 指定：`loop-engine run -c ./config/loop.config.js`

## 完整示例

参见 [shared/templates/loop.config.example.js](../shared/templates/loop.config.example.js)。

## 字段说明

### `framework`

| 值 | 说明 |
|----|------|
| `'auto'` | 自动探测（默认） |
| `'vue3'` | Vue 3 项目 |
| `'react'` | React 项目 |

### `triggers`

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `watch` | `boolean` | `true` | 是否启用 `loop-engine watch` |
| `gitCommit` | `'light' \| 'off'` | `'light'` | Git commit 时触发模式 |
| `gitPush` | `'full' \| 'off'` | `'full'` | Git push 时触发模式 |
| `webhook.enabled` | `boolean` | `false` | 是否启用 CI Webhook |
| `webhook.secretEnv` | `string` | — | Webhook 密钥环境变量名 |

### `checks`

各检测项均为可选。未配置或 `enabled: false` 时跳过。

| 键 | 字段 | 说明 |
|----|------|------|
| `lint` | `command`, `autofix`, `autofixCommand` | Lint 命令；`autofix: true` 时 A 类问题可自动 `--fix` |
| `typecheck` | `command` | 类型检查 |
| `unit` | `command` | 单元测试 |
| `e2e` | `command`, `enabled` | E2E（Playwright 等），默认 `enabled: false` |
| `contract` | `openapi`, `enabled` | OpenAPI 契约校验 |
| `visual` | `enabled` | 视觉回归（预留） |

**light 模式**仅执行 `lint` + `typecheck`。**full 模式** additionally 执行 `unit`、`e2e`（若已启用）。

### `prd`

| 字段 | 类型 | 说明 |
|------|------|------|
| `file` | `string` | 项目已有 PRD 文档路径（Markdown / JSON / YAML / OpenAPI） |
| `enabled` | `boolean` | 是否启用 PRD 检测，默认 `true`（有 `file` 时） |

> **重要**：插件只读取 PRD，不会创建 PRD 文件。路径不存在时会产生 B 类问题。

支持格式：`.md`、`.json`、`.yaml` / `.yml`。

### `autoFix`

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `enabled` | `boolean` | `true` | 是否启用 A 类自动修复 |
| `maxRetries` | `number` | `3` | 修复后复测的最大重试次数 |
| `maxFiles` | `number` | — | 单次修复涉及的最大文件数（可选） |
| `allowSnapshotUpdate` | `boolean` | `false` | 是否允许更新测试快照 |
| `eslintRulesWhitelist` | `string[]` | 见默认配置 | 明确归类为 A 类的 ESLint 规则 ID |

### `llm`

| 字段 | 类型 | 说明 |
|------|------|------|
| `enabled` | `boolean` | 是否启用 LLM 修复建议 |
| `configFile` | `string` | LLM 配置文件路径，默认 `./loop.llm.config.js` |

LLM 配置见 [loop.llm.config.example.js](../shared/templates/loop.llm.config.example.js)。

### `notify`

| 字段 | 说明 |
|------|------|
| `feishu.webhookEnv` | 飞书 Webhook 环境变量名，如 `LOOP_FEISHU_WEBHOOK` |
| `wecom.webhookEnv` | 企业微信 Webhook 环境变量名，如 `LOOP_WECOM_WEBHOOK` |

Webhook URL 应通过环境变量注入，**不要**写入配置文件或提交到 Git。

### `git`

| 字段 | 默认 | 说明 |
|------|------|------|
| `autoCommit` | `false` | 自动修复后是否自动 git commit |
| `commitPrefix` | `'[loop-engine]'` | 自动提交消息前缀 |
| `forbiddenBranches` | `['main','master','release/*']` | 禁止自动修复的分支 |
| `fixBranchPrefix` | `'loop/fix-'` | 自动修复分支前缀 |

### `report`

| 字段 | 默认 | 说明 |
|------|------|------|
| `dir` | `'.loop-engine/runs'` | 运行报告目录 |
| `servePort` | `9321` | `loop-engine report --serve` 端口 |

## 运行产物

每次运行在 `.loop-engine/runs/<runId>/` 下生成：

| 文件 | 说明 |
|------|------|
| `report.json` | 运行摘要（状态、问题列表、修复记录） |
| `blockers-review.md` | B 类阻塞时的审阅报告 |
| `improvement-plan.json` | B 类改进方案模板 |

`.loop-engine/runs/` 与 `LATEST_BLOCKER` 指针应加入 `.gitignore`（`init` 会自动追加）。

## 不应提交的文件

| 文件 | 原因 |
|------|------|
| `loop.llm.config.js` | 可能含 API 配置 |
| `.env.loop.llm` | 含 API Key |
| `loop.config.generated.js` | Auto 探测生成的临时配置 |
| `.loop-engine/secrets/` | 密钥目录 |

## Auto 探测逻辑

无 `loop.config.js` 时，引擎会：

1. 读取 `package.json` 的 `scripts`
2. 匹配常见脚本名（`lint`、`typecheck`、`test`、`e2e` 等）
3. 检测包管理器（npm / pnpm / yarn）
4. 识别框架（Vue / React）与打包工具（Vite / Webpack）
5. 生成 `loop.config.generated.js` 供确认

使用 `loop-engine detect` 预览探测结果。

## 环境变量汇总

| 变量 | 用途 |
|------|------|
| `LOOP_LLM_API_KEY` | LLM API 密钥 |
| `LOOP_LLM_BASE_URL` | LLM API 地址 |
| `LOOP_LLM_MODEL` | LLM 模型名 |
| `LOOP_FEISHU_WEBHOOK` | 飞书通知 |
| `LOOP_WECOM_WEBHOOK` | 企业微信通知 |
| `LOOP_WEBHOOK_SECRET` | CI Webhook 鉴权 |
