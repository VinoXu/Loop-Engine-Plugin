/**
 * 可选 LLM 模块：读取 loop.llm.config.js，生成 fix-plan.json（默认不 apply）
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LlmConfig, LoopRunReport, FixPlan } from '../types.js';
import { log } from '../utils/logger.js';

export async function generateFixPlan(
  llm: LlmConfig,
  report: LoopRunReport,
  outDir: string,
): Promise<FixPlan | null> {
  const apiKey = process.env[llm.apiKeyEnv];
  if (!apiKey) {
    log.warn(`未设置环境变量 ${llm.apiKeyEnv}，跳过 LLM`);
    return null;
  }
  if (!llm.useFor.includes('fix-suggestion')) return null;

  const baseURL = (llm.baseURL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const summary = report.issues.map((i) => `[${i.class}] ${i.source}: ${i.message.slice(0, 300)}`).join('\n');

  const res = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: llm.model,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: '你是前端修复顾问。只输出 JSON fix-plan，不要直接改代码。禁止修改业务逻辑。',
        },
        { role: 'user', content: `以下检测失败，请给出修复建议 JSON（patches 数组）：\n${summary}` },
      ],
    }),
    signal: AbortSignal.timeout(llm.timeoutMs),
  });

  if (!res.ok) {
    log.warn(`LLM HTTP ${res.status}`);
    return null;
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content ?? '{}';

  const plan: FixPlan = {
    runId: report.runId,
    generatedAt: new Date().toISOString(),
    source: 'llm',
    patches: [{ file: 'TODO', description: content.slice(0, 500), diff: '' }],
    autoApplyAllowed: llm.autoApply,
  };

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'fix-plan.json'), JSON.stringify(plan, null, 2), 'utf-8');
  log.ok(`已生成 fix-plan.json（autoApply=${llm.autoApply}）`);
  return plan;
}
