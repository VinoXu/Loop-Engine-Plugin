/**
 * PRD：读取项目已有文档路径（插件不创建 PRD 文件）
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LoopConfig, PrdFormat } from '../types.js';
import { log } from './logger.js';

export interface ResolvedPrd {
  file: string;
  resolvedPath: string;
  exists: boolean;
  format: PrdFormat;
  enabled: boolean;
}

export function resolvePrdReference(cwd: string, prd: LoopConfig['prd']): ResolvedPrd | null {
  if (!prd?.file?.trim()) {
    return null;
  }
  if (prd.enabled === false) {
    return null;
  }

  const resolvedPath = path.resolve(cwd, prd.file);
  const exists = fs.existsSync(resolvedPath);
  return {
    file: prd.file,
    resolvedPath,
    exists,
    format: detectPrdFormat(prd.file),
    enabled: true,
  };
}

function detectPrdFormat(file: string): PrdFormat {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.md' || ext === '.markdown') return 'markdown';
  if (ext === '.json') return 'json';
  if (ext === '.yaml' || ext === '.yml') return 'yaml';
  if (ext === '.openapi') return 'openapi';
  return 'unknown';
}

/** 挂载解析结果，供采集器使用 */
export function hydratePrdConfig(config: LoopConfig, cwd: string): LoopConfig {
  const resolved = resolvePrdReference(cwd, config.prd);
  if (!resolved) {
    return config;
  }
  return {
    ...config,
    prd: {
      ...config.prd,
      resolvedPath: resolved.resolvedPath,
      exists: resolved.exists,
      format: resolved.format,
    },
  };
}

/** PRD 路径检测（文件存在、可读） */
export function checkPrdFile(resolved: ResolvedPrd): { ok: boolean; message: string } {
  if (!resolved.exists) {
    return {
      ok: false,
      message: `PRD 文件不存在: ${resolved.file}（请在 loop.config.js 中配置项目已有 PRD 路径）`,
    };
  }

  try {
    fs.accessSync(resolved.resolvedPath, fs.constants.R_OK);
  } catch {
    return { ok: false, message: `PRD 文件不可读: ${resolved.file}` };
  }

  const stat = fs.statSync(resolved.resolvedPath);
  if (!stat.isFile()) {
    return { ok: false, message: `PRD 路径不是文件: ${resolved.file}` };
  }

  if (stat.size === 0) {
    return { ok: false, message: `PRD 文件为空: ${resolved.file}` };
  }

  return { ok: true, message: `PRD 已就绪 (${resolved.format}): ${resolved.file}` };
}

export function logPrdStatus(cwd: string, prd: LoopConfig['prd']): void {
  if (!prd?.file?.trim()) {
    log.info('PRD：未配置（在 loop.config.js 的 prd.file 填写项目已有 PRD 路径）');
    return;
  }
  if (prd.enabled === false) {
    log.info(`PRD：已配置 ${prd.file}，当前 enabled: false（跳过检测）`);
    return;
  }
  const resolved = resolvePrdReference(cwd, prd);
  if (!resolved) {
    return;
  }
  const result = checkPrdFile(resolved);
  if (result.ok) {
    log.ok(result.message);
  } else {
    log.warn(result.message);
  }
}
