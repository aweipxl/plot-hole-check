// 极端条件实测：48 万字草稿 + 53 张卡片的导入、切章、检查、找人名、导出。
// 只用于本地验证，不参与构建。

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const TMP = path.join(ROOT, 'tmp-perf');
const URL = 'http://127.0.0.1:5180/';

const NAMES = ['沈砚', '苏晚', '陆知远', '叶清', '周砚白', '陈九', '顾长风', '林照', '许鹤', '秦无咎'];
const TITLES = ['山门', '药圃', '秋试', '断魂崖', '雪原', '夜话', '旧册', '春汛'];

function buildDraft(chapters = 220) {
  const parts = [];
  for (let i = 1; i <= chapters; i += 1) {
    parts.push(`第${i}章 ${TITLES[i % TITLES.length]}`);
    for (let p = 0; p < 20; p += 1) {
      const a = NAMES[(i + p) % NAMES.length];
      const b = NAMES[(i + p + 3) % NAMES.length];
      parts.push(
        `${a}把剑横在膝上，看了${b}一眼。山风从檐下穿过，灯火晃了晃。他想起三年前的那个冬天，` +
          `${b}说过一句话，当时谁也没当真。如今再想起来，那句话的分量不太一样了。` +
          `${a}没有应声，只是把手按在剑柄上，指节发白。屋外有人走过，脚步很轻。`,
      );
    }
    parts.push('');
  }
  return parts.join('\n');
}

function buildProjectJson(chapters, cards) {
  return JSON.stringify(
    { version: 1, fileName: '压测 · 48 万字', chapters, cards, issues: [], whitelist: [] },
    null,
    2,
  );
}

function makeChapters(text) {
  const lines = text.split('\n');
  const out = [];
  let cur = null;
  for (const line of lines) {
    const m = line.match(/^第(\d+)章\s*(.*)$/);
    if (m) {
      if (cur) out.push(cur);
      cur = { index: Number(m[1]), title: line.trim(), paragraphs: [], chars: 0 };
    } else if (cur && line.trim()) {
      cur.paragraphs.push(line.trim());
    }
  }
  if (cur) out.push(cur);
  for (const c of out) c.chars = c.paragraphs.join('').length;
  return out;
}

function makeCards() {
  const cards = [];
  NAMES.forEach((name, i) => {
    cards.push({
      id: `ch-${i}`,
      type: 'character',
      name,
      aliases: [`${name.slice(0, 1)}三`],
      former_names: [],
      status: i < 5 ? 'dead' : 'alive',
      death_chapter: i < 5 ? 180 : null,
      first_chapter: 1,
      body: '',
    });
  });
  for (let i = 0; i < 20; i += 1) {
    cards.push({
      id: `fs-${i}`,
      type: 'foreshadow',
      title: `伏笔 ${i + 1}`,
      planted_chapter: 1 + i * 5,
      payoff_chapter: null,
      related: [],
      body: '',
    });
  }
  for (let i = 0; i < 3; i += 1) {
    cards.push({
      id: `tl-${i}`,
      type: 'timeline',
      name: `时间线 ${i + 1}`,
      events: Array.from({ length: 40 }, (_, k) => ({
        chapter: k * 5 + 1,
        story_date: `承平${3 + (k % 3)}年 ${((k % 12) + 1)}月初${(k % 9) + 1}`,
        event: `事件 ${k}`,
      })),
      body: '',
    });
  }
  return cards;
}

async function main() {
  fs.mkdirSync(TMP, { recursive: true });
  const draft = buildDraft();
  const chapters = makeChapters(draft);
  const totalChars = chapters.reduce((s, c) => s + c.chars, 0);
  const cards = makeCards();

  const draftPath = path.join(TMP, '48万字.txt');
  const jsonPath = path.join(TMP, '48万字-53卡.json');
  fs.writeFileSync(draftPath, draft, 'utf8');
  fs.writeFileSync(jsonPath, buildProjectJson(chapters, cards), 'utf8');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  const row = (k, v) => console.log(`  ${k.padEnd(26)} ${v}`);

  console.log('=== 压测开始 ===');
  row('草稿', `${chapters.length} 章 / ${(totalChars / 10000).toFixed(1)} 万字`);
  row('卡片', `${cards.length} 张（人物 10 / 伏笔 20 / 时间线 3）`);

  /* 1. 纯 txt 导入：测切章 */
  await page.goto(URL, { waitUntil: 'networkidle' });
  let t = Date.now();
  await page.locator('input[type=file]').first().setInputFiles(draftPath);
  await page.waitForFunction(() => document.querySelectorAll('.stat').length >= 4, null, { timeout: 60000 });
  row('txt 导入并切章', `${Date.now() - t} ms`);
  const stats1 = await page.locator('.stats').innerText();
  row('识别结果', stats1.replace(/\n/g, ' '));

  /* 2. JSON 导入（含 53 张卡） */
  await page.goto(URL, { waitUntil: 'networkidle' });
  t = Date.now();
  await page.locator('input[type=file]').first().setInputFiles(jsonPath);
  await page.waitForFunction(() => document.querySelectorAll('.issue, .empty-issues').length >= 0 && !!document.querySelector('.stats'), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  row('JSON 导入（含卡片）', `${Date.now() - t} ms`);

  /* 3. 全量检查 */
  t = Date.now();
  await page.getByRole('button', { name: /开始检查/ }).click();
  await page.waitForFunction(
    () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('开始检查')),
    null,
    { timeout: 120000 },
  );
  await page.waitForTimeout(300);
  row('全量检查（33 卡）', `${Date.now() - t} ms`);
  const issueTotal = await page.evaluate(() => document.querySelector('.stats')?.innerText.match(/(\d+)\s*条疑似问题/)?.[1] ?? '?');
  row('检出条数', issueTotal);

  /* 4. 章节跳转 */
  t = Date.now();
  const nextBtn = page.locator('.reader-nav button').last();
  for (let i = 0; i < 10; i += 1) await nextBtn.click();
  row('连续翻 10 章', `${Date.now() - t} ms`);

  /* 5. 从正文找人名 */
  t = Date.now();
  await page.locator('.side-foot button').first().click();
  const opened = await page
    .waitForSelector('.cand-grid', { timeout: 120000 })
    .then(() => true)
    .catch(() => false);
  row('从正文找人名', opened ? `${Date.now() - t} ms` : '超时失败');
  if (opened) {
    const candNames = await page.locator('.cand-name').allInnerTexts();
    row('候选人数', String(candNames.length));
    row('候选名单', candNames.join(' / '));
    await page.keyboard.press('Escape');
  }

  /* 6. 导出 JSON */
  const dl = page.waitForEvent('download', { timeout: 120000 });
  t = Date.now();
  await page.getByTitle('导出项目 JSON').click();
  const file = await dl;
  const saved = path.join(TMP, 'export.json');
  await file.saveAs(saved);
  const size = fs.statSync(saved).size;
  row('导出 JSON', `${Date.now() - t} ms / ${(size / 1024 / 1024).toFixed(2)} MB`);

  /* 7. 重新导入导出的 JSON */
  await page.goto(URL, { waitUntil: 'networkidle' });
  t = Date.now();
  await page.locator('input[type=file]').first().setInputFiles(saved);
  await page.waitForFunction(() => !!document.querySelector('.stats'), null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const stats3 = await page.evaluate(() => document.querySelector('.stats')?.innerText.replace(/\n/g, ' ') ?? '');
  row('往返重新导入', `${Date.now() - t} ms`);
  row('往返后统计', stats3);


  /* 9. 无章节标记的长文本：整篇会落成 1 章，测渲染是否被拖死 */
  const plainPath = path.join(TMP, '无章节标记.txt');
  if (fs.existsSync(plainPath)) {
    await page.goto(URL, { waitUntil: 'networkidle' });
    t = Date.now();
    await page.locator('input[type=file]').first().setInputFiles(plainPath);
    const ok = await page
      .waitForFunction(() => document.querySelectorAll('.reader p').length > 0, null, { timeout: 30000 })
      .then(() => true)
      .catch(() => false);
    row('无标记长文本导入', ok ? `${Date.now() - t} ms` : '30 秒内未渲染');
    const info = await page.evaluate(() => ({
      paras: document.querySelectorAll('.reader p').length,
      stats: document.querySelector('.stats')?.innerText.replace(/\n/g, ' ') ?? '',
      warn: document.querySelector('.warn-banner')?.innerText.slice(0, 40) ?? '无警告',
    }));
    row('渲染段落数', String(info.paras));
    row('识别结果', info.stats);
    row('警告条', info.warn);
  }

  /* 10. GBK 编码 */
  const gbkPath = path.join(TMP, 'GBK编码.txt');
  if (fs.existsSync(gbkPath)) {
    await page.goto(URL, { waitUntil: 'networkidle' });
    t = Date.now();
    await page.locator('input[type=file]').first().setInputFiles(gbkPath);
    await page.waitForFunction(() => !!document.querySelector('.stats'), null, { timeout: 30000 });
    await page.waitForTimeout(400);
    const g = await page.evaluate(() => document.querySelector('.reader-title')?.textContent ?? '');
    row('GBK 导入', `${Date.now() - t} ms`);
    row('GBK 首章标题', g);
  }

  /* 8. 内存 */
  const mem = await page.evaluate(() => {
    const m = performance.memory;
    return m ? `${(m.usedJSHeapSize / 1024 / 1024).toFixed(0)} MB` : '不可用';
  });
  row('JS 堆占用', mem);
  row('页面错误', errors.length ? errors.join(' | ') : '无');

  await browser.close();
  console.log('=== 压测结束 ===');
}

main().catch((e) => {
  console.error('压测失败：', e.message);
  process.exit(1);
});
