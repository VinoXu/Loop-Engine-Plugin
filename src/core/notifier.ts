/**
 * B 类冲突通知（飞书 / 企业微信 Webhook）
 */
import type { LoopConfig, LoopRunReport } from '../types.js';
import { log } from '../utils/logger.js';

async function postWebhook(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Webhook HTTP ${res.status}`);
}

export async function notifyBlockers(
  config: LoopConfig,
  report: LoopRunReport,
  runDir?: string,
): Promise<void> {
  const blockers = report.issues.filter((i) => i.class === 'B');
  const text = [
    `[Loop Engine] B 类问题待确认 runId=${report.runId}`,
    `问题数: ${blockers.length}`,
    ...blockers.slice(0, 8).map((b) => `- [${b.source}] ${b.message.slice(0, 200)}`),
    runDir ? `审阅报告: ${runDir}/blockers-review.md` : '',
    runDir ? `改进方案: ${runDir}/improvement-plan.json` : '',
    `确认后执行: loop-engine confirm --run ${report.runId}`,
  ]
    .filter(Boolean)
    .join('\n');

  const feishuEnv = config.notify.feishu?.webhookEnv;
  const wecomEnv = config.notify.wecom?.webhookEnv;

  if (feishuEnv && process.env[feishuEnv]) {
    await postWebhook(process.env[feishuEnv]!, { msg_type: 'text', content: { text } });
    log.ok('已推送飞书工单');
  }
  if (wecomEnv && process.env[wecomEnv]) {
    await postWebhook(process.env[wecomEnv]!, { msgtype: 'text', text: { content: text } });
    log.ok('已推送企业微信工单');
  }

  if (!feishuEnv && !wecomEnv) {
    log.warn('未配置通知 Webhook，冲突仅写入 report.json');
  }
}
