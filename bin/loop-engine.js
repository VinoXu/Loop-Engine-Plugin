#!/usr/bin/env node
/**
 * loop-engine CLI 入口
 * 安装后全局可用：loop-engine run | init | watch | full-scan | confirm | rollback | report
 */
import { runCli } from '../dist/cli/index.js';

runCli(process.argv).catch((err) => {
  console.error('[loop-engine]', err instanceof Error ? err.message : err);
  process.exit(1);
});
