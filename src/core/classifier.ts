/**
 * A / B 问题分类器
 * A：可自动修复 | B：业务/测试/PRD 冲突，须人工确认方案
 */
import type { LoopConfig, LoopIssue, IssueClass } from '../types.js';

interface RawFinding {
  source: LoopIssue['source'];
  message: string;
  file?: string;
  line?: number;
  ruleId?: string;
  conflictType?: LoopIssue['conflictType'];
}

export function classifyFindings(config: LoopConfig, findings: RawFinding[]): LoopIssue[] {
  return findings.map((f, i) => ({
    id: `issue-${i + 1}`,
    class: classifyOne(config, f),
    source: f.source,
    message: f.message,
    file: f.file,
    line: f.line,
    conflictType: f.conflictType,
  }));
}

function classifyOne(config: LoopConfig, f: RawFinding): IssueClass {
  // B 类：PRD / 契约 / E2E 流程 / 视觉
  if (['contract', 'prd', 'visual'].includes(f.source)) return 'B';
  if (f.source === 'e2e') return 'B';
  if (f.conflictType && f.conflictType !== 'CODE_BUG') return 'B';

  // A 类：lint 白名单 / 机械 typecheck（简化判定）
  if (f.source === 'lint' && f.ruleId && config.autoFix.eslintRulesWhitelist.includes(f.ruleId)) {
    return 'A';
  }
  if (f.source === 'lint' && config.checks.lint?.autofix) return 'A';

  // 其余默认 B，保守策略
  if (f.source === 'unit' || f.source === 'typecheck') return 'B';

  return 'B';
}

export function hasBlockers(issues: LoopIssue[]): boolean {
  return issues.some((i) => i.class === 'B');
}

export function autoFixable(issues: LoopIssue[]): LoopIssue[] {
  return issues.filter((i) => i.class === 'A');
}
