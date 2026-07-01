import base from '../../shared/templates/loop.config.example.js';

/** Vite + Vue3 示例 */
export default {
  ...base,
  framework: 'vue3',
  checks: {
    ...base.checks,
    lint: { command: 'npm run lint', autofix: true },
    unit: { command: 'npm run test:unit' },
  },
};
