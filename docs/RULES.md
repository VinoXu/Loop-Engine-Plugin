# A / B 判定规则

## A 类（可自动修复）

- ESLint / Ruff 等 lint，`autofix: true` 时可 `--fix`
- Prettier 格式化
- snapshot 更新（需 `allowSnapshotUpdate: true`）

## B 类（禁止自动改代码，须确认改进方案）

- E2E / 契约 / PRD / 视觉 / typecheck / unit 等业务或测试失败
- 其余 lint 无法自动修的问题（保守策略也归 B）
- 生成 `blockers-review.md` + `improvement-plan.json`，**暂停**直至人工确认
- 用户编辑方案并 `loop-engine confirm --run <id>` 后，再按方案改代码或 PRD，重新跑 Loop
