/**
 * 零配置 Auto 探测：读 package.json / 锁文件 / 常见配置，构建检测计划
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Framework, LoopConfig } from '../types.js';
import { cloneDefaultConfig } from '../config/defaults.js';

export type PackageManager = 'npm' | 'pnpm' | 'yarn';
export type Bundler = 'vite' | 'webpack' | 'none' | 'unknown';

export interface DetectedCheck {
  name: 'lint' | 'typecheck' | 'unit' | 'e2e' | 'contract';
  command: string;
  autofix?: boolean;
  enabled?: boolean;
  openapi?: string;
  reason: string;
}

export interface SkippedCheck {
  check: string;
  reason: string;
}

export interface ProjectDetectResult {
  cwd: string;
  hasPackageJson: boolean;
  packageManager: PackageManager;
  framework: Framework;
  bundler: Bundler;
  detected: DetectedCheck[];
  skipped: SkippedCheck[];
  watchDirs: string[];
}

const LINT_SCRIPTS = ['lint', 'lint:fix', 'eslint'];
const TYPE_SCRIPTS = ['typecheck', 'type-check', 'check', 'check:type'];
const UNIT_SCRIPTS = ['test', 'test:unit', 'vitest', 'jest'];
const E2E_SCRIPTS = ['e2e', 'test:e2e', 'playwright', 'test:playwright', 'cypress'];

const OPENAPI_CANDIDATES = [
  'openapi.yaml',
  'openapi.yml',
  'swagger.yaml',
  'swagger.json',
  'docs/openapi.yaml',
  'docs/openapi.yml',
  'api/openapi.yaml',
];

interface PackageJson {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** 探测项目特征与可执行的检测命令 */
export function detectProject(cwd = process.cwd()): ProjectDetectResult {
  const pkgPath = path.join(cwd, 'package.json');
  const hasPackageJson = fs.existsSync(pkgPath);
  const skipped: SkippedCheck[] = [];
  const detected: DetectedCheck[] = [];

  const packageManager = detectPackageManager(cwd);
  const run = (script: string) => `${packageManager} run ${script}`;

  let pkg: PackageJson = {};
  if (hasPackageJson) {
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as PackageJson;
    } catch {
      skipped.push({ check: 'package.json', reason: 'package.json 解析失败' });
    }
  } else {
    skipped.push({ check: 'all', reason: '未找到 package.json，无法 auto 探测脚本' });
    return {
      cwd,
      hasPackageJson: false,
      packageManager,
      framework: 'auto',
      bundler: 'none',
      detected,
      skipped,
      watchDirs: guessWatchDirs(cwd, false),
    };
  }

  const scripts = pkg.scripts ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const framework = detectFramework(deps, cwd);
  const bundler = detectBundler(cwd, deps);

  // lint
  const lintScript = findScript(scripts, LINT_SCRIPTS);
  if (lintScript) {
    detected.push({
      name: 'lint',
      command: run(lintScript),
      autofix: !!scripts['lint:fix'],
      reason: `package.json scripts.${lintScript}`,
    });
  } else if (hasEslintConfig(cwd)) {
    detected.push({
      name: 'lint',
      command: `${packageManager === 'npm' ? 'npx' : packageManager === 'pnpm' ? 'pnpm exec' : 'yarn'} eslint .`,
      autofix: false,
      reason: '检测到 ESLint 配置，无 lint script',
    });
  } else {
    skipped.push({ check: 'lint', reason: '无 lint 相关 script，也未发现 ESLint 配置' });
  }

  // typecheck
  const typeScript = fs.existsSync(path.join(cwd, 'tsconfig.json'));
  const typeScriptScript = findScript(scripts, TYPE_SCRIPTS);
  if (typeScriptScript) {
    detected.push({
      name: 'typecheck',
      command: run(typeScriptScript),
      reason: `package.json scripts.${typeScriptScript}`,
    });
  } else if (typeScript) {
    const npx = packageManager === 'pnpm' ? 'pnpm exec' : packageManager === 'yarn' ? 'yarn exec' : 'npx';
    detected.push({
      name: 'typecheck',
      command: `${npx} tsc --noEmit`,
      reason: '存在 tsconfig.json，无 typecheck script',
    });
  } else {
    skipped.push({ check: 'typecheck', reason: '无 TypeScript 配置或 typecheck script' });
  }

  // unit
  const unitScript = findScript(scripts, UNIT_SCRIPTS);
  if (unitScript) {
    detected.push({
      name: 'unit',
      command: run(unitScript),
      reason: `package.json scripts.${unitScript}`,
    });
  } else if (deps.vitest || deps.jest) {
    skipped.push({
      check: 'unit',
      reason: `检测到 ${deps.vitest ? 'vitest' : 'jest'}，但无 test script，请在 package.json 添加`,
    });
  } else {
    skipped.push({ check: 'unit', reason: '无 unit test script（流程类 bug 无法覆盖）' });
  }

  // e2e
  const e2eScript = findScript(scripts, E2E_SCRIPTS);
  if (e2eScript) {
    detected.push({
      name: 'e2e',
      command: run(e2eScript),
      enabled: true,
      reason: `package.json scripts.${e2eScript}`,
    });
  } else if (deps['@playwright/test'] || deps.cypress) {
    const tool = deps['@playwright/test'] ? 'playwright' : 'cypress';
    skipped.push({
      check: 'e2e',
      reason: `检测到 ${tool} 依赖，但无 e2e script，请添加 npm run e2e`,
    });
  } else {
    skipped.push({ check: 'e2e', reason: '无 E2E script / Playwright / Cypress' });
  }

  // contract / openapi
  const openapi = findOpenapi(cwd);
  if (openapi) {
    skipped.push({
      check: 'contract',
      reason: `检测到 ${openapi}，契约校验需自行配置 redocly 或 loop.config.js`,
    });
  }

  return {
    cwd,
    hasPackageJson,
    packageManager,
    framework,
    bundler,
    detected,
    skipped,
    watchDirs: guessWatchDirs(cwd, true),
  };
}

/** 将探测结果转为 LoopConfig（auto 模式：保守 autoFix） */
export function buildConfigFromDetect(result: ProjectDetectResult): LoopConfig {
  const base = cloneDefaultConfig();
  const checks: LoopConfig['checks'] = {
    contract: { enabled: false },
    visual: { enabled: false },
  };

  for (const d of result.detected) {
    if (d.name === 'lint') {
      checks.lint = { command: d.command, autofix: d.autofix ?? false };
    } else if (d.name === 'typecheck') {
      checks.typecheck = { command: d.command };
    } else if (d.name === 'unit') {
      checks.unit = { command: d.command };
    } else if (d.name === 'e2e') {
      checks.e2e = { command: d.command, enabled: d.enabled !== false };
    } else if (d.name === 'contract' && d.openapi) {
      checks.contract = { openapi: d.openapi, enabled: true };
    }
  }

  return {
    ...base,
    framework: result.framework,
    checks,
    autoFix: {
      ...base.autoFix,
      enabled: false,
    },
  };
}

/** 写入 loop.config.generated.js 供用户采纳 */
export function writeGeneratedConfig(cwd: string, result: ProjectDetectResult): string {
  const outPath = path.join(cwd, 'loop.config.generated.js');
  if (fs.existsSync(outPath)) {
    return outPath;
  }

  const config = buildConfigFromDetect(result);
  const lines = [
    '/**',
    ' * 由 loop-engine auto 探测自动生成，可按需重命名为 loop.config.js',
    ` * 生成时框架: ${result.framework} | 包管理: ${result.packageManager} | 构建: ${result.bundler}`,
    ' */',
    `export default ${JSON.stringify(config, null, 2)};`,
    '',
  ];
  fs.writeFileSync(outPath, lines.join('\n'), 'utf-8');
  return outPath;
}

export function formatDetectSummary(result: ProjectDetectResult): string {
  const lines = [
    `包管理: ${result.packageManager} | 框架: ${result.framework} | 构建: ${result.bundler}`,
    result.detected.length
      ? `将执行: ${result.detected.map((d) => `${d.name}(${d.reason})`).join(' · ')}`
      : '将执行: （无）',
  ];
  if (result.skipped.length) {
    lines.push(`已跳过: ${result.skipped.map((s) => `${s.check}—${s.reason}`).join(' | ')}`);
  }
  return lines.join('\n');
}

function detectPackageManager(cwd: string): PackageManager {
  if (fs.existsSync(path.join(cwd, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(cwd, 'yarn.lock'))) return 'yarn';
  return 'npm';
}

function detectFramework(deps: Record<string, string>, _cwd: string): Framework {
  if (deps.vue || deps['@vue/runtime-core']) return 'vue3';
  if (deps.react || deps['react-dom']) return 'react';
  return 'auto';
}

function detectBundler(cwd: string, deps: Record<string, string>): Bundler {
  if (fs.existsSync(path.join(cwd, 'vite.config.ts')) || fs.existsSync(path.join(cwd, 'vite.config.js'))) {
    return 'vite';
  }
  if (fs.existsSync(path.join(cwd, 'webpack.config.js')) || deps.webpack) return 'webpack';
  if (!fs.existsSync(path.join(cwd, 'package.json'))) return 'none';
  return 'unknown';
}

function findScript(scripts: Record<string, string>, candidates: string[]): string | null {
  for (const name of candidates) {
    if (scripts[name]) return name;
  }
  return null;
}

function hasEslintConfig(cwd: string): boolean {
  const names = [
    'eslint.config.js',
    'eslint.config.mjs',
    'eslint.config.cjs',
    '.eslintrc.cjs',
    '.eslintrc.js',
    '.eslintrc.json',
  ];
  return names.some((n) => fs.existsSync(path.join(cwd, n)));
}

function findOpenapi(cwd: string): string | null {
  for (const rel of OPENAPI_CANDIDATES) {
    if (fs.existsSync(path.join(cwd, rel))) return rel;
  }
  return null;
}

function guessWatchDirs(cwd: string, hasPkg: boolean): string[] {
  const candidates = ['src', 'app', 'pages', 'components', 'lib', 'web', 'e2e', 'modules'];
  const existing = candidates.filter((d) => fs.existsSync(path.join(cwd, d)));
  return existing.length ? existing : hasPkg ? ['src'] : ['.'];
}
