# loop-engine-plugin

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**编辑器无关的前端质量 Loop 引擎**：自动检测 → 智能分类 → 有条件修复 → 复测 → 失败回滚。B 类业务/测试问题会暂停并生成人工审阅报告，避免 AI 或脚本误改业务逻辑。

## 特性

- **零配置启动**：无 `loop.config.js` 时自动探测 `package.json` 脚本、框架与包管理器
- **A / B 双轨分类**：A 类（lint 等）可自动修复；B 类（E2E、单测、PRD、契约）必须人工确认方案
- **PRD 感知**：读取项目已有 PRD 文档路径，插件**不会**替你创建 PRD
- **可观测**：每次运行生成 `report.json`；B 类阻塞时输出 `blockers-review.md` 与 `improvement-plan.json`
- **可选增强**：LLM 修复建议、飞书 / 企业微信通知、Git 钩子、文件监听、CI Webhook
- **框架适配**：Vite、Webpack；示例覆盖 Vue 3、React、纯 CLI 项目

## 工作原理

```
IDLE → COLLECTING → ANALYZING
  → (无问题) → DONE
  → (B 类) → BLOCKED → 生成审阅报告 → [人工确认] → 按方案改代码/PRD → 重新 Loop
  → (A 类) → AUTO_FIXING → RETESTING
       → (通过) → DONE
       → (失败且未超限) → AUTO_FIXING
       → (超限) → ESCALATED
```

详细规则见 [docs/RULES.md](docs/RULES.md) 与 [docs/STATE_MACHINE.md](docs/STATE_MACHINE.md)。

## 安装

### 作为 npm 包（推荐）

在**你的前端项目**根目录安装：

```bash
npm install -D loop-engine-plugin
# 按需安装 peer 依赖
npm install -D eslint @playwright/test vite
```

### 从源码开发

```bash
cd loop-engine-plugin   # 进入克隆或解压后的项目目录
npm install
npm run build
npm link   # 可选：全局链接 CLI，便于本地调试
```

## 快速开始

### 1. 零配置试运行

在项目根目录直接执行（会自动探测并生成 `loop.config.generated.js`）：

```bash
npx loop-engine run
```

轻量模式（仅 lint + typecheck）：

```bash
npx loop-engine run --light
```

查看探测结果、不执行检测：

```bash
npx loop-engine detect
npx loop-engine detect --write-config   # 写入 loop.config.generated.js
```

### 2. 初始化配置文件

```bash
npx loop-engine init
```

会在项目根目录创建：

| 文件 | 说明 |
|------|------|
| `loop.config.js` | 主配置（检测命令、触发器、PRD 路径等） |
| `loop.llm.config.example.js` | LLM 配置示例 |
| `.env.loop.llm.example` | LLM 环境变量示例 |

并自动向 `.gitignore` 追加敏感与运行产物路径。

### 3. 在 package.json 中添加脚本

```json
{
  "scripts": {
    "loop": "loop-engine run",
    "loop:light": "loop-engine run --light",
    "loop:detect": "loop-engine detect"
  }
}
```

之后即可：

```bash
npm run loop:light
npm run loop
```

## CLI 命令

| 命令 | 说明 |
|------|------|
| `loop-engine run` | 执行一轮 Loop |
| `loop-engine run --light` | 轻量模式（lint + typecheck） |
| `loop-engine detect` | 仅探测，不执行检测 |
| `loop-engine init` | 初始化配置模板 |
| `loop-engine watch` | 监听文件变更触发轻量 Loop |
| `loop-engine confirm --run <id>` | 确认 B 类改进方案后继续 |
| `loop-engine review` | 查看最近一次 B 类阻塞报告路径 |
| `loop-engine report --serve` | 启动本地报告看板 |
| `loop-engine webhook --port 9322` | 启动 CI Webhook 接收服务 |

完整选项：

```bash
loop-engine run --help
```

## 配置说明

主配置文件位于**项目根目录**（不在 npm 包内）。完整字段说明见 [docs/CONFIGURATION.md](docs/CONFIGURATION.md)。

最小示例：

```javascript
/** @type {import('loop-engine-plugin').LoopConfig} */
export default {
  framework: 'auto',

  checks: {
    lint: { command: 'npm run lint', autofix: true },
    typecheck: { command: 'npm run typecheck' },
    unit: { command: 'npm test' },
    e2e: { command: 'npx playwright test', enabled: false },
  },

  prd: {
    file: './docs/PRD.md',  // 项目已有 PRD，插件不创建该文件
    enabled: true,
  },

  autoFix: {
    enabled: true,
    maxRetries: 3,
    allowSnapshotUpdate: false,
    eslintRulesWhitelist: ['quotes', 'semi', 'no-unused-vars'],
  },

  report: { dir: '.loop-engine/runs', servePort: 9321 },
};
```

模板文件：[shared/templates/loop.config.example.js](shared/templates/loop.config.example.js)

## B 类阻塞与人工确认

当检测到 B 类问题（E2E 失败、单测失败、PRD 冲突等）时，引擎会：

1. 暂停自动修复
2. 在 `.loop-engine/runs/<runId>/` 生成：
   - `blockers-review.md` — 问题审阅报告
   - `improvement-plan.json` — 改进方案模板
3. （可选）推送飞书 / 企业微信通知

处理流程：

```bash
# 1. 查看报告
loop-engine review

# 2. 编辑 improvement-plan.json（填写 planSummary、steps，设 approved: true）

# 3. 确认方案
loop-engine confirm --run <runId>

# 4. 按方案修改代码或 PRD 后重新运行
npm run loop
```

## Git 钩子（可选）

`init` 后参考 [shared/templates/husky/](shared/templates/husky/) 配置 husky：

- `pre-commit` → `loop-engine run --light`
- `pre-push` → `loop-engine run`（全量）

## LLM 可选集成

1. 复制 `loop.llm.config.example.js` → `loop.llm.config.js`
2. 复制 `.env.loop.llm.example` → `.env.loop.llm` 并填入 API Key
3. 在 `loop.config.js` 中设置 `llm.enabled: true`

默认 **不自动应用** LLM 补丁（`autoApply: false`），仅生成修复建议。

## 通知（可选）

通过环境变量配置 Webhook，**不要**将 URL 或 Token 写入配置文件或提交到 Git：

```bash
export LOOP_FEISHU_WEBHOOK=<your-feishu-webhook-url>
export LOOP_WECOM_WEBHOOK=<your-wecom-webhook-url>
```

## 示例项目

本仓库 `examples/` 目录提供示例配置：

| 目录 | 场景 |
|------|------|
| [examples/vite-vue3](examples/vite-vue3) | Vite + Vue 3 |
| [examples/vite-react](examples/vite-react) | Vite + React |
| [examples/cli-only](examples/cli-only) | 纯 CLI，无构建工具 |

```bash
npm run loop:demo:vue
npm run loop:demo:react
npm run loop:demo:cli
```

## 仓库结构

```
loop-engine-plugin/
├── bin/                    # CLI 入口
├── src/
│   ├── cli/                # 命令行
│   ├── core/               # 引擎、采集、分类、修复
│   ├── adapters/           # Vite / Webpack 适配
│   ├── config/             # 默认配置
│   └── llm/                # LLM 修复建议
├── shared/templates/       # init 模板、husky 钩子
├── examples/               # 示例 loop.config.js
├── docs/                   # 设计文档
├── LICENSE
├── CONTRIBUTING.md
└── CHANGELOG.md
```

## 开发

```bash
npm install
npm run build      # 编译到 dist/
npm run dev        # watch 模式
npm test           # vitest
```

## 发布 checklist

1. 确认 `.gitignore` 已排除 `node_modules/`、`.env*`、`loop.llm.config.js`、`.loop-engine/`
2. `git init && git add . && git commit -m "chore: initial open source release"`
3. 在代码托管平台创建**私有或公开**仓库并 push（仓库 URL 由你自行决定，无需写入本项目文件）
4. （可选）`npm publish` 发布到 npm

## 相关文档

- [配置参考](docs/CONFIGURATION.md)
- [A/B 判定规则](docs/RULES.md)
- [状态机](docs/STATE_MACHINE.md)
- [贡献指南](CONTRIBUTING.md)

## License

[MIT](LICENSE)
