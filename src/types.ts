/**
 * Loop 引擎公共类型定义
 */

export type LoopState =
  | 'IDLE'
  | 'COLLECTING'
  | 'ANALYZING'
  | 'AUTO_FIXING'
  | 'RETESTING'
  | 'BLOCKED_PRD'
  | 'USER_CONFIRMED'
  | 'ESCALATED'
  | 'DONE'
  | 'ROLLED_BACK';

export type IssueClass = 'A' | 'B';

export type Framework = 'vue3' | 'react' | 'auto';

export type PrdFormat = 'markdown' | 'json' | 'yaml' | 'openapi' | 'unknown';

export interface LoopConfig {
  framework: Framework;
  triggers: {
    watch: boolean;
    gitCommit: 'light' | 'off';
    gitPush: 'full' | 'off';
    webhook: { enabled: boolean; secretEnv?: string };
  };
  checks: {
    lint?: { command: string; autofix?: boolean; autofixCommand?: string };
    typecheck?: { command: string };
    unit?: { command: string };
    e2e?: { command: string; enabled?: boolean };
    contract?: { openapi?: string; enabled?: boolean };
    visual?: { enabled?: boolean };
  };
  prd: {
    /** 项目已有 PRD 文档路径（Markdown / OpenAPI 等），插件不创建该文件 */
    file: string;
    /** 默认 true；设为 false 可临时跳过 PRD 检测 */
    enabled?: boolean;
    /** 运行时解析，勿手写 */
    resolvedPath?: string;
    exists?: boolean;
    format?: PrdFormat;
  };
  autoFix: {
    enabled: boolean;
    /** 不设则不限；仅显式配置时生效 */
    maxFiles?: number;
    maxRetries: number;
    allowSnapshotUpdate: boolean;
    eslintRulesWhitelist: string[];
  };
  llm: {
    enabled: boolean;
    configFile: string;
  };
  notify: {
    feishu?: { webhookEnv?: string };
    wecom?: { webhookEnv?: string };
  };
  git: {
    autoCommit: boolean;
    commitPrefix: string;
    forbiddenBranches: string[];
    fixBranchPrefix: string;
  };
  report: {
    dir: string;
    servePort: number;
  };
}

export interface LlmConfig {
  provider: 'openai-compatible' | 'ollama' | 'azure';
  baseURL?: string;
  apiKeyEnv: string;
  model: string;
  timeoutMs: number;
  autoApply: boolean;
  useFor: Array<'fix-suggestion' | 'prd-summary'>;
  redactPaths: string[];
}

export interface LoopIssue {
  id: string;
  class: IssueClass;
  moduleId?: string;
  source: 'lint' | 'typecheck' | 'unit' | 'e2e' | 'contract' | 'visual' | 'prd';
  message: string;
  file?: string;
  line?: number;
  conflictType?: 'CODE_BUG' | 'PRD_LOGIC' | 'CONTRACT' | 'VISUAL';
}

export interface LoopRunDetectMeta {
  source: 'file' | 'auto' | 'default';
  framework?: string;
  packageManager?: string;
  bundler?: string;
  ran: string[];
  skipped: Array<{ check: string; reason: string }>;
}

export interface BlockerConfirmation {
  runId: string;
  action: 'fix-code' | 'update-prd';
  planPath: string;
  planSummary: string;
  steps: string[];
  approvedAt: string;
}

/** B 类阻塞时生成的改进方案（用户编辑后 confirm） */
export interface ImprovementPlan {
  runId: string;
  generatedAt: string;
  action: 'fix-code' | 'update-prd';
  planSummary: string;
  steps: string[];
  relatedIssues: string[];
  approved: boolean;
}

export interface LoopRunReport {
  runId: string;
  startedAt: string;
  finishedAt?: string;
  state: LoopState;
  issues: LoopIssue[];
  fixesApplied: string[];
  retries: number;
  detect?: LoopRunDetectMeta;
  confirmation?: BlockerConfirmation;
}

export interface FixPlan {
  runId: string;
  generatedAt: string;
  source: 'llm' | 'manual';
  patches: Array<{
    file: string;
    description: string;
    diff: string;
  }>;
  autoApplyAllowed: boolean;
}
