/**
 * B 类阻塞：生成人工审阅报告与改进方案模板，待用户确认后再继续
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LoopIssue, LoopRunReport, ImprovementPlan } from '../types.js';
import { log } from '../utils/logger.js';

const PLAN_FILENAME = 'improvement-plan.json';
const REVIEW_FILENAME = 'blockers-review.md';

export function getRunDir(reportDir: string, runId: string): string {
  return path.resolve(reportDir, runId);
}

export function writeBlockerReview(cwd: string, reportDir: string, report: LoopRunReport): string {
  const blockers = report.issues.filter((i) => i.class === 'B');
  const runDir = getRunDir(path.resolve(cwd, reportDir), report.runId);
  fs.mkdirSync(runDir, { recursive: true });

  const reviewPath = path.join(runDir, REVIEW_FILENAME);
  const planPath = path.join(runDir, PLAN_FILENAME);

  fs.writeFileSync(reviewPath, formatReviewMarkdown(report, blockers), 'utf-8');
  fs.writeFileSync(planPath, JSON.stringify(buildPlanTemplate(report, blockers), null, 2), 'utf-8');

  const latestPointer = path.resolve(cwd, reportDir, 'LATEST_BLOCKER');
  fs.writeFileSync(
    latestPointer,
    JSON.stringify({ runId: report.runId, reviewPath, planPath, at: new Date().toISOString() }, null, 2),
    'utf-8',
  );

  return runDir;
}

function formatReviewMarkdown(report: LoopRunReport, blockers: LoopIssue[]): string {
  const lines = [
    '# Loop Engine — B 类问题待确认',
    '',
    `> runId: \`${report.runId}\` · 检测时间: ${report.startedAt}`,
    '',
    '以下问题**不会自动修复**。请阅读后填写同目录 `improvement-plan.json`，确认改进方案后再继续。',
    '',
    '## 问题清单',
    '',
  ];

  blockers.forEach((b, idx) => {
    lines.push(`### ${idx + 1}. [${b.source}] ${conflictLabel(b.conflictType)}`);
    lines.push('');
    lines.push(b.message);
    if (b.file) lines.push('', `- 文件: \`${b.file}\`${b.line ? `:${b.line}` : ''}`);
    lines.push('');
  });

  lines.push(
    '## 下一步',
    '',
    '1. 编辑 `improvement-plan.json`：填写 `planSummary`、`steps`，将 `approved` 设为 `true`',
    '2. 执行确认：',
    '   ```bash',
    `   loop-engine confirm --run ${report.runId}`,
    '   ```',
    '3. 按方案修改代码或 `PRD.md`',
    '4. 重新检测：`npm run loop` 或 `loop-engine run --light`',
    '',
  );

  return lines.join('\n');
}

function conflictLabel(t?: LoopIssue['conflictType']): string {
  const map: Record<NonNullable<LoopIssue['conflictType']>, string> = {
    CODE_BUG: '代码缺陷',
    PRD_LOGIC: '与 PRD 不符',
    CONTRACT: '契约不一致',
    VISUAL: '视觉/UI 问题',
  };
  return t ? map[t] : '待分类';
}

function buildPlanTemplate(report: LoopRunReport, blockers: LoopIssue[]): ImprovementPlan {
  return {
    runId: report.runId,
    generatedAt: new Date().toISOString(),
    action: 'fix-code',
    planSummary: '请在此描述改进方案（例如：修正 xxx 模块的 yyy 逻辑以符合 PRD 第 N 节）',
    steps: blockers.map((b, i) => `[待填写] 针对问题 ${i + 1}（${b.source}）的改进步骤`),
    relatedIssues: blockers.map((b) => b.id),
    approved: false,
  };
}

export function printBlockerInstructions(runDir: string, runId: string): void {
  log.warn('检测到 B 类问题，已暂停自动修复');
  log.info(`审阅报告: ${path.join(runDir, REVIEW_FILENAME)}`);
  log.info(`改进方案: ${path.join(runDir, PLAN_FILENAME)}`);
  log.info(`确认命令: loop-engine confirm --run ${runId}`);
}

export function loadImprovementPlan(planPath: string): ImprovementPlan {
  const raw = fs.readFileSync(planPath, 'utf-8');
  return JSON.parse(raw) as ImprovementPlan;
}

export function validateImprovementPlan(plan: ImprovementPlan, runId: string): string[] {
  const errors: string[] = [];
  if (plan.runId !== runId) errors.push(`runId 不匹配（期望 ${runId}）`);
  if (!plan.planSummary?.trim() || plan.planSummary.includes('请在此描述')) {
    errors.push('请填写 planSummary（改进方案概述）');
  }
  if (!Array.isArray(plan.steps) || plan.steps.length === 0) {
    errors.push('请填写 steps（至少一条改进步骤）');
  } else if (plan.steps.some((s) => !s.trim() || s.includes('[待填写]'))) {
    errors.push('请完善 steps 中的具体改进步骤');
  }
  if (!plan.approved) errors.push('请将 approved 设为 true 表示你已确认该方案');
  if (!['fix-code', 'update-prd'].includes(plan.action)) {
    errors.push('action 须为 fix-code 或 update-prd');
  }
  return errors;
}
