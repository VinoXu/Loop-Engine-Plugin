/**
 * 本地 HTML 看板（浏览器打开，不依赖编辑器）
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { LoopConfig } from '../types.js';
import { log } from '../utils/logger.js';

export async function serveReport(config: LoopConfig): Promise<void> {
  const runsDir = path.resolve(process.cwd(), config.report.dir);
  const port = config.report.servePort;

  const server = http.createServer((_req, res) => {
    const runs = fs.existsSync(runsDir)
      ? fs.readdirSync(runsDir).filter((d) => fs.existsSync(path.join(runsDir, d, 'report.json')))
      : [];

    const items = runs.map((id) => {
      const raw = fs.readFileSync(path.join(runsDir, id, 'report.json'), 'utf-8');
      return JSON.parse(raw);
    });

    const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><title>Loop Engine 看板</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px;background:#f6f8fa}
.card{background:#fff;border-radius:8px;padding:16px;margin-bottom:12px;box-shadow:0 1px 3px #0001}
.badge{padding:2px 8px;border-radius:4px;font-size:12px;background:#dbeafe}
.err{color:#b91c1c;font-size:13px;white-space:pre-wrap}
</style></head><body>
<h1>Loop Engine 看板</h1>
<p>runs 目录: ${runsDir}</p>
${items.length ? items.map((r) => `
<div class="card">
  <strong>runId=${r.runId}</strong> <span class="badge">${r.state}</span>
  <div>开始: ${r.startedAt} ${r.finishedAt ? '结束: ' + r.finishedAt : ''}</div>
  <div>问题: ${(r.issues||[]).length} | 修复: ${(r.fixesApplied||[]).join(', ') || '无'}</div>
  ${r.detect ? `<div style="font-size:12px;color:#666">配置: ${r.detect.source} | 执行: ${(r.detect.ran||[]).join(', ') || '无'}</div>` : ''}
  ${(r.issues||[]).slice(0,3).map((i: {source:string;message:string}) => `<div class="err">[${i.source}] ${i.message.slice(0,200)}</div>`).join('')}
</div>`).join('') : '<p>暂无运行记录，请先 loop-engine run</p>'}
</body></html>`;

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  server.listen(port, () => log.ok(`看板 http://127.0.0.1:${port}`));
}
