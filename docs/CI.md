# CI 集成

```yaml
name: loop-engine
on: [push, pull_request]
jobs:
  loop:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npx loop-engine full-scan
        env:
          LOOP_LLM_API_KEY: ${{ secrets.LOOP_LLM_API_KEY }}
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: loop-report
          path: .loop-engine/runs/
```

## Webhook

```bash
loop-engine webhook --port 9322
```

设置 `LOOP_WEBHOOK_SECRET`，CI 推送时带 HMAC 签名（后续版本完善）。
