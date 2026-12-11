// 轻量 YAML 子集解析器。只支持卡片需要的语法，不引第三方依赖。
// 支持：标量、null、布尔、整数、浮点、inline 数组、block 数组、block 数组套对象。

interface Line {
  indent: number;
  text: string;
}

function splitInline(inner: string): string[] {
  const out: string[] = [];
  let buf = '';
  let quote: string | null = null;
  for (const ch of inner) {
    if (quote) {
      if (ch === quote) quote = null;
      buf += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
    } else if (ch === ',') {
      out.push(buf);
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) out.push(buf);
  return out.map((s) => s.trim()).filter((s) => s !== '');
}

function parseScalar(raw: string): unknown {
  const s = raw.trim();
  if (s === '') return '';
  if (s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (/^-?\d+\.\d+$/.test(s)) return parseFloat(s);
  if (s.startsWith('[') && s.endsWith(']')) {
    return splitInline(s.slice(1, -1)).map(parseScalar);
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function toLines(raw: string): Line[] {
  return raw
    .split(/\r?\n/)
    .map((l) => {
      const noTab = l.replace(/\t/g, '  ');
      const m = noTab.match(/^(\s*)(.*)$/);
      return { indent: (m?.[1] ?? '').length, text: (m?.[2] ?? '').trimEnd() };
    })
    .filter((l) => l.text !== '' && !l.text.startsWith('#'));
}

function parseBlock(lines: Line[], start: number, indent: number): [unknown, number] {
  if (start >= lines.length) return [{}, start];

  if (lines[start].text.startsWith('-')) {
    const arr: unknown[] = [];
    let i = start;
    while (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith('-')) {
      const rest = lines[i].text.slice(1).trim();
      i += 1;
      if (rest === '') {
        const childIndent = i < lines.length ? lines[i].indent : indent + 2;
        const [val, next] = parseBlock(lines, i, childIndent);
        arr.push(val);
        i = next;
      } else if (/^[^\s:]+:/.test(rest)) {
        const obj: Record<string, unknown> = {};
        const ci = rest.indexOf(':');
        obj[rest.slice(0, ci).trim()] = parseScalar(rest.slice(ci + 1));
        const childIndent = i < lines.length ? lines[i].indent : indent + 2;
        while (
          i < lines.length &&
          lines[i].indent === childIndent &&
          !lines[i].text.startsWith('-')
        ) {
          const t = lines[i].text;
          const idx = t.indexOf(':');
          if (idx === -1) break;
          obj[t.slice(0, idx).trim()] = parseScalar(t.slice(idx + 1));
          i += 1;
        }
        arr.push(obj);
      } else {
        arr.push(parseScalar(rest));
      }
    }
    return [arr, i];
  }

  const obj: Record<string, unknown> = {};
  let i = start;
  while (i < lines.length && lines[i].indent === indent && !lines[i].text.startsWith('-')) {
    const t = lines[i].text;
    const idx = t.indexOf(':');
    if (idx === -1) {
      i += 1;
      continue;
    }
    const key = t.slice(0, idx).trim();
    const valRaw = t.slice(idx + 1).trim();
    i += 1;
    if (valRaw === '') {
      if (i < lines.length && lines[i].indent > indent) {
        const [val, next] = parseBlock(lines, i, lines[i].indent);
        obj[key] = val;
        i = next;
      } else if (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith('-')) {
        const [val, next] = parseBlock(lines, i, indent);
        obj[key] = val;
        i = next;
      } else {
        obj[key] = null;
      }
    } else {
      obj[key] = parseScalar(valRaw);
    }
  }
  return [obj, i];
}

export interface FrontmatterDoc {
  data: Record<string, unknown>;
  body: string;
  ok: boolean;
}

export function parseFrontmatter(text: string): FrontmatterDoc {
  const normalized = text.replace(/^\uFEFF/, '');
  const m = normalized.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/);
  if (!m) {
    return { data: {}, body: normalized.trim(), ok: false };
  }
  const lines = toLines(m[1]);
  const [data] = parseBlock(lines, 0, lines.length ? lines[0].indent : 0);
  return {
    data: (data as Record<string, unknown>) ?? {},
    body: (m[2] ?? '').trim(),
    ok: true,
  };
}

function quoteIfNeeded(v: string): string {
  if (v === '') return '""';
  if (/^[\s]|[\s]$/.test(v)) return `"${v}"`;
  if (/[:#\[\]{}",]/.test(v)) return `"${v.replace(/"/g, '\\"')}"`;
  return v;
}

export function buildCardMarkdown(data: Record<string, unknown>, body: string): string {
  const lines: string[] = ['---'];
  for (const [key, val] of Object.entries(data)) {
    if (val === null || val === undefined) {
      lines.push(`${key}: null`);
    } else if (Array.isArray(val)) {
      const allScalar = val.every((x) => typeof x !== 'object');
      if (allScalar) {
        lines.push(`${key}: [${val.map((x) => quoteIfNeeded(String(x))).join(', ')}]`);
      } else {
        lines.push(`${key}:`);
        for (const item of val as Record<string, unknown>[]) {
          const entries = Object.entries(item);
          entries.forEach(([k, v], i) => {
            const prefix = i === 0 ? '  - ' : '    ';
            lines.push(`${prefix}${k}: ${v === null ? 'null' : quoteIfNeeded(String(v))}`);
          });
        }
      }
    } else {
      lines.push(`${key}: ${quoteIfNeeded(String(val))}`);
    }
  }
  lines.push('---');
  if (body.trim()) {
    lines.push('');
    lines.push(body.trim());
  }
  return lines.join('\n');
}
