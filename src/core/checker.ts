import type { Card, Chapter, CharacterCard, ForeshadowCard, Issue, TimelineCard } from './types';
import { cnToNumber } from './chapterSplit';

// 段落里出现这些词，视为「提及死者」而非「死者出场」，整段跳过。
// 取舍：宁可漏报，也不要让作者在误报里挑。漏报作者自己能发现，误报会让工具被卸载。
const RECALL = /(想起|记得|回忆|当年|当初|曾经|梦到|梦见|生前|遗言|临终|死前|尸体|尸骨|骨灰|遗物|墓|坟|灵堂|牌位|忌日|祭拜|亡魂|在天之灵|若是|倘若|如果.{0,4}还在)/;

// 名字后面紧跟这些词，说明是在「提及」他，不是「他出场」。
// 以「的」开头一律跳过：中文里「沈砚的剑」「沈砚留下的东西」都是指物。
// 取舍是宁漏勿错：漏掉一次出场，作者自己会发现；多报十次误报，工具会被卸载。
const DEATH_CONTEXT =
  /^(的|之死|已死|尸体|尸骨|墓|坟|灵位|牌位|遗物|遗言|死讯|亡故|去世|遇难|留下|生前|名字|事迹|故事)/;

// 名字出现在引号内，多为转述
function insideQuote(text: string, idx: number): boolean {
  const before = text.slice(0, idx);
  const opens = (before.match(/[「『"]/g) || []).length;
  const closes = (before.match(/[」』"]/g) || []).length;
  return opens > closes;
}

export function excerptOf(text: string, idx: number, len: number): string {
  const start = Math.max(0, idx - 34);
  const end = Math.min(text.length, idx + len + 34);
  const head = start > 0 ? '…' : '';
  const tail = end < text.length ? '…' : '';
  return head + text.slice(start, end).trim() + tail;
}

export function whitelistKey(rule: string, cardId: string, chapter: number, match: string): string {
  return `${rule}|${cardId}|${chapter}|${match}`;
}

function checkDeadReappear(chapters: Chapter[], card: CharacterCard, whitelist: Set<string>): Issue[] {
  const out: Issue[] = [];
  if (card.status !== 'dead' || card.death_chapter == null) return out;
  const names = [card.name, ...card.aliases].filter(Boolean);
  if (names.length === 0) return out;

  for (const ch of chapters) {
    if (ch.index <= card.death_chapter) continue;
    ch.paragraphs.forEach((p, pi) => {
      if (RECALL.test(p)) return;
      for (const name of names) {
        let from = 0;
        let idx = p.indexOf(name, from);
        while (idx !== -1) {
          const key = whitelistKey('dead-reappear', card.id, ch.index, name);
          const after = p.slice(idx + name.length, idx + name.length + 8);
          const bad =
            whitelist.has(key) ||
            insideQuote(p, idx) ||
            DEATH_CONTEXT.test(after) ||
            RECALL.test(p.slice(Math.max(0, idx - 20), idx));
          if (!bad) {
            out.push({
              id: `${card.id}-${ch.index}-${pi}-${idx}`,
              rule: 'dead-reappear',
              severity: 'hard',
              chapter: ch.index,
              paragraph: pi,
              excerpt: excerptOf(p, idx, name.length),
              match: name,
              evidence: `卡片「${card.name}」标注为已死，死于第 ${card.death_chapter} 章；此处出现在第 ${ch.index} 章。`,
              cardId: card.id,
              cardLabel: card.name,
            });
            return; // 同一段只报一次，避免刷屏
          }
          from = idx + name.length;
          idx = p.indexOf(name, from);
        }
      }
    });
  }
  return out;
}

// 旧名残留：卡片声明了改名前用过的名字，正文里还留着这个写法。
// 与「已死人物再出场」不同，这里命中就是事实，不存在解析误差；但「该不该出现」由作者判断
// （「她原名苏婉」是合理提及），所以定为提示级，同样支持标误报。
function checkStaleName(chapters: Chapter[], card: CharacterCard, whitelist: Set<string>): Issue[] {
  const out: Issue[] = [];
  // 旧名与新名互为子串时判不准（「苏」是「苏晚」的一部分），直接不查。
  const olds = card.former_names
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !card.name.includes(s) && !s.includes(card.name));
  if (olds.length === 0) return out;

  for (const ch of chapters) {
    ch.paragraphs.forEach((p, pi) => {
      for (const old of olds) {
        const idx = p.indexOf(old);
        if (idx === -1) continue;
        if (whitelist.has(whitelistKey('stale-name', card.id, ch.index, old))) continue;
        if (insideQuote(p, idx)) continue; // 对话里提到旧名，多为刻意交代
        out.push({
          id: `${card.id}-stale-${ch.index}-${pi}`,
          rule: 'stale-name',
          severity: 'soft',
          chapter: ch.index,
          paragraph: pi,
          excerpt: excerptOf(p, idx, old.length),
          match: old,
          evidence: `「${old}」是卡片「${card.name}」的旧名。确认是漏改，还是刻意交代。`,
          cardId: card.id,
          cardLabel: card.name,
        });
        return; // 同一段只报一次
      }
    });
  }
  return out;
}

function checkForeshadow(chapters: Chapter[], card: ForeshadowCard, threshold: number): Issue[] {
  if (card.payoff_chapter != null) return [];
  const maxChapter = chapters.reduce((m, c) => Math.max(m, c.index), 0);
  if (maxChapter - card.planted_chapter <= threshold) return [];
  const ch = chapters.find((c) => c.index === card.planted_chapter);
  const para = ch?.paragraphs[0] ?? '';
  return [
    {
      id: `${card.id}-open`,
      rule: 'foreshadow-open',
      severity: 'soft',
      chapter: card.planted_chapter,
      paragraph: 0,
      excerpt: para.slice(0, 80) || card.body.slice(0, 80) || '（卡片无正文）',
      match: card.title,
      evidence: `伏笔埋在第 ${card.planted_chapter} 章，未填回收章。当前最大章号为第 ${maxChapter} 章，已过 ${maxChapter - card.planted_chapter} 章（阈值 ${threshold}）。`,
      cardId: card.id,
      cardLabel: card.title,
    },
  ];
}

export function parseStoryDate(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  const asDate = Date.parse(s);
  if (!Number.isNaN(asDate)) return asDate;

  const num = `[零〇一二两三四五六七八九十百千\\d]+`;
  const yearM = s.match(new RegExp(`(${num})\\s*年`));
  if (!yearM) return null;
  const year = cnToNumber(yearM[1]);

  const MONTH_ALIAS: Record<string, number> = { 正: 1, 元: 1, 冬: 11, 腊: 12 };
  let month = 1;
  const monthM = s.match(new RegExp(`(${num})\\s*月`));
  if (monthM) {
    month = cnToNumber(monthM[1]);
  } else {
    for (const [k, v] of Object.entries(MONTH_ALIAS)) {
      if (s.includes(`${k}月`)) {
        month = v;
        break;
      }
    }
  }

  const dayM = s.match(new RegExp(`(${num})\\s*[日号]`));
  const chuM = s.match(/初([一二三四五六七八九十])/);
  const day = dayM ? cnToNumber(dayM[1]) : chuM ? cnToNumber(chuM[1]) : 1;
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return year * 10000 + month * 100 + day;
}

function checkTimeline(card: TimelineCard): Issue[] {
  const events = [...card.events]
    .filter((e) => e && Number.isFinite(Number(e.chapter)) && e.story_date)
    .sort((a, b) => Number(a.chapter) - Number(b.chapter));
  const out: Issue[] = [];
  for (let i = 1; i < events.length; i += 1) {
    const prev = events[i - 1];
    const cur = events[i];
    const a = parseStoryDate(prev.story_date);
    const b = parseStoryDate(cur.story_date);
    if (a == null || b == null) continue; // 解析不出来就不报，宁漏勿错
    if (b < a) {
      out.push({
        id: `${card.id}-order-${i}`,
        rule: 'timeline-order',
        severity: 'hard',
        chapter: Number(cur.chapter),
        paragraph: 0,
        excerpt: `第 ${prev.chapter} 章「${prev.event}」（${prev.story_date}） → 第 ${cur.chapter} 章「${cur.event}」（${cur.story_date}）`,
        match: cur.story_date,
        evidence: `同一条时间线上，第 ${cur.chapter} 章的故事时间「${cur.story_date}」早于第 ${prev.chapter} 章的「${prev.story_date}」。`,
        cardId: card.id,
        cardLabel: card.name,
      });
    }
  }
  return out;
}

export interface CheckOptions {
  foreshadowThreshold: number;
  whitelist: string[];
}

export interface CheckResult {
  issues: Issue[];
  stats: {
    deadReappear: number;
    foreshadowOpen: number;
    timelineOrder: number;
    staleName: number;
    scannedChapters: number;
    scannedCards: number;
    skippedCards: number;
  };
}

export function checkAll(chapters: Chapter[], cards: Card[], options: CheckOptions): CheckResult {
  const wl = new Set(options.whitelist);
  const raw: Issue[] = [];
  let skipped = 0;

  for (const card of cards) {
    if (card.type === 'character') {
      const c = card as CharacterCard;
      raw.push(...checkStaleName(chapters, c, wl));
      if (c.status !== 'dead' || c.death_chapter == null) {
        skipped += 1;
        continue;
      }
      raw.push(...checkDeadReappear(chapters, c, wl));
    } else if (card.type === 'foreshadow') {
      raw.push(...checkForeshadow(chapters, card as ForeshadowCard, options.foreshadowThreshold));
    } else if (card.type === 'timeline') {
      raw.push(...checkTimeline(card as TimelineCard));
    }
  }

  // 统一按白名单过滤，三类规则共用一套键
  const issues = raw.filter(
    (i) => !wl.has(whitelistKey(i.rule, i.cardId, i.chapter, i.match)),
  );

  issues.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'hard' ? -1 : 1;
    return a.chapter - b.chapter;
  });

  return {
    issues,
    stats: {
      deadReappear: issues.filter((i) => i.rule === 'dead-reappear').length,
      foreshadowOpen: issues.filter((i) => i.rule === 'foreshadow-open').length,
      timelineOrder: issues.filter((i) => i.rule === 'timeline-order').length,
      staleName: issues.filter((i) => i.rule === 'stale-name').length,
      scannedChapters: chapters.length,
      scannedCards: cards.length,
      skippedCards: skipped,
    },
  };
}
