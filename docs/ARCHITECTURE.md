# 架构说明

## 目录

```
loop-engine-plugin/
├── bin/loop-engine.js       # CLI 入口
├── src/
│   ├── cli/                 # init / run / report / webhook
│   ├── core/                # 状态机、采集、分类、修复、通知
│   ├── adapters/            # Vite / Webpack
│   ├── llm/                 # 可选 fix-plan
│   ├── utils/               # config / logger
│   └── types.ts
├── shared/templates/        # 配置模板、husky 钩子
├── examples/                # vue3 / react / cli-only
└── docs/
```

## 数据流

触发 → collector → classifier → fixer(A) / notifier(B) → retest → report.json

## 编辑器无关

仅依赖 Node.js 终端；看板为本地 HTTP HTML。
