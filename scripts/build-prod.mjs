import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();

function step(label, fn) {
  const start = Date.now();
  process.stdout.write(`\n▶ ${label}\n`);
  fn();
  process.stdout.write(`✓ ${label} (${((Date.now() - start) / 1000).toFixed(1)}s)\n`);
}

function run(command) {
  execSync(command, {
    stdio: 'inherit',
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=8192',
    },
  });
}

step('编译服务端 (nest build)', () => run('npx nest build'));
step('编译前端 (vite build)', () => run('npx vite build --config vite.config.ts'));

step('整理前端产物', () => {
  const clientDir = join(root, 'dist', 'client');
  if (!existsSync(clientDir)) {
    throw new Error('未找到 dist/client，构建可能失败');
  }

  // vite 输出把 index.html 放在 dist/client/client/（平台模板行为），
  // 这里统一搬到 dist/client/index.html，服务端视图目录只认这一层。
  const nested = join(clientDir, 'client');
  if (existsSync(nested)) {
    for (const name of readdirSync(nested)) {
      const from = join(nested, name);
      const to = join(clientDir, name);
      if (existsSync(to)) {
        copyFileSync(from, to);
      } else {
        renameSync(from, to);
      }
    }
  }

  const publicDir = join(root, 'client', 'public');
  if (existsSync(publicDir)) {
    for (const name of readdirSync(publicDir)) {
      const to = join(clientDir, name);
      if (!existsSync(to)) {
        copyFileSync(join(publicDir, name), to);
      }
    }
  }

  const indexFile = join(clientDir, 'index.html');
  if (!existsSync(indexFile)) {
    throw new Error('dist/client/index.html 缺失，无法提供页面');
  }
});

process.stdout.write('\n✅ 构建完成：node dist/server/main.js\n');
process.stdout.write(`   产物目录：${join(root, 'dist', dirname('server/main.js'))}\n`);
