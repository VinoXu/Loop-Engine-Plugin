# Auto 零配置模式

## 行为

```bash
loop-engine run          # 无 loop.config.js → 自动探测
loop-engine detect       # 仅看探测结果，不跑检测
loop-engine run --no-auto  # 使用内置默认模板，不探测
```

## 探测项

| 信号 | 动作 |
|------|------|
| `package.json` scripts.lint | 跑 lint |
| ESLint 配置文件 | `npx eslint .` |
| scripts.typecheck / check | 跑 typecheck |
| tsconfig.json | `tsc --noEmit` |
| scripts.test / vitest / jest | 跑单测 |
| scripts.e2e / playwright | 跑 E2E |
| pnpm-lock / yarn.lock | 选用对应包管理器 |

## 跳过原则

探测不到 **skip + 原因**，不硬跑错误命令。

## 生成文件

首次 auto run 写入 `loop.config.generated.js`，确认后可重命名为 `loop.config.js`。

## Auto 模式安全默认值

- `autoFix.enabled: false`
- 有 `loop.config.js` 时 **以文件为准**，不探测
