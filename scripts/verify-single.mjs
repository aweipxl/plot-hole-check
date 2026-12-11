// 用 file:// 协议打开单文件产物，验证「双击即用」是真的能用，不是假设。
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILE = path.resolve('dist-single/伏笔查.html');
if (!fs.existsSync(FILE)) {
  console.error('没有 dist-single/伏笔查.html，先跑 npm run build:single');
  process.exit(1);
}

const url = pathToFileURL(FILE).href;
const browser = await chromium.launch();
const page = await browser.newPage();

const external = [];
const consoleErrors = [];
page.on('request', (r) => {
  const u = r.url();
  if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u);
});
page.on('pageerror', (e) => consoleErrors.push(String(e)));

const row = (k, v) => console.log(`${k.padEnd(18, '　')} ${v}`);

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(800);

const env = await page.evaluate(() => ({
  secure: window.isSecureContext,
  localStorage: (() => {
    try {
      localStorage.setItem('__p', '1');
      localStorage.removeItem('__p');
      return 'ok';
    } catch (e) {
      return String(e).slice(0, 60);
    }
  })(),
  reactMounted: !!document.querySelector('#root')?.children.length,
  title: document.title,
}));

row('协议', 'file://');
row('secureContext', String(env.secure));
row('localStorage', env.localStorage);
row('React 挂载', env.reactMounted ? '成功' : '失败（白屏）');
row('页面标题', env.title || '(空)');

// 走一遍主流程：载入示例 → 开始检查
const loadBtn = page.getByRole('button', { name: /载入示例/ });
if (await loadBtn.count()) {
  await loadBtn.click();
  await page.waitForTimeout(900);
  const stats = await page.evaluate(() => document.querySelector('.stats')?.innerText.replace(/\n/g, ' ') ?? '无');
  row('载入示例', stats);

  const checkBtn = page.getByRole('button', { name: /开始检查/ });
  if (await checkBtn.count()) {
    await checkBtn.click();
    await page.waitForTimeout(900);
    const issues = await page.evaluate(() => document.querySelectorAll('.issue').length);
    row('开始检查', `${issues} 条问题`);
  } else {
    row('开始检查', '按钮未找到');
  }
} else {
  row('载入示例', '按钮未找到');
}

// 刷新后数据是否还在（file:// 下 localStorage 的持久性）
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(900);
const afterReload = await page.evaluate(() => document.querySelector('.stats')?.innerText.replace(/\n/g, ' ') ?? '无');
row('刷新后', afterReload);

row('外部请求', external.length ? external.join(', ') : '0 个');
row('页面错误', consoleErrors.length ? consoleErrors.slice(0, 3).join(' | ') : '0 个');

await browser.close();
process.exit(env.reactMounted && external.length === 0 && consoleErrors.length === 0 ? 0 : 1);
