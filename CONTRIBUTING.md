# 贡献指南

感谢你对 **loop-engine-plugin** 的关注！欢迎通过 Issue 与 Pull Request 参与改进。

## 开发环境

- Node.js >= 18
- npm（或 pnpm / yarn）

```bash
cd loop-engine-plugin   # 进入项目目录
npm install
npm run build
npm test
```

## 项目结构

| 目录 | 说明 |
|------|------|
| `src/` | TypeScript 源码 |
| `bin/` | CLI 入口 |
| `shared/templates/` | `init` 命令生成的配置模板 |
| `examples/` | 各框架示例配置 |
| `docs/` | 设计文档与配置说明 |

## 提交规范

- 一个 PR 聚焦一个主题（功能、修复或文档）
- 涉及行为变更时补充或更新测试
- 提交信息使用英文或中文均可，但需清晰描述 **为什么** 改动

示例：

```
fix: classify lint without ruleId as A when autofix enabled
docs: add webhook configuration section
```

## Pull Request 检查清单

- [ ] `npm run build` 通过
- [ ] `npm test` 通过
- [ ] 未提交密钥、`.env`、本地运行产物（`.loop-engine/runs/` 等）
- [ ] 文档与示例配置已同步更新（如有 API / 配置变更）

## 报告问题

提交 Issue 时请尽量包含：

1. Node 版本与操作系统
2. 复现步骤
3. `loop.config.js`（脱敏后）
4. 相关日志或 `report.json` 片段

## 行为变更

涉及 A/B 分类规则、状态机或默认配置的变更，请同时更新：

- `docs/RULES.md`
- `docs/STATE_MACHINE.md`
- `README.md` 中对应章节
