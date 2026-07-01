# 状态机

```
IDLE → COLLECTING → ANALYZING
  → (无问题) → DONE
  → (B类) → BLOCKED_PRD → 生成 blockers-review.md + improvement-plan.json
       → [USER_CONFIRM] → USER_CONFIRMED → 人工按方案改代码/PRD → COLLECTING
  → (A类) → AUTO_FIXING → RETESTING
       → (通过) → DONE
       → (失败且 retries<max) → AUTO_FIXING
       → (超限) → ESCALATED
任意修复 → ROLLED_BACK（git revert）
```

默认 maxRetries = 3
