import { buildCardMarkdown, parseFrontmatter } from './frontmatter';
import type {
  Card,
  CardType,
  CharacterCard,
  CharStatus,
  ForeshadowCard,
  ProjectData,
  TimelineCard,
  TimelineEvent,
} from './types';

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

export function makeId(prefix: string, seed: string): string {
  return `${prefix}-${hash(seed)}`;
}

const STORAGE_KEY = 'plot-hole-check:project:v1';

export function newCharacterCard(name: string, firstChapter: number | null): CharacterCard {
  return {
    id: makeId('ch', name),
    type: 'character',
    name,
    aliases: [],
    former_names: [],
    status: 'unknown',
    death_chapter: null,
    first_chapter: firstChapter,
    body: '',
  };
}

export function newForeshadowCard(title: string, plantedChapter: number): ForeshadowCard {
  return {
    id: makeId('fs', title + plantedChapter),
    type: 'foreshadow',
    title,
    planted_chapter: plantedChapter,
    payoff_chapter: null,
    related: [],
    body: '',
  };
}

export function newTimelineCard(name: string): TimelineCard {
  return {
    id: makeId('tl', name),
    type: 'timeline',
    name,
    events: [],
    body: '',
  };
}

export function cardToMarkdown(card: Card): string {
  if (card.type === 'character') {
    return buildCardMarkdown(
      {
        id: card.id,
        type: 'character',
        name: card.name,
        aliases: card.aliases,
        former_names: card.former_names,
        status: card.status,
        death_chapter: card.death_chapter,
        first_chapter: card.first_chapter,
      },
      card.body,
    );
  }
  if (card.type === 'foreshadow') {
    return buildCardMarkdown(
      {
        id: card.id,
        type: 'foreshadow',
        title: card.title,
        planted_chapter: card.planted_chapter,
        payoff_chapter: card.payoff_chapter,
        related: card.related,
      },
      card.body,
    );
  }
  return buildCardMarkdown(
    {
      id: card.id,
      type: 'timeline',
      name: card.name,
      events: card.events.map((e) => ({
        chapter: e.chapter,
        story_date: e.story_date,
        event: e.event,
      })),
    },
    card.body,
  );
}

function asString(v: unknown, fallback = ''): string {
  if (v == null) return fallback;
  return String(v);
}

function asNumberOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function asArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x)).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return v.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
  return [];
}

export function cardFromMarkdown(text: string): Card | null {
  const { data, body } = parseFrontmatter(text);
  let type = asString(data.type) as CardType | '';
  if (!type) {
    if (data.events) type = 'timeline';
    else if (data.planted_chapter != null) type = 'foreshadow';
    else if (data.status != null || data.death_chapter != null) type = 'character';
  }

  if (type === 'character') {
    const name = asString(data.name);
    if (!name) return null;
    const statusRaw = asString(data.status, 'unknown') as CharStatus;
    const status: CharStatus = ['alive', 'dead', 'missing', 'unknown'].includes(statusRaw)
      ? statusRaw
      : 'unknown';
    return {
      id: asString(data.id) || makeId('ch', name),
      type: 'character',
      name,
      aliases: asArray(data.aliases),
      former_names: asArray(data.former_names),
      status,
      death_chapter: asNumberOrNull(data.death_chapter),
      first_chapter: asNumberOrNull(data.first_chapter),
      body,
    };
  }

  if (type === 'foreshadow') {
    const title = asString(data.title) || asString(data.name);
    if (!title) return null;
    return {
      id: asString(data.id) || makeId('fs', title),
      type: 'foreshadow',
      title,
      planted_chapter: asNumberOrNull(data.planted_chapter) ?? 1,
      payoff_chapter: asNumberOrNull(data.payoff_chapter),
      related: asArray(data.related),
      body,
    };
  }

  if (type === 'timeline') {
    const name = asString(data.name) || asString(data.title);
    if (!name) return null;
    const rawEvents = Array.isArray(data.events) ? data.events : [];
    const events: TimelineEvent[] = rawEvents
      .map((e) => {
        const o = (e ?? {}) as Record<string, unknown>;
        return {
          chapter: asNumberOrNull(o.chapter) ?? 0,
          story_date: asString(o.story_date),
          event: asString(o.event),
        };
      })
      .filter((e) => e.chapter > 0 && e.story_date);
    return {
      id: asString(data.id) || makeId('tl', name),
      type: 'timeline',
      name,
      events,
      body,
    };
  }

  return null;
}

export function serializeProject(p: ProjectData): string {
  return JSON.stringify({ ...p, version: 1, exportedAt: new Date().toISOString() }, null, 2);
}

export function deserializeProject(raw: string): ProjectData {
  const data = JSON.parse(raw) as Partial<ProjectData>;
  if (!data || typeof data !== 'object') throw new Error('文件格式无法识别');
  if (!Array.isArray(data.chapters)) throw new Error('缺少章节数据，可能不是本工具导出的文件');
  if (!Array.isArray(data.cards)) throw new Error('缺少卡片数据');
  return {
    version: 1,
    fileName: data.fileName ?? '未命名',
    chapters: data.chapters,
    cards: data.cards,
    issues: Array.isArray(data.issues) ? data.issues : [],
    whitelist: Array.isArray(data.whitelist) ? data.whitelist : [],
  };
}

export function saveLocal(p: ProjectData): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeProject(p));
  } catch {
    // 配额超限时静默失败，不打断用户
  }
}

export function loadLocal(): ProjectData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return deserializeProject(raw);
  } catch {
    return null;
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}

/* ---- 会话级持久化：只存卡片与白名单，不存正文 ---- */
// 正文体积大，容易撑爆 localStorage 配额；卡片是作者的长期资产，值得留。
// 刷新后卡片还在，正文需要重新导入，这个心智模型更接近「设定库 + 稿件分离」。

const SESSION_KEY = 'plot-hole-check:session:v1';

export interface SessionData {
  cards: Card[];
  whitelist: string[];
  threshold: number;
}

export function saveSession(data: SessionData): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch {
    // 忽略
  }
}

export function loadSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<SessionData>;
    if (!Array.isArray(d.cards)) return null;
    return {
      cards: d.cards,
      whitelist: Array.isArray(d.whitelist) ? d.whitelist : [],
      threshold: typeof d.threshold === 'number' ? d.threshold : 30,
    };
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // 忽略
  }
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
