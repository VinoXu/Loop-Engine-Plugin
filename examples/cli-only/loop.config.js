import base from '../../shared/templates/loop.config.example.js';

/** 纯 CLI，无构建工具 */
export default {
  ...base,
  framework: 'auto',
  triggers: { ...base.triggers, watch: false },
  checks: {
    lint: { command: 'node -e "console.log(\'lint ok\')"', autofix: false },
    typecheck: { command: 'node -e "console.log(\'typecheck ok\')"' },
  },
};
