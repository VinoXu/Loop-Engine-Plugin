/**
 * Webpack 适配器占位
 */
export function loopEngineWebpack(_options: Record<string, unknown> = {}) {
  return {
    apply(compiler: { hooks: { done: { tap: (n: string, fn: () => void) => void } } }) {
      compiler.hooks.done.tap('LoopEngineWebpack', () => {
        // 构建完成后可触发 loop-engine run
      });
    },
  };
}
