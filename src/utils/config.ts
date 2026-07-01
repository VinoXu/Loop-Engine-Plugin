/**
 * 配置加载：loop.config.js 优先，否则 Auto 探测
 */
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import type { LoopConfig, LlmConfig } from '../types.js';
import { hydratePrdConfig } from './prd.js';
import { cloneDefaultConfig } from '../config/defaults.js';
import {
  buildConfigFromDetect,
  detectProject,
  writeGeneratedConfig,
  type ProjectDetectResult,
} from '../core/detect.js';

export type ConfigSource = 'file' | 'auto' | 'default';

export interface ResolvedConfig {
  config: LoopConfig;
  source: ConfigSource;
  detect?: ProjectDetectResult;
  configPath?: string;
}

export function getDefaultConfig(): LoopConfig {
  return cloneDefaultConfig();
}

export interface ResolveOptions {
  configPath?: string;
  cwd?: string;
  auto?: boolean;
  writeGenerated?: boolean;
}

const DEFAULT_CONFIG_FILE = 'loop.config.js';

export async function resolveConfig(opts: ResolveOptions = {}): Promise<ResolvedConfig> {
  const cwd = opts.cwd ?? process.cwd();
  const configPath = opts.configPath ?? DEFAULT_CONFIG_FILE;
  const abs = path.resolve(cwd, configPath);
  const auto = opts.auto !== false;

  if (fs.existsSync(abs)) {
    const config = finalizeConfig(await loadLoopConfigFromFile(abs), cwd);
    return { config, source: 'file', configPath: abs };
  }

  if (auto) {
    const detect = detectProject(cwd);
    const config = finalizeConfig(buildConfigFromDetect(detect), cwd);
    if (opts.writeGenerated !== false) {
      writeGeneratedConfig(cwd, detect);
    }
    return { config, source: 'auto', detect };
  }

  return { config: finalizeConfig(cloneDefaultConfig(), cwd), source: 'default' };
}

export async function loadLoopConfig(configPath: string, cwd = process.cwd()): Promise<LoopConfig> {
  const resolved = await resolveConfig({ configPath, cwd });
  return resolved.config;
}

async function loadLoopConfigFromFile(abs: string): Promise<LoopConfig> {
  const mod = await import(pathToFileURL(abs).href);
  const user = mod.default ?? mod;
  return deepMerge(
    cloneDefaultConfig() as unknown as Record<string, unknown>,
    user as Record<string, unknown>,
  ) as unknown as LoopConfig;
}

export async function loadLlmConfig(
  config: LoopConfig,
  cwd = process.cwd(),
): Promise<LlmConfig | null> {
  if (!config.llm.enabled) return null;
  const abs = path.resolve(cwd, config.llm.configFile);
  if (!fs.existsSync(abs)) return null;
  const mod = await import(pathToFileURL(abs).href);
  return (mod.default ?? mod) as LlmConfig;
}

function deepMerge<T extends Record<string, unknown>>(base: T, patch: Partial<T>): T {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof base[k] === 'object') {
      out[k as keyof T] = deepMerge(base[k] as Record<string, unknown>, v as Record<string, unknown>) as T[keyof T];
    } else if (v !== undefined) {
      out[k as keyof T] = v as T[keyof T];
    }
  }
  return out;
}

function finalizeConfig(config: LoopConfig, cwd: string): LoopConfig {
  return hydratePrdConfig(config, cwd);
}
