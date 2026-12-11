import type { Card, Chapter, ProjectData } from './types';
import { newCharacterCard, newForeshadowCard, newTimelineCard } from './project';

// 演示用短篇。36 章，故意埋了 4 处矛盾：
// 1. 沈砚第 12 章坠崖身亡，第 31 章又出场
// 2. 第 2 章埋的「避开提到他哥」到第 36 章仍未回收
// 3. 时间线第 30 章的故事日期早于第 12 章
// 4. 苏晚入阁时改过名，旧名「苏婉」在第 34 章还没改干净

const OPENING = [
  '承平三年三月初七，青锋阁收了一名外门弟子。',
  '他叫沈砚，十六岁，剑眉薄唇，站在山门前不肯跪。执事长老问了三遍来意，他只答一句：我来找我哥。',
  '长老翻了名册，阁中并无姓沈的内门弟子。沈砚没再说话，接过外门腰牌，转身进了最偏的那间柴房。',
];

const CH2 = [
  '苏晚第一次跟沈砚说话，是在后山的药圃。她问他家里还有没有别人。',
  '他顿了一下，把话咽回去，只说他哥早就不在了。',
  '那语气太轻，像怕惊动什么。苏晚没敢再问。',
];

const CH3 = [
  '外门弟子每日卯时起，先扫阶，后练剑。沈砚扫得比谁都慢，剑却练得比谁都久。',
  '教习说他腕力不够，他不辩，第二日照旧。三个月后，教习不再提腕力的事。',
];

const CH9 = [
  '秋试那日，沈砚连胜十一场，最后一场对手是内门弟子陆知远。',
  '陆知远用罡风压他，他硬受了一记，吐血，却把剑送进了对方肩头三寸。',
  '执事长老当场记名，把他提到了内门末位。',
];

const CH12 = [
  '腊月十九，断魂崖。',
  '沈砚追一个黑衣人追到崖边，对方回身一掌。他没躲，剑先到，人也跟着坠了下去。',
  '苏晚赶到时只看见崖边一截断剑，剑穗还是她缝的那根。',
  '尸首未寻见。阁中按坠崖身故录了名。',
];

const TRANSITIONS: string[][] = [
  [
    '山门的霜化了，石阶上长出薄薄一层青苔。',
    '苏晚每日仍去药圃，只是不再带两只食盒。',
  ],
  [
    '内门的课业重了。陆知远伤愈归队，练剑时不再用罡风压人。',
    '有人问他为什么，他说压不住。',
  ],
  [
    '阁中来了批新弟子，最小的十四岁，站在山门前也不肯跪。',
    '执事长老看了一眼，没说什么，把腰牌递了过去。',
  ],
  [
    '夏至那天下了整夜的雨。后山的药圃淹了一半，苏晚守到天亮。',
    '水退之后，她补种了七株白芨。',
  ],
  [
    '藏经阁三层的灯常年亮着。守阁的老者说，那是给还没回来的人留的。',
    '许鹤问了一句，那盏灯还要点多久。没人接话。',
  ],
  [
    '秋试又到了。这一年的头名是叶清，剑很快，话很少。',
    '苏晚在台下看了一会儿，转身走了。',
  ],
  [
    '腊月十九，苏晚一个人去了断魂崖。',
    '崖边的风比去年更硬。她站了半个时辰，什么也没说。',
  ],
  [
    '第二年开春，阁中重修名册。执事长老问，坠崖的那名弟子要不要除名。',
    '苏晚说，再等等。',
  ],
  [
    '山下的镇子新开了一家铁匠铺。铺主姓沈，说话带着北边的口音。',
    '苏晚去过一次，没进门。',
  ],
  [
    '陆知远升了内门执剑人。他上任第一件事，是把断魂崖那条路封了。',
    '理由是风大。',
  ],
  [
    '药圃的白芨开了。苏晚采了七株，晒干，收进那只木匣。',
    '匣子还是没打开。',
  ],
  [
    '又到秋试。这一年的榜上，头名还是叶清。',
    '有人在榜下说，青锋阁这几年，出的人才越来越少了。',
  ],
];

const CH31 = [
  '第三十一日，黑衣人的线索指向北境的雪原。',
  '苏晚带人赶到时，雪原上已经有打斗的痕迹。血迹一路向北，断在一处石缝前。',
  '石缝里走出一个人。沈砚抬手按住剑柄，众人皆惊。',
  '他比两年前瘦，左脸多了一道旧疤。他看着苏晚，只说了一句：我来晚了吗。',
];

const CH34 = [
  '阁中议论纷纷。有人说沈砚之死本是假，有人说是替身。',
  '执事长老压下所有话头，只留一句：先查黑衣人。',
  '名册重修那日，长老翻到苏晚那一页，停了停。旧册上写的是苏婉，入阁那年她自己改的。',
];

const CH36 = [
  '雪原的事还没查完，春天又到了。',
  '苏晚把那只木匣从床底拿出来，放在案上。她坐了很久，最终没有打开。',
  '窗外，青锋阁的晨钟响了第三遍。叶清在门外等她，说北边又下雪了。',
];

function chapter(index: number, title: string, paragraphs: string[]): Chapter {
  return {
    index,
    title,
    paragraphs,
    chars: paragraphs.join('').replace(/\s/g, '').length,
  };
}

export function buildSampleProject(): ProjectData {
  const chapters: Chapter[] = [];
  chapters.push(chapter(1, '第一章 山门', OPENING));
  chapters.push(chapter(2, '第二章 药圃', CH2));
  chapters.push(chapter(3, '第三章 扫阶', CH3));

  for (let i = 4; i <= 8; i += 1) {
    const t = TRANSITIONS[(i - 4) % TRANSITIONS.length];
    chapters.push(chapter(i, `第${i}章`, t));
  }
  chapters.push(chapter(9, '第九章 秋试', CH9));
  chapters.push(chapter(10, '第十章', TRANSITIONS[0]));
  chapters.push(chapter(11, '第十一章', TRANSITIONS[1]));
  chapters.push(chapter(12, '第十二章 断魂崖', CH12));

  for (let i = 13; i <= 30; i += 1) {
    const t = TRANSITIONS[(i - 13) % TRANSITIONS.length];
    chapters.push(chapter(i, `第${i}章`, t));
  }
  chapters.push(chapter(31, '第三十一章 雪原', CH31));
  chapters.push(chapter(32, '第三十二章', TRANSITIONS[2]));
  chapters.push(chapter(33, '第三十三章', TRANSITIONS[3]));
  chapters.push(chapter(34, '第三十四章 议论', CH34));
  chapters.push(chapter(35, '第三十五章', TRANSITIONS[4]));
  chapters.push(chapter(36, '第三十六章 春', CH36));

  const shen = newCharacterCard('沈砚', 1);
  shen.aliases = ['沈三', '三爷'];
  shen.status = 'dead';
  shen.death_chapter = 12;
  shen.body = '青锋阁外门弟子，后入内门末位。第 12 章断魂崖坠崖，尸首未寻见。';

  const su = newCharacterCard('苏晚', 2);
  su.former_names = ['苏婉'];
  su.status = 'alive';
  su.body = '青锋阁药圃弟子。缝过一根剑穗。';

  const lu = newCharacterCard('陆知远', 9);
  lu.status = 'alive';
  lu.body = '内门弟子，后升执剑人。';

  const fs = newForeshadowCard('主角总是避开提到他哥', 2);
  fs.related = [shen.id];
  fs.body = '第 2 章：「他顿了一下，把话咽回去，只说他哥早就不在了。」语气太轻，像怕惊动什么。';

  const tl = newTimelineCard('主线');
  tl.events = [
    { chapter: 1, story_date: '承平三年 三月初七', event: '沈砚入山门' },
    { chapter: 12, story_date: '承平三年 腊月十九', event: '沈砚坠崖' },
    { chapter: 30, story_date: '承平三年 二月初二', event: '重修名册' },
    { chapter: 31, story_date: '承平四年 冬', event: '雪原重逢' },
  ];

  const cards: Card[] = [shen, su, lu, fs, tl];

  return {
    version: 1,
    fileName: '示例 · 青锋阁（36 章）',
    chapters,
    cards,
    issues: [],
    whitelist: [],
  };
}
