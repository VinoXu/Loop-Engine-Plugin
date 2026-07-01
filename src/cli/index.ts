/**
 * CLI 命令注册
 */
import { Command } from 'commander';
import path from 'node:path';
import fs from 'node:fs';
import { runLoop, getStateLabel } from '../core/engine.js';
import { detectProject, formatDetectSummary, writeGeneratedConfig } from '../core/detect.js';
import { resolveConfig } from '../utils/config.js';
import { resolveForRun } from '../utils/resolve-run.js';
import { initProject } from './init.js';
import { serveReport } from './report.js';
import { log } from '../utils/logger.js';
import { logPrdStatus } from '../utils/prd.js';
import { confirmBlocker } from '../core/confirm-blocker.js';

export async function runCli(argv: string[]): Promise<void> {
  const program = new Command();
  program
    .name('loop-engine')
    .description('前端 Loop 引擎：检测 → 分类 → 修复 → 复测 → 回滚（默认 Auto 零配置）')
    .version('0.2.0');

  program
    .command('run')
    .description('执行一轮 Loop（无 loop.config.js 时自动探测）')
    .option('-c, --config <path>', '配置文件路径', 'loop.config.js')
    .option('--light', '轻量模式（lint + typecheck）')
    .option('--cwd <dir>', '工作目录', process.cwd())
    .option('--no-auto', '禁用 auto 探测，使用内置默认模板')
    .option('--no-write-config', 'auto 模式下不写入 loop.config.generated.js')
    .action(async (opts) => {
      const configExists = fs.existsSync(path.resolve(opts.cwd, opts.config));
      const { resolved, detectMeta, summary } = await resolveForRun({
        configPath: opts.config,
        cwd: opts.cwd,
        auto: opts.auto !== false,
        writeGenerated: opts.writeConfig !== false,
      });

      if (resolved.source === 'auto') {
        log.info('配置来源: Auto 探测（未找到 loop.config.js）');
        if (summary) log.info(summary);
        log.info('已生成 loop.config.generated.js，确认后可重命名为 loop.config.js');
      } else if (configExists) {
        log.info(`配置来源: ${resolved.configPath}`);
      }

      const report = await runLoop({
        config: resolved.config,
        cwd: opts.cwd,
        mode: opts.light ? 'light' : 'full',
        detectMeta,
      });
      log.info(`状态: ${getStateLabel(report.state)} | runId=${report.runId}`);
      if (report.state !== 'DONE') process.exitCode = 1;
    });

  program
    .command('detect')
    .description('仅探测项目，不执行检测（查看将跑/跳过哪些项）')
    .option('--cwd <dir>', '工作目录', process.cwd())
    .option('--write-config', '写入 loop.config.generated.js')
    .action(async (opts) => {
      const result = detectProject(opts.cwd);
      console.log(formatDetectSummary(result));
      console.log('');
      for (const d of result.detected) {
        console.log(`  ✓ ${d.name}: ${d.command}`);
      }
      for (const s of result.skipped) {
        console.log(`  − ${s.check}: ${s.reason}`);
      }
      if (opts.writeConfig) {
        const p = writeGeneratedConfig(opts.cwd, result);
        log.ok(`已写入 ${p}`);
      }
      console.log('');
      logPrdStatus(opts.cwd, (await resolveConfig({ cwd: opts.cwd })).config.prd);
    });

  program
    .command('full-scan')
    .description('全量扫描')
    .option('-c, --config <path>', '配置文件', 'loop.config.js')
    .option('--no-auto', '禁用 auto')
    .action(async (opts) => {
      const cwd = process.cwd();
      const { resolved, detectMeta } = await resolveForRun({
        configPath: opts.config,
        cwd,
        auto: opts.auto !== false,
      });
      await runLoop({ config: resolved.config, cwd, mode: 'full', detectMeta });
    });

  program
    .command('init')
    .description('初始化项目配置与 Git 钩子模板')
    .option('--cwd <dir>', '目标目录', process.cwd())
    .action(async (opts) => {
      await initProject(opts.cwd);
    });

  program
    .command('watch')
    .description('监听文件变更触发 Loop')
    .option('-c, --config <path>', '配置文件', 'loop.config.js')
    .option('--no-auto', '禁用 auto')
    .action(async (opts) => {
      const chokidar = await import('chokidar');
      const cwd = process.cwd();
      const { resolved, detectMeta } = await resolveForRun({
        configPath: opts.config,
        cwd,
        auto: opts.auto !== false,
      });
      const dirs = resolved.detect?.watchDirs ?? detectProject(cwd).watchDirs;
      log.info(`监听 ${dirs.join(', ')} … Ctrl+C 退出`);
      chokidar.watch(dirs, { cwd, ignoreInitial: true }).on('change', async (file) => {
        log.step(`变更: ${file}`);
        await runLoop({ config: resolved.config, cwd, mode: 'light', detectMeta });
      });
    });

  program
    .command('watch-git')
    .description('输出 husky 钩子安装说明')
    .action(() => {
      log.info('请在 package.json 添加 husky，并引用 shared/templates/husky/*');
    });

  program
    .command('confirm')
    .description('确认 B 类改进方案后继续（须先编辑 improvement-plan.json）')
    .requiredOption('--run <runId>', '运行 ID')
    .option('--plan <path>', '改进方案 JSON 路径（默认 runs/<runId>/improvement-plan.json）')
    .option('-c, --config <path>', '配置文件', 'loop.config.js')
    .action(async (opts) => {
      const cwd = process.cwd();
      const { resolved } = await resolveForRun({ configPath: opts.config, cwd, auto: true });
      try {
        confirmBlocker({
          config: resolved.config,
          cwd,
          runId: opts.run,
          planPath: opts.plan,
        });
      } catch (e) {
        log.warn(e instanceof Error ? e.message : String(e));
        process.exitCode = 1;
      }
    });

  program
    .command('review')
    .description('查看最近一次 B 类阻塞的审阅报告路径')
    .option('-c, --config <path>', '配置文件', 'loop.config.js')
    .action(async (opts) => {
      const cwd = process.cwd();
      const { resolved } = await resolveForRun({ configPath: opts.config, cwd, auto: true });
      const pointer = path.resolve(cwd, resolved.config.report.dir, 'LATEST_BLOCKER');
      if (!fs.existsSync(pointer)) {
        log.info('暂无 B 类阻塞记录');
        return;
      }
      const latest = JSON.parse(fs.readFileSync(pointer, 'utf-8')) as {
        runId: string;
        reviewPath: string;
        planPath: string;
      };
      log.info(`runId: ${latest.runId}`);
      log.info(`审阅报告: ${latest.reviewPath}`);
      log.info(`改进方案: ${latest.planPath}`);
      log.info(`确认: loop-engine confirm --run ${latest.runId}`);
    });

  program
    .command('rollback')
    .description('回滚指定 run 的自动修复')
    .requiredOption('--run <runId>', '运行 ID')
    .action(async (opts) => {
      log.warn(`回滚 run=${opts.run}：请 git revert 对应 [loop-engine] 提交`);
    });

  program
    .command('report')
    .description('查看或启动本地看板')
    .option('--run <runId>', '指定 run')
    .option('--serve', '启动 HTTP 看板')
    .option('-c, --config <path>', '配置文件', 'loop.config.js')
    .action(async (opts) => {
      const { resolved } = await resolveForRun({ configPath: opts.config, auto: true });
      if (opts.serve) {
        await serveReport(resolved.config);
        return;
      }
      const dir = path.resolve(process.cwd(), resolved.config.report.dir, opts.run ?? '');
      log.info(`报告目录: ${dir}`);
    });

  program
    .command('webhook')
    .description('启动 CI Webhook 接收服务')
    .option('--port <n>', '端口', '9322')
    .action(async (opts) => {
      const http = await import('node:http');
      const port = Number(opts.port);
      http.createServer(async (req, res) => {
        if (req.method === 'POST') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, message: 'webhook received' }));
        } else {
          res.writeHead(404);
          res.end();
        }
      }).listen(port, () => log.ok(`Webhook 监听 http://127.0.0.1:${port}`));
    });

  await program.parseAsync(argv);
}
