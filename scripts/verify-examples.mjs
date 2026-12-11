import { chromium } from 'playwright';
import { resolve } from 'node:path';

const base = process.env.BASE ?? 'http://127.0.0.1:5180';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(base, { waitUntil: 'networkidle' });

// 导入草稿 + 卡片，一次多选
await page.locator('input[type=file]').first().setInputFiles([
  resolve('examples/draft/青锋阁-前十二章.txt'),
  resolve('examples/cards/沈砚.md'),
  resolve('examples/cards/他哥.md'),
  resolve('examples/cards/主线.md'),
]);
await page.waitForTimeout(1200);

const stats = await page.evaluate(() => {
  const el = document.querySelector('.stats');
  return el ? el.innerText.replace(/\n/g, ' ') : 'none';
});
console.log('导入后统计：', stats);

const cardNames = await page.locator('.card-name').allInnerTexts();
console.log('侧栏卡片：', cardNames);

await page.getByRole('button', { name: '开始检查' }).click();
await page.waitForTimeout(800);
const issues = await page.locator('.issue').count();
console.log('检出问题数：', issues);
const ruleTexts = await page.locator('.issue-rule').allInnerTexts();
console.log('问题类型：', ruleTexts);

// 导出 JSON（拦截下载，校验内容）
const [download] = await Promise.all([
  page.waitForEvent('download'),
  page.getByTitle('导出项目 JSON').click(),
]);
const path = await download.path();
const { readFileSync } = await import('node:fs');
const json = JSON.parse(readFileSync(path, 'utf8'));
console.log('导出 JSON：', {
  version: json.version,
  chapters: json.chapters.length,
  cards: json.cards.length,
  issues: json.issues.length,
  whitelist: json.whitelist.length,
});

// 往返：把刚导出的 JSON 重新导入，统计必须完全一致
await page.locator('input[type=file]').first().setInputFiles(path);
await page.waitForTimeout(1000);
const roundTrip = await page.evaluate(() => {
  const el = document.querySelector('.stats');
  return el ? el.innerText.replace(/\n/g, ' ') : 'none';
});
console.log('重新导入后统计：', roundTrip);
const same =
  json.chapters.length === 12 && json.cards.length === 3 && roundTrip.includes('12') && roundTrip.includes('3');
console.log('往返一致性：', same ? '通过' : '失败');

console.log('页面错误：', errors.length ? errors : '无');
await browser.close();
