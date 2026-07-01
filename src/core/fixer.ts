/**
 * A 类自动修复：lint.autofixCommand（通用）或 ESLint --fix（兼容）
 */
import { execa } from 'execa';
import type { LoopConfig, LoopIssue } from '../types.js';
import { log } from '../utils/logger.js';

async function countChangedFiles(cwd: string): Promise<number> {
  try {
    const { stdout: unstaged } = await execa('git', ['diff', '--name-only'], { cwd });
    const { stdout: staged } = await execa('git', ['diff', '--cached', '--name-only'], { cwd });
    const names = new Set(
      [...unstaged.split('\n'), ...staged.split('\n')].map((s) => s.trim()).filter(Boolean),
    );
    return names.size;
  } catch {
    return 0;
  }
}

async function assertWithinMaxFiles(config: LoopConfig, cwd: string): Promise<void> {
  const limit = config.autoFix.maxFiles;
  if (limit === undefined) return;
  const n = await countChangedFiles(cwd);
  if (n > limit) {
    throw new Error(`自动修复涉及 ${n} 个文件，超过 maxFiles=${limit}`);
  }
}

export async function applyAutoFixes(
  config: LoopConfig,
  issues: LoopIssue[],
  cwd: string,
): Promise<string[]> {
  const applied: string[] = [];
  if (!issues.length) return applied;

  const lintIssues = issues.filter((i) => i.source === 'lint');
  if (!lintIssues.length || !config.checks.lint?.command) {
    return applied;
  }

  const fixCmd = config.checks.lint.autofixCommand;
  if (fixCmd) {
    try {
      log.step(`自动修复: ${fixCmd}`);
      await execa(fixCmd, { shell: true, cwd, stdio: 'inherit' });
      await assertWithinMaxFiles(config, cwd);
      applied.push(`lint-autofix:${lintIssues.length}`);
      log.ok('已执行 lint autofix');
    } catch {
      log.warn('lint autofix 部分失败');
    }
    return applied;
  }

  const cmd = config.checks.lint.command.replace(/\blint\b/, 'lint -- --fix').includes('--fix')
    ? config.checks.lint.command
    : `${config.checks.lint.command} -- --fix`;
  try {
    log.step(`自动修复: ${cmd}`);
    await execa(cmd, { shell: true, cwd, stdio: 'inherit' });
    await assertWithinMaxFiles(config, cwd);
    applied.push(`eslint-autofix:${lintIssues.length}`);
    log.ok('已执行 ESLint autofix');
  } catch {
    log.warn('ESLint autofix 部分失败');
  }

  return applied;
}
