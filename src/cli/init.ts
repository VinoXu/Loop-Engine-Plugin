/**
 * loop-engine init：写入配置模板与 gitignore 条目
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { log } from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES = path.resolve(__dirname, '../../shared/templates');

export async function initProject(cwd: string): Promise<void> {
  const copies: Array<[string, string]> = [
    ['loop.config.example.js', 'loop.config.js'],
    ['loop.llm.config.example.js', 'loop.llm.config.example.js'],
    ['env.loop.llm.example', '.env.loop.llm.example'],
  ];

  for (const [src, dest] of copies) {
    const from = path.join(TEMPLATES, src);
    const to = path.join(cwd, dest);
    if (fs.existsSync(to)) {
      log.warn(`已存在，跳过: ${dest}`);
      continue;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    log.ok(`已创建 ${dest}`);
  }

  appendGitignore(cwd);
  log.ok('初始化完成。可直接 loop-engine run（auto）；或编辑 loop.config.js 精细控制');
}

function appendGitignore(cwd: string): void {
  const gi = path.join(cwd, '.gitignore');
  const block = `
# loop-engine
loop.llm.config.js
loop.config.generated.js
.env.loop.llm
.loop-engine/runs/
.loop-engine/secrets/
`;
  if (!fs.existsSync(gi)) {
    fs.writeFileSync(gi, block.trimStart(), 'utf-8');
    return;
  }
  const content = fs.readFileSync(gi, 'utf-8');
  if (!content.includes('.loop-engine/runs')) {
    fs.appendFileSync(gi, block, 'utf-8');
  }
}
