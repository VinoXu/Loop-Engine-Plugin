/** 包入口 */
export type {
  LoopConfig,
  LlmConfig,
  LoopRunReport,
  LoopIssue,
  FixPlan,
  ImprovementPlan,
  BlockerConfirmation,
  LoopRunDetectMeta,
  PrdFormat,
} from './types.js';
export { resolvePrdReference, hydratePrdConfig, checkPrdFile, logPrdStatus } from './utils/prd.js';
export { runLoop } from './core/engine.js';
export { loadLoopConfig, resolveConfig, getDefaultConfig } from './utils/config.js';
export { detectProject, buildConfigFromDetect, formatDetectSummary } from './core/detect.js';
