/**
 * 解析配置并构建 detect 元数据（供 engine / CLI 使用）
 */
import type { LoopRunDetectMeta } from '../types.js';
import { resolveConfig, type ResolvedConfig } from '../utils/config.js';
import { formatDetectSummary } from '../core/detect.js';

export function toDetectMeta(resolved: ResolvedConfig): LoopRunDetectMeta | undefined {
  if (resolved.source === 'file') {
    return {
      source: 'file',
      ran: listRanChecks(resolved.config),
      skipped: [],
    };
  }
  if (resolved.source === 'auto' && resolved.detect) {
    const d = resolved.detect;
    return {
      source: 'auto',
      framework: d.framework,
      packageManager: d.packageManager,
      bundler: d.bundler,
      ran: d.detected.map((x) => x.name),
      skipped: d.skipped,
    };
  }
  return { source: resolved.source, ran: listRanChecks(resolved.config), skipped: [] };
}

function listRanChecks(config: ResolvedConfig['config']): string[] {
  const names: string[] = [];
  if (config.checks.lint?.command) names.push('lint');
  if (config.checks.typecheck?.command) names.push('typecheck');
  if (config.checks.unit?.command) names.push('unit');
  if (config.checks.e2e?.enabled !== false && config.checks.e2e?.command) names.push('e2e');
  return names;
}

export async function resolveForRun(opts: {
  configPath?: string;
  cwd?: string;
  auto?: boolean;
  writeGenerated?: boolean;
}): Promise<{ resolved: ResolvedConfig; detectMeta?: LoopRunDetectMeta; summary?: string }> {
  const resolved = await resolveConfig(opts);
  const detectMeta = toDetectMeta(resolved);
  const summary =
    resolved.source === 'auto' && resolved.detect ? formatDetectSummary(resolved.detect) : undefined;
  return { resolved, detectMeta, summary };
}
