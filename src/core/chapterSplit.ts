import type { Chapter, ParseResult } from './types';

const CN_DIGITS: Record<string, number> = {
  零: 0, 〇: 0, 一: 1, 壹: 1, 二: 2, 两: 2, 贰: 2, 三: 3, 叁: 3,
  四: 4, 肆: 4, 五: 5, 伍: 5, 六: 6, 陆: 6, 七: 7, 柒: 7, 八: 8, 捌: 8, 九: 9, 玖: 9,
};
const CN_UNITS: Record<string, number> = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };

export function cnToNumber(input: string): number {
  const s = input.trim();
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  let section = 0;
  let num = 0;
  for (const ch of s) {
    if (ch in CN_DIGITS) {
      num = CN_DIGITS[ch];
    } else if (ch in CN_UNITS) {
      const u = CN_UNITS[ch];
      if (num === 0 && u === 10) num = 1;
      section += num * u;
      num = 0;
    }
  }
  return section + num;
}

interface Pattern {
  name: string;
  re: RegExp;
  // 从匹配结果中取出章号；取不到返回 null
  num: (m: RegExpMatchArray) => number | null;
  // 标题文本
  title: (m: RegExpMatchArray, raw: string) => string;
}

const PATTERNS: Pattern[] = [
  {
    name: '第N章',
    re: /^[\s\u3000]*(第[\s\u3000]*([0-9]+|[零〇一二两三四五六七八九十百千]+)[\s\u3000]*[章节回卷幕话篇])(?:[\s\u3000:：、.．]*)(.*)$/,
    num: (m) => cnToNumber(m[2]),
    title: (_m, raw) => raw.trim().slice(0, 60),
  },
  {
    name: 'Chapter N',
    re: /^[\s\u3000]*(chapter[\s\u3000]*(\d+))(.*)$/i,
    num: (m) => parseInt(m[2], 10),
    title: (_m, raw) => raw.trim().slice(0, 60),
  },
  {
    name: 'Markdown 标题',
    re: /^[\s\u3000]*(#{1,3}[\s\u3000]+(.+))$/,
    num: () => null,
    title: (m) => m[2].trim().slice(0, 60),
  },
  {
    name: '数字编号',
    re: /^[\s\u3000]*(\d{1,4})[\s\u3000]*[、.．][\s\u3000]*(.*)$/,
    num: (m) => parseInt(m[1], 10),
    title: (_m, raw) => raw.trim().slice(0, 60),
  },
  {
    name: '符号分隔',
    re: /^[\s\u3000]*([☆★※◆◇○●◎][\s\u3000]*[、.．]?[\s\u3000]*(.{0,50}))$/,
    num: () => null,
    title: (m) => m[1].trim().slice(0, 60),
  },
];

function splitParagraphs(lines: string[]): string[] {
  const out: string[] = [];
  let buf = '';
  for (const raw of lines) {
    const line = raw.replace(/[\s\u3000]+$/, '');
    if (line.trim() === '') {
      if (buf.trim()) {
        out.push(buf.trim());
        buf = '';
      }
      continue;
    }
    // 上一行很短且不以句末标点结尾，视为硬换行，接上
    if (buf && buf.length < 18 && !/[。！？…”』」）)]$/.test(buf)) {
      buf += line.trim();
    } else {
      if (buf) out.push(buf.trim());
      buf = line.trim();
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function countChars(s: string): number {
  return s.replace(/[\s\u3000]/g, '').length;
}

function detectPattern(lines: string[]): { pattern: Pattern; hits: number[] } | null {
  let best: { pattern: Pattern; hits: number[] } | null = null;
  for (const pattern of PATTERNS) {
    const hits: number[] = [];
    lines.forEach((line, i) => {
      if (line.length > 80) return;
      if (pattern.re.test(line)) hits.push(i);
    });
    if (!best || hits.length > best.hits.length) {
      best = { pattern, hits };
    }
    if (hits.length >= 3) return { pattern, hits };
  }
  return best && best.hits.length >= 2 ? best : null;
}

export function parseDraft(text: string, fileName: string): ParseResult {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const totalChars = countChars(normalized);

  const detected = detectPattern(lines);
  if (!detected || detected.hits.length < 2) {
    const paragraphs = splitParagraphs(lines);
    return {
      chapters: [{ index: 1, title: fileName.replace(/\.(txt|md|markdown)$/i, ''), paragraphs, chars: totalChars }],
      mode: '整篇',
      warning: '未识别到章节标记，已按整篇处理。章号将统一显示为第 1 章。',
    };
  }

  const { pattern, hits } = detected;
  const chapters: Chapter[] = [];
  const firstHit = hits[0];

  // 第一个章节标记之前的内容
  const preface = lines.slice(0, firstHit);
  const prefaceParas = splitParagraphs(preface);

  hits.forEach((lineIdx, k) => {
    const start = lineIdx;
    const end = k + 1 < hits.length ? hits[k + 1] : lines.length;
    const rawTitle = lines[start];
    const m = rawTitle.match(pattern.re);
    const num = m ? pattern.num(m) : null;
    const title = m ? pattern.title(m, rawTitle) : rawTitle.trim();
    const bodyLines = lines.slice(start + 1, end);
    const paragraphs = splitParagraphs(bodyLines);
    if (k === 0 && prefaceParas.length > 0) {
      // 序章内容并入第 1 章之前，作为独立章节
      chapters.push({
        index: 0,
        title: '开篇',
        paragraphs: prefaceParas,
        chars: prefaceParas.join('').length,
      });
    }
    chapters.push({
      index: num ?? k + 1,
      title: title || `第 ${k + 1} 章`,
      paragraphs,
      chars: countChars(bodyLines.join('')),
    });
  });

  // 章号重复或缺失时，回退为顺序号，避免检查逻辑错乱
  const numbers = chapters.map((c) => c.index);
  const unique = new Set(numbers);
  if (unique.size !== numbers.length) {
    chapters.forEach((c, i) => {
      c.index = i + 1;
    });
  }

  return { chapters, mode: pattern.name };
}

// 一个文件即一章时使用，标题取文件名
export function parseAsSingleChapter(text: string, title: string, index: number): Chapter {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const paragraphs = splitParagraphs(normalized.split('\n'));
  return {
    index,
    title: title.replace(/\.(txt|md|markdown|text)$/i, '').slice(0, 60) || `第 ${index} 章`,
    paragraphs,
    chars: countChars(normalized),
  };
}
