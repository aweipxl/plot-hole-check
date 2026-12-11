import { describe, expect, it } from 'vitest';
import { buildSampleProject } from '../src/core/sample';
import { checkAll, parseStoryDate } from '../src/core/checker';
import { parseDraft, cnToNumber } from '../src/core/chapterSplit';
import { buildCardMarkdown, parseFrontmatter } from '../src/core/frontmatter';
import { cardFromMarkdown, cardToMarkdown } from '../src/core/project';
import { extractCandidates } from '../src/core/entityExtract';

describe('示例项目', () => {
  const p = buildSampleProject();

  it('36 章', () => {
    expect(p.chapters.length).toBe(36);
  });

  it('查出四类问题各一条', () => {
    const r = checkAll(p.chapters, p.cards, { foreshadowThreshold: 30, whitelist: [] });
    expect(r.stats.deadReappear).toBe(1);
    expect(r.stats.foreshadowOpen).toBe(1);
    expect(r.stats.timelineOrder).toBe(1);
    expect(r.stats.staleName).toBe(1);
    expect(r.issues.length).toBe(4);
  });

  it('已死人物那条指向第 31 章', () => {
    const r = checkAll(p.chapters, p.cards, { foreshadowThreshold: 30, whitelist: [] });
    const dead = r.issues.find((i) => i.rule === 'dead-reappear');
    expect(dead?.chapter).toBe(31);
    expect(dead?.match).toBe('沈砚');
  });

  it('第 34 章的「沈砚之死」不误报', () => {
    const r = checkAll(p.chapters, p.cards, { foreshadowThreshold: 30, whitelist: [] });
    const at34 = r.issues.filter((i) => i.chapter === 34 && i.rule === 'dead-reappear');
    expect(at34.length).toBe(0);
  });
});

describe('旧名残留', () => {
  const p = buildSampleProject();
  const run = (cards = p.cards, whitelist: string[] = []) =>
    checkAll(p.chapters, cards, { foreshadowThreshold: 30, whitelist });

  it('示例里旧名「苏婉」指向第 34 章', () => {
    const r = run();
    const stale = r.issues.find((i) => i.rule === 'stale-name');
    expect(stale?.chapter).toBe(34);
    expect(stale?.match).toBe('苏婉');
    expect(stale?.severity).toBe('soft');
  });

  it('新旧名互为子串时整条规则跳过', () => {
    const cards = p.cards.map((c) =>
      c.type === 'character' && c.name === '苏晚' ? { ...c, former_names: ['苏'] } : c,
    );
    expect(run(cards).stats.staleName).toBe(0);
  });

  it('旧名出现在引号内不报', () => {
    const chapters = p.chapters.map((c) =>
      c.index === 35
        ? {
            ...c,
            paragraphs: ['长老说：「旧册上写的是苏婉。」'],
            chars: 12,
          }
        : c,
    );
    const r = checkAll(chapters, p.cards, { foreshadowThreshold: 30, whitelist: [] });
    expect(r.stats.staleName).toBe(1);
  });

  it('标为误报后不再出现', () => {
    const r = run();
    const stale = r.issues.find((i) => i.rule === 'stale-name')!;
    const wl = [`stale-name|${stale.cardId}|${stale.chapter}|${stale.match}`];
    expect(run(p.cards, wl).stats.staleName).toBe(0);
  });
});

describe('章节切分', () => {
  it('中文数字转阿拉伯', () => {
    expect(cnToNumber('十二')).toBe(12);
    expect(cnToNumber('二十一')).toBe(21);
    expect(cnToNumber('一百二十三')).toBe(123);
    expect(cnToNumber('1001')).toBe(1001);
  });

  it('识别「第N章」', () => {
    const text = ['第一章 山门', '正文一。', '第二章 药圃', '正文二。', '第三章 扫阶', '正文三。'].join('\n\n');
    const r = parseDraft(text, 'a.txt');
    expect(r.chapters.length).toBe(3);
    expect(r.chapters[1].index).toBe(2);
  });

  it('识别 Markdown 标题', () => {
    const text = ['# 一', '内容甲', '# 二', '内容乙', '# 三', '内容丙'].join('\n\n');
    const r = parseDraft(text, 'b.md');
    expect(r.chapters.length).toBe(3);
  });

  it('无标记时整篇处理并给出警告', () => {
    const r = parseDraft('一段没有任何章节标记的正文。', 'c.txt');
    expect(r.chapters.length).toBe(1);
    expect(r.warning).toBeTruthy();
  });
});

describe('frontmatter 往返', () => {
  it('人物卡导出再解析一致', () => {
    const p = buildSampleProject();
    const card = p.cards[0];
    const md = cardToMarkdown(card);
    const back = cardFromMarkdown(md);
    expect(back).not.toBeNull();
    expect(back?.type).toBe('character');
    expect((back as typeof card).name).toBe((card as typeof card).name);
  });

  it('时间线卡事件数组往返', () => {
    const p = buildSampleProject();
    const tl = p.cards.find((c) => c.type === 'timeline');
    expect(tl).toBeTruthy();
    const back = cardFromMarkdown(cardToMarkdown(tl!));
    expect(back?.type).toBe('timeline');
    expect((back as { events: unknown[] }).events.length).toBe(4);
  });

  it('inline 数组解析', () => {
    const md = buildCardMarkdown({ id: 'x', type: 'character', name: '沈砚', aliases: ['沈三', '三爷'] }, '');
    const { data } = parseFrontmatter(md);
    expect(data.aliases).toEqual(['沈三', '三爷']);
  });
});

describe('故事日期', () => {
  it('解析中文年月日', () => {
    const a = parseStoryDate('承平三年 三月初七');
    const b = parseStoryDate('承平三年 腊月十九');
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b! > a!).toBe(true);
  });

  it('解析不出来时返回 null，不误报', () => {
    expect(parseStoryDate('很久以后')).toBeNull();
  });
});

describe('人名抽取', () => {
  it('示例里能抽到三个真角色', () => {
    const p = buildSampleProject();
    const names = extractCandidates(p.chapters).map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(['沈砚', '苏晚', '陆知远']));
  });

  it('不把常见虚词当人名', () => {
    const p = buildSampleProject();
    const names = extractCandidates(p.chapters).map((c) => c.name);
    expect(names).not.toContain('自己');
    expect(names).not.toContain('什么');
  });
});

describe('人名抽取的边界', () => {
  const mk = (paras: string[]) => [{ index: 1, title: '第一章', paragraphs: paras, chars: 200 }];

  it('三字名不被截成两字', () => {
    const names = extractCandidates(
      mk([
        '陆知远把剑放下，看了苏晚一眼。',
        '陆知远道：走吧。',
        '陆知远没有说话。',
        '陆知远抬头看天。',
      ]),
    ).map((c) => c.name);
    expect(names).toContain('陆知远');
    expect(names).not.toContain('陆知');
  });

  it('景物与介词短语不进候选', () => {
    const names = extractCandidates(
      mk([
        '山风从檐下穿过，灯火晃了晃。',
        '山风从檐下穿过，灯火又晃了晃。',
        '山风从檐下穿过，屋外有人走过。',
        '山风从檐下穿过，脚步很轻。',
      ]),
    ).map((c) => c.name);
    expect(names).not.toContain('山风');
    expect(names).not.toContain('从檐');
  });
});
