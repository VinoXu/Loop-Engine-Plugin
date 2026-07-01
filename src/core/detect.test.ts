import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectProject, buildConfigFromDetect } from './detect.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliOnlyRoot = path.resolve(__dirname, '../../examples/cli-only');

describe('detectProject', () => {
  it('探测 cli-only 示例的 scripts', () => {
    const result = detectProject(cliOnlyRoot);
    expect(result.hasPackageJson).toBe(true);
    expect(result.detected.map((d) => d.name)).toContain('lint');
    expect(result.detected.map((d) => d.name)).toContain('typecheck');
    expect(result.detected.map((d) => d.name)).toContain('unit');
  });

  it('auto 配置默认关闭 autoFix', () => {
    const result = detectProject(cliOnlyRoot);
    const config = buildConfigFromDetect(result);
    expect(config.autoFix.enabled).toBe(false);
  });
});
