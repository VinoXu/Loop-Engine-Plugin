/**
 * B 类人工确认：读取 improvement-plan.json，记录后允许按方案继续
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LoopConfig, LoopRunReport } from '../types.js';
import {
  getRunDir,
  loadImprovementPlan,
  validateImprovementPlan,
} from './blocker-review.js';
import { log } from '../utils/logger.js';

export interface ConfirmResult {
  runDir: string;
  report: LoopRunReport;
}

export function confirmBlocker(opts: {
  config: LoopConfig;
  cwd: string;
  runId: string;
  planPath?: string;
}): ConfirmResult {
  const runDir = getRunDir(path.resolve(opts.cwd, opts.config.report.dir), opts.runId);
  const reportPath = path.join(runDir, 'report.json');

  if (!fs.existsSync(reportPath)) {
    throw new Error(`未找到 runId=${opts.runId}，目录: ${runDir}`);
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8')) as LoopRunReport;
  if (report.state !== 'BLOCKED_PRD') {
    throw new Error(`runId=${opts.runId} 当前状态为 ${report.state}，仅 BLOCKED_PRD 可确认`);
  }

  const planFile = opts.planPath
    ? path.resolve(opts.cwd, opts.planPath)
    : path.join(runDir, 'improvement-plan.json');

  if (!fs.existsSync(planFile)) {
    throw new Error(`未找到改进方案: ${planFile}\n请先编辑 improvement-plan.json`);
  }

  const plan = loadImprovementPlan(planFile);
  const errors = validateImprovementPlan(plan, opts.runId);
  if (errors.length) {
    throw new Error(`改进方案未就绪:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }

  const confirmation = {
    runId: opts.runId,
    action: plan.action,
    planPath: planFile,
    planSummary: plan.planSummary,
    steps: plan.steps,
    approvedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(runDir, 'confirmation.json'), JSON.stringify(confirmation, null, 2), 'utf-8');

  report.state = 'USER_CONFIRMED';
  report.confirmation = confirmation;
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  log.ok(`已确认改进方案（${plan.action}）`);
  log.info(`方案摘要: ${plan.planSummary.slice(0, 120)}${plan.planSummary.length > 120 ? '…' : ''}`);
  log.info('请按 steps 修改代码或 PRD，完成后重新运行: npm run loop');

  return { runDir, report };
}
