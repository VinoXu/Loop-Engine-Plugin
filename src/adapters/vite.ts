/**
 * Vite 适配器：注入 dev server 文件变更回调
 */
import type { Plugin } from 'vite';

export interface LoopViteOptions {
  configFile?: string;
  mode?: 'light' | 'full';
}

export function loopEngineVite(options: LoopViteOptions = {}): Plugin {
  return {
    name: 'loop-engine-vite',
    apply: 'serve',
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (/\.(vue|tsx?|jsx?)$/.test(file)) {
          server.config.logger.info(`[loop-engine] 文件变更: ${file}`);
          // 实际项目内：动态 import loop-engine runLoop
        }
      });
    },
  };
}
