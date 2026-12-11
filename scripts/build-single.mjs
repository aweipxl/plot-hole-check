// 把单文件构建产物整理成「双击就能用」的形态，并在构建阶段就拦住外链。
// 校验点：产物里不能出现任何 http(s):// 或 src="/... 形式的外部引用。
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'dist-single';
const SRC = path.join(OUT, 'index.html');
const NAME = '伏笔查.html';

if (!fs.existsSync(SRC)) {
  console.error(`找不到 ${SRC}，构建没有产出预期文件`);
  process.exit(1);
}

let html = fs.readFileSync(SRC, 'utf8');

// 顶部注一句用途，作者右键看源码时能明白这是什么
html = html.replace(
  '<head>',
  `<head>
  <meta name="description" content="伏笔查：本地检查长篇小说的人物、时间线、伏笔与改名矛盾。单文件版，双击即可使用，不联网。" />`
);

// 断言：不能有外部资源引用。
// 先剥掉内联的 JS / CSS 内容，只看标签属性；否则会把压缩后的变量名当成路径。
const markupOnly = html
  .replace(/<script[\s\S]*?<\/script>/gi, '<script></script>')
  .replace(/<style[\s\S]*?<\/style>/gi, '<style></style>');

const external = [];
const tagRe = /<(?:script|link|img|iframe|source|video|audio)[^>]*?(?:src|href)=["']([^"']+)["']/gi;
let m;
while ((m = tagRe.exec(markupOnly)) !== null) {
  const ref = m[1].trim();
  if (ref && !ref.startsWith('#') && !ref.startsWith('data:')) external.push(ref);
}

// CSS 里的 url() 只认长得像路径的值（带 / . :），避免把函数参数当路径
const cssUrlRe = /url\((['"]?)([^)'"]+)\1\)/gi;
while ((m = cssUrlRe.exec(markupOnly)) !== null) {
  const ref = m[2].trim();
  if (ref && /[/.:]/.test(ref) && !ref.startsWith('data:')) external.push(ref);
}

if (external.length > 0) {
  console.error('单文件里仍有外部引用，双击打开会失败：');
  for (const r of external) console.error('  -', r);
  process.exit(1);
}

fs.writeFileSync(path.join(OUT, NAME), html, 'utf8');
if (NAME !== 'index.html') fs.rmSync(SRC);

const kb = (fs.statSync(path.join(OUT, NAME)).size / 1024).toFixed(1);
console.log(`✓ 单文件构建完成：${OUT}/${NAME}（${kb} KB）`);
console.log('✓ 外部引用检查：0 处');
