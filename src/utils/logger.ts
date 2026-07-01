/**
 * 日志工具
 */
import chalk from 'chalk';

export const log = {
  info: (msg: string) => console.log(chalk.cyan('[loop-engine]'), msg),
  ok: (msg: string) => console.log(chalk.green('[loop-engine]'), msg),
  warn: (msg: string) => console.warn(chalk.yellow('[loop-engine]'), msg),
  error: (msg: string) => console.error(chalk.red('[loop-engine]'), msg),
  step: (msg: string) => console.log(chalk.blue('→'), msg),
};
