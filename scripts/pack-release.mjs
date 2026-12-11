// 本地打离线发布包。CI 上用 zip 命令，Windows 上用 Compress-Archive。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const html = 'dist-single/伏笔查.html';
const note = 'release/使用说明.txt';
const out = `release/plot-hole-check-v${pkg.version}.zip`;

if (!fs.existsSync(html)) {
  console.error(`找不到 ${html}，先跑 npm run build:single`);
  process.exit(1);
}
if (!fs.existsSync(note)) {
  console.error(`找不到 ${note}，发布包里必须带使用说明`);
  process.exit(1);
}

fs.mkdirSync('release', { recursive: true });
if (fs.existsSync(out)) fs.rmSync(out);

if (process.platform === 'win32') {
  // Compress-Archive 的路径分隔符用反斜杠
  const list = [html, note].map((p) => path.resolve(p).replace(/\//g, '\\'));
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -LiteralPath ${list.map((p) => `'${p}'`).join(',')} -DestinationPath '${path.resolve(out)}' -Force`,
    ],
    { stdio: 'inherit' }
  );
} else {
  execFileSync('zip', ['-9', '-j', out, html, note], { stdio: 'inherit' });
}

const kb = (fs.statSync(out).size / 1024).toFixed(1);
console.log(`✓ 发布包：${out}（${kb} KB）`);
