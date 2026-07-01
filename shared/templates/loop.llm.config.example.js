/** LLM 专配 — 复制为 loop.llm.config.js，勿提交仓库 */
export default {
  provider: 'openai-compatible',
  baseURL: process.env.LOOP_LLM_BASE_URL || 'https://api.openai.com/v1',
  apiKeyEnv: 'LOOP_LLM_API_KEY',
  model: process.env.LOOP_LLM_MODEL || 'gpt-4o-mini',
  timeoutMs: 60000,
  autoApply: false,
  useFor: ['fix-suggestion'],
  redactPaths: ['.env', '**/secrets/**'],
};
