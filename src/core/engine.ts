/**
 * Loop 状态机引擎
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { LoopConfig, LoopRunReport, LoopState, LoopRunDetectMeta } from '../types.js';
import { collect } from './collector.js';
import { classifyFindings, hasBlockers, autoFixable } from './classifier.js';
import { applyAutoFixes } from './fixer.js';
import { notifyBlockers } from './notifier.js';
import { printBlockerInstructions, writeBlockerReview } from './blocker-review.js';
import { log } from '../utils/logger.js';

export interface RunOptions {
  config: LoopConfig;
  cwd?: string;
  mode?: 'light' | 'full';
  detectMeta?: LoopRunDetectMeta;
}

export async function runLoop(opts: RunOptions): Promise<LoopRunReport> {
  const cwd = opts.cwd ?? process.cwd();
  const mode = opts.mode ?? 'full';
  const runId = crypto.randomUUID().slice(0, 8);
  const report: LoopRunReport = {
    runId,
    startedAt: new Date().toISOString(),
    state: 'COLLECTING',
    issues: [],
    fixesApplied: [],
    retries: 0,
    detect: opts.detectMeta,
  };

  persistReport(opts.config, cwd, report);

  // 1) 采集
  report.state = 'COLLECTING';
  const raw = await collect(opts.config, mode, cwd);

  // 2) 分类
  report.state = 'ANALYZING';
  report.issues = classifyFindings(opts.config, raw);

  if (report.issues.length === 0) {
    report.state = 'DONE';
    report.finishedAt = new Date().toISOString();
    persistReport(opts.config, cwd, report);
    log.ok(`Loop 完成，无异常 (runId=${runId})`);
    return report;
  }

  // 3) B 类阻塞：生成审阅报告与改进方案模板，待人工确认后再继续
  if (hasBlockers(report.issues)) {
    report.state = 'BLOCKED_PRD';
    const runDir = writeBlockerReview(cwd, opts.config.report.dir, report);
    await notifyBlockers(opts.config, report, runDir);
    printBlockerInstructions(runDir, runId);
    report.finishedAt = new Date().toISOString();
    persistReport(opts.config, cwd, report);
    return report;
  }

  // 4) A 类自动修复 + 复测
  if (opts.config.autoFix.enabled) {
    report.state = 'AUTO_FIXING';
    const fixes = autoFixable(report.issues);
    report.fixesApplied = await applyAutoFixes(opts.config, fixes, cwd);

    report.state = 'RETESTING';
    report.retries += 1;
    const recheck = await collect(opts.config, mode, cwd);
    const reissues = classifyFindings(opts.config, recheck);

    if (reissues.length === 0) {
      report.state = 'DONE';
      log.ok(`修复后复测通过 (runId=${runId})`);
    } else if (report.retries >= opts.config.autoFix.maxRetries) {
      report.state = 'ESCALATED';
      report.issues = reissues;
      log.warn(`重试超限，转人工 (runId=${runId})`);
    } else {
      report.issues = reissues;
      report.state = 'ESCALATED';
    }
  } else {
    report.state = 'ESCALATED';
  }

  report.finishedAt = new Date().toISOString();
  persistReport(opts.config, cwd, report);
  return report;
}

function persistReport(config: LoopConfig, cwd: string, report: LoopRunReport): void {
  const dir = path.resolve(cwd, config.report.dir, report.runId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2), 'utf-8');
}

export function getStateLabel(state: LoopState): string {
  const map: Record<LoopState, string> = {
    IDLE: '空闲',
    COLLECTING: '采集中',
    ANALYZING: '分析中',
    AUTO_FIXING: '自动修复中',
    RETESTING: '复测中',
    BLOCKED_PRD: 'B 类阻塞（待确认方案）',
    USER_CONFIRMED: '方案已确认（待实施）',
    ESCALATED: '已升级人工',
    DONE: '完成',
    ROLLED_BACK: '已回滚',
  };
  return map[state];
}
