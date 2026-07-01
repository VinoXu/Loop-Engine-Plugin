import type { LoopConfig } from '../types.js';

export const DEFAULT_LOOP_CONFIG: LoopConfig = {
  framework: 'auto',
  triggers: { watch: true, gitCommit: 'light', gitPush: 'full', webhook: { enabled: false } },
  checks: {
    lint: { command: 'npm run lint', autofix: true },
    typecheck: { command: 'npm run typecheck' },
    unit: { command: 'npm test' },
    e2e: { command: 'npx playwright test', enabled: false },
    contract: { enabled: false },
    visual: { enabled: false },
  },
  prd: { file: '', enabled: false },
  autoFix: {
    enabled: true,
    maxRetries: 3,
    allowSnapshotUpdate: false,
    eslintRulesWhitelist: ['quotes', 'semi', 'no-unused-vars'],
  },
  llm: { enabled: false, configFile: './loop.llm.config.js' },
  notify: {},
  git: {
    autoCommit: false,
    commitPrefix: '[loop-engine]',
    forbiddenBranches: ['main', 'master', 'release/*'],
    fixBranchPrefix: 'loop/fix-',
  },
  report: { dir: '.loop-engine/runs', servePort: 9321 },
};

export function cloneDefaultConfig(): LoopConfig {
  return structuredClone(DEFAULT_LOOP_CONFIG);
}
