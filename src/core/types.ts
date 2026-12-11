// 领域模型。所有字段名与卡片 frontmatter 保持一致，方便 JSON 往返无损。

export type CardType = 'character' | 'timeline' | 'foreshadow';
export type CharStatus = 'alive' | 'dead' | 'missing' | 'unknown';

export interface CharacterCard {
  id: string;
  type: 'character';
  name: string;
  // 同一人物的其他称呼，用于匹配正文，属「这个人」的一部分
  aliases: string[];
  // 改名前用过的名字。与 aliases 语义相反：出现在正文里说明可能漏改
  former_names: string[];
  status: CharStatus;
  death_chapter: number | null;
  first_chapter: number | null;
  body: string;
}

export interface ForeshadowCard {
  id: string;
  type: 'foreshadow';
  title: string;
  planted_chapter: number;
  payoff_chapter: number | null;
  related: string[];
  body: string;
}

export interface TimelineEvent {
  chapter: number;
  story_date: string;
  event: string;
}

export interface TimelineCard {
  id: string;
  type: 'timeline';
  name: string;
  events: TimelineEvent[];
  body: string;
}

export type Card = CharacterCard | ForeshadowCard | TimelineCard;

export interface Chapter {
  index: number; // 从 1 开始
  title: string;
  paragraphs: string[];
  chars: number;
}

export type RuleId = 'dead-reappear' | 'foreshadow-open' | 'timeline-order' | 'stale-name';

export interface Issue {
  id: string;
  rule: RuleId;
  severity: 'hard' | 'soft';
  chapter: number;
  paragraph: number;
  excerpt: string;
  match: string;
  evidence: string;
  cardId: string;
  cardLabel: string;
}

export interface ProjectData {
  version: 1;
  fileName: string;
  chapters: Chapter[];
  cards: Card[];
  issues: Issue[];
  whitelist: string[];
  exportedAt?: string;
}

export interface ParseResult {
  chapters: Chapter[];
  mode: string;
  warning?: string;
}

export const RULE_LABEL: Record<RuleId, string> = {
  'dead-reappear': '已死人物再出场',
  'foreshadow-open': '伏笔未回收',
  'timeline-order': '时间冲突',
  'stale-name': '旧名残留',
};

export const STATUS_LABEL: Record<CharStatus, string> = {
  alive: '在世',
  dead: '已死',
  missing: '下落不明',
  unknown: '未标注',
};
