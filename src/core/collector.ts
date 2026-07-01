/**
 * 检测采集器：按 loop.config.js 编排命令
 */
import fs from 'node:fs';
import path from 'node:path';
import { execa } from 'execa';
import type { LoopConfig } from '../types.js';
import { checkPrdFile, resolvePrdReference } from '../utils/prd.js';
import { log } from '../utils/logger.js';

export interface RawFinding {
  source: 'lint' | 'typecheck' | 'unit' | 'e2e' | 'contract' | 'visual' | 'prd';
  message: string;
  file?: string;
  line?: number;
  ruleId?: string;
  conflictType?: 'CODE_BUG' | 'PRD_LOGIC' | 'CONTRACT' | 'VISUAL';
}

export async function collect(
  config: LoopConfig,
  mode: 'light' | 'full' = 'full',
  cwd = process.cwd(),
): Promise<RawFinding[]> {
  const findings: RawFinding[] = [];
  const checks = mode === 'light' ? ['lint', 'typecheck'] : ['lint', 'typecheck', 'unit', 'e2e'];
  let ranAny = false;

  for (const name of checks) {
    const spec = config.checks[name as keyof typeof config.checks];
    if (!spec || (typeof spec === 'object' && 'enabled' in spec && spec.enabled === false)) {
      continue;
    }
    if (typeof spec !== 'object' || !('command' in spec)) {
      log.warn(`跳过 ${name}：未配置命令`);
      continue;
    }

    ranAny = true;
    log.step(`执行检测: ${name} → ${spec.command}`);
    try {
      await execa(spec.command, { shell: true, stdio: 'pipe' });
      log.ok(`${name} 通过`);
    } catch (err: unknown) {
      const e = err as { stderr?: string; stdout?: string; message?: string };
      const msg = (e.stderr || e.stdout || e.message || 'unknown error').slice(0, 2000);
      findings.push({
        source: name as RawFinding['source'],
        message: msg,
        conflictType: name === 'e2e' ? 'VISUAL' : 'CODE_BUG',
      });
      log.warn(`${name} 失败`);
    }
  }

  if (!ranAny) {
    log.warn('当前配置下没有可执行的检测项；请运行 loop-engine detect 查看探测结果');
  }

  const prdResult = collectPrd(config, cwd);
  if (prdResult) {
    ranAny = true;
    if (!prdResult.ok) {
      findings.push({
        source: 'prd',
        message: prdResult.message,
        conflictType: 'PRD_LOGIC',
      });
      log.warn('prd 失败');
    } else {
      log.ok(`prd 通过 — ${prdResult.message}`);
    }
  }

  return findings;
}

function collectPrd(
  config: LoopConfig,
  cwd: string,
): { ok: boolean; message: string } | null {
  const resolved = resolvePrdReference(cwd, config.prd);
  if (!resolved) {
    return null;
  }
  log.step(`执行检测: prd → ${config.prd.file}`);
  return checkPrdFile(resolved);
}
