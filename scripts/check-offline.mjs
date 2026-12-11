// 三道离线检查。任何一道失败即退出码 1。
// 1. 依赖白名单
// 2. src/ 静态扫描网络 API
// 3. 构建产物运行时零请求（Playwright 全流程）

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';

const ALLOWED_DEPS = new Set(['react', 'react-dom']);
const ALLOWED_DEV = new Set([
  '@types/react',
  '@types/react-dom',
  '@vitejs/plugin-react',
  'typescript',
  'vite',
  'vitest',
  'playwright',
  // 构建期插件：只负责把产物内联成单文件，不进运行时包
  'vite-plugin-singlefile',
]);

const FORBIDDEN = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bEventSource\b/,
  /\bsendBeacon\b/,
  /\bnavigator\.onLine\b/,
  /\bimport\s*\(\s*['"`]https?:/,
  /\baxios\b/,
  /\bhttps?:\/\/(?!127\.0\.0\.1|localhost)[a-z0-9.-]+/i,
];

let failed = 0;
const fail = (msg) => {
  console.error(`  ✗ ${msg}`);
  failed += 1;
};
const ok = (msg) => console.log(`  ✓ ${msg}`);

/* ---------- 1. 依赖白名单 ---------- */
console.log('\n[1/3] 依赖白名单');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
for (const name of Object.keys(pkg.dependencies ?? {})) {
  if (!ALLOWED_DEPS.has(name)) fail(`未在白名单的运行时依赖：${name}`);
}
for (const name of Object.keys(pkg.devDependencies ?? {})) {
  if (!ALLOWED_DEV.has(name)) fail(`未在白名单的开发依赖：${name}`);
}
if (failed === 0) {
  ok(`运行时依赖 ${Object.keys(pkg.dependencies ?? {}).length} 个，全部在白名单内`);
}

/* ---------- 2. 静态扫描 ---------- */
console.log('\n[2/3] 静态扫描 src/');
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(p))) out.push(p);
  }
  return out;
}
const files = walk('src');
let hits = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  text.split('\n').forEach((line, i) => {
    if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
    for (const re of FORBIDDEN) {
      if (re.test(line)) {
        fail(`${file}:${i + 1} 命中 ${re}  →  ${line.trim().slice(0, 90)}`);
        hits += 1;
      }
    }
  });
}
if (hits === 0) ok(`扫描 ${files.length} 个源文件，未发现网络调用`);

/* ---------- 3. 运行时零请求 ---------- */
console.log('\n[3/3] 运行时零请求');
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'silent' });
const base = 'http://127.0.0.1:4174';
const browser = await chromium.launch();
const page = await browser.newPage();

const outbound = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) return;
  outbound.push(u);
});

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '载入示例，先看效果' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '开始检查' }).click();
  await page.waitForTimeout(600);
  const count = await page.locator('.issue').count();
  if (count === 0) fail('示例未产出任何问题，检查逻辑可能失效');
  else ok(`全流程跑通，示例检出 ${count} 条问题`);

  if (outbound.length > 0) {
    outbound.forEach((u) => fail(`出现外部请求：${u}`));
  } else {
    ok('全流程零外部请求');
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}

console.log('');
if (failed > 0) {
  console.error(`离线检查失败：${failed} 项`);
  process.exit(1);
}
console.log('离线检查通过：依赖白名单 / 静态扫描 / 运行时零请求');
