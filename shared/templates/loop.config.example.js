/**
 * loop-engine 引擎配置模板
 *
 * PRD：在 prd.file 填写项目已有文档路径，插件不会创建 PRD 文件。
 *
 * @type {import('loop-engine-plugin').LoopConfig}
 */
export default {
  framework: 'auto',

  triggers: {
    watch: true,
    gitCommit: 'light',
    gitPush: 'full',
    webhook: { enabled: false, secretEnv: 'LOOP_WEBHOOK_SECRET' },
  },

  checks: {
    lint: { command: 'npm run lint', autofix: true },
    typecheck: { command: 'npm run typecheck' },
    unit: { command: 'npm test' },
    e2e: { command: 'npx playwright test', enabled: false },
    contract: { openapi: './docs/openapi.yaml', enabled: false },
    visual: { enabled: false },
  },

  prd: {
    file: './docs/PRD.md',
    enabled: true,
  },

  autoFix: {
    enabled: true,
    maxRetries: 3,
    allowSnapshotUpdate: false,
    eslintRulesWhitelist: ['quotes', 'semi', 'no-unused-vars'],
  },

  llm: {
    enabled: false,
    configFile: './loop.llm.config.js',
  },

  notify: {
    feishu: { webhookEnv: 'LOOP_FEISHU_WEBHOOK' },
    wecom: { webhookEnv: 'LOOP_WECOM_WEBHOOK' },
  },

  git: {
    autoCommit: false,
    commitPrefix: '[loop-engine]',
    forbiddenBranches: ['main', 'master', 'release/*'],
    fixBranchPrefix: 'loop/fix-',
  },

  report: {
    dir: '.loop-engine/runs',
    servePort: 9321,
  },
};
