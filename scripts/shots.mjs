import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

// 记录所有网络请求，用来验证「零网络请求」
const requests = [];
page.on('request', (r) => requests.push(r.url()));

await page.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/01-welcome.png`, fullPage: false });

// 载入示例
await page.getByRole('button', { name: '载入示例，先看效果' }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/02-loaded.png`, fullPage: false });

// 开始检查
await page.getByRole('button', { name: '开始检查' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/03-issues.png`, fullPage: false });

// 点第一条问题
const firstIssue = page.locator('.issue').first();
if (await firstIssue.count()) {
  await firstIssue.click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/04-locate.png`, fullPage: false });
}

// 打开人物卡
await page.locator('.card-item').first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/05-card.png`, fullPage: false });
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

// 人名候选
await page.getByRole('button', { name: '从正文找人名' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/06-candidates.png`, fullPage: false });
await page.keyboard.press('Escape');

// 统计
const stat = await page.evaluate(() => {
  const el = document.querySelector('.stats');
  return el ? el.innerText.replace(/\n/g, ' | ') : 'none';
});

console.log('顶栏统计：', stat);
console.log('页面错误：', errors.length ? errors : '无');
const external = requests.filter((u) => !u.startsWith('http://127.0.0.1:5180') && !u.startsWith('data:'));
console.log('非本地请求：', external.length ? external : '无');

await browser.close();
