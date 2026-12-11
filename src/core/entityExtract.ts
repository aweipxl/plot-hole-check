import type { Chapter } from './types';

// 常见单姓（含网文高频姓）。不追求完整，追求把误报压下去。
const SINGLE =
  '赵钱孙李周吴郑王冯陈卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜谢邹苏潘葛范彭鲁韦马苗方俞任袁柳鲍史唐费廉薛雷贺倪汤罗毕郝邬安常乐于傅齐康伍余元顾孟平黄和穆萧尹姚邵汪祁毛狄米贝明戴谈宋庞熊纪舒屈项祝董梁杜阮蓝季贾路江童颜郭梅盛林钟徐邱骆高夏蔡田樊胡凌霍虞万卢莫房解应宗丁宣邓郁单杭洪包诸左石崔吉龚程邢裴陆荣翁荀羊惠甄曲封储段富乌焦巴牧山谷车侯全班秋仲伊宫宁仇甘厉祖武符刘景詹龙叶幸司黎薄印宿白怀蒲邰从索咸赖卓蔺屠蒙池乔翟谭劳姬申冉雍桑桂牛通边燕浦尚温庄晏柴瞿阎慕连茹艾容向古易慎戈廖庾终衡步都耿满弘匡国文寇广东欧沃利蔚越隆师巩聂晁融冷辛简饶曾沙鞠丰巢关查荆红游权盖桓楚洛';

const DOUBLE = [
  '欧阳', '太史', '端木', '上官', '司马', '东方', '独孤', '南宫', '万俟', '闻人',
  '夏侯', '诸葛', '尉迟', '公羊', '赫连', '澹台', '皇甫', '宗政', '濮阳', '公冶',
  '太叔', '申屠', '公孙', '慕容', '仲孙', '钟离', '长孙', '宇文', '司徒', '鲜于',
  '司空', '闾丘', '子车', '亓官', '司寇', '巫马', '公西', '颛孙', '壤驷', '公良',
  '漆雕', '乐正', '宰父', '谷梁', '拓跋', '夹谷', '轩辕', '令狐', '段干', '百里',
  '呼延', '东郭', '南门', '羊舌', '微生', '公户', '公玉', '公仪', '梁丘', '公仲',
  '西门', '第五', '公乘', '东里', '东宫', '仲长', '子书', '子桑', '即墨', '达奚',
];

// 名字后 6 字内出现这些词，基本可以确定是人名在做动作或说话。
const SPEECH_RE =
  /(道|说|问|答|笑|怒|喝|叹|哼|点头|摇头|皱眉|冷笑|沉声|开口|看了|看向|望|转头|起身|伸手|抬手|嘴角|神色|脸色|眼神|眉头|目光|心中|心里|暗道|暗想|想道|淡淡道|低声|上前|后退|站起|坐下|接过|握住|拔出)/;

// 称呼词。名字后紧跟这些，是强信号。
const TITLE_RE = /^(大人|前辈|长老|公子|姑娘|师兄|师姐|师弟|师妹|师父|师尊|阁下|道友|先生|小姐|少爷|夫人|城主|宗主|掌门|家主)/;

// 高置信度非人名。
const STOP = new Set(
  `自己 他们 我们 你们 她们 咱们 什么 这个 那个 这些 那些 这里 那里 这时 那时 此时 此刻 现在 已经 曾经 刚刚 突然 忽然 立刻 马上 顿时 随即 然后 接着 于是 但是 可是 不过 然而 而且 并且 因为 所以 如果 虽然 只是 还是 就是 不是 没有 不能 不会 不要 不用 可以 可能 应该 必须 需要 知道 觉得 认为 以为 发现 看到 看见 听到 听见 想到 感觉 明白 清楚 一个 两个 三个 几个 一些 一样 一起 一直 一定 一切 一边 一眼 一声 一下 一次 一点 一天 一年 别人 对方 众人 有人 没人 其他 其余 所有 任何 每个 各种 这种 那种 有些 很多 不少 时间 时候 地方 东西 事情 问题 办法 方法 结果 原因 情况 样子 声音 味道 气息 力量 速度 心里 心中 心头 眼前 面前 身上 脸上 手上 脚下 身后 身边 周围 四周 天空 地上 天下 世界 人间 江湖 天地 山脉 森林 河流 城市 村庄 房间 门口 窗外 远处 前方 后面 旁边 中间 上面 下面 里面 外面 修炼 修为 境界 实力 灵力 真气 元气 元力 灵气 神识 精神力 肉身 血脉 功法 武技 招式 剑法 刀法 拳法 丹药 药材 法宝 灵器 神器 秘境 遗迹 宗门 门派 家族 势力 长老 弟子 师父 师尊 师兄 师姐 师弟 师妹 掌门 宗主 家主 城主 皇帝 陛下 殿下 大人 前辈 晚辈 公子 姑娘 小姐 少爷 夫人 老爷 老者 少年 青年 男子 女子 孩子 孩童 少女 中年 老人 大汉 那人 这人 此人 二人 三人 四人 几人 一人 众人 之后 之前 同时 当时 过后 从此 最后 终于 果然 竟然 居然 难道 是否 如何 为何 怎么 怎样 何处 何时 多少 第一 第二 第三 两次 三次 山门 后山 前山 门外 门内 房内 屋内 门外 山上 山下 楼上 楼下`
    .split(/\s+/)
    .filter(Boolean),
);

// 以这些字结尾的候选，多半是方位词、虚词或动词，直接丢。
const BAD_TAIL =
  '门前上下了着过是在和与就都也还又很更最不没有这那你我他她它们个些样么呢吗吧啊呀哦处时之的地得中里外边间后' +
  '把被让给用将向对朝由使太便才只却倒已刚会能要想敢肯说道问答看望见听走来去出进回起坐站抬伸转低举握拿按推拉放收开关打杀笑哭喊叫喝叹哼觉知从一二三两几名某该此声';

// 三字名的第 2 字撞上这些，基本可以确定是「虚词 + 词」，不是名字。
// 「无」「知」「一」这类常见名字用字一律不放进来，宁可漏杀不可错杀。
// 「一」也放进来：「看了他一眼」会抽出「白一眼」这种，比「李一」这种真名常见得多。
const MID_HARD = '的了着是在很太更最都也还又就才只却倒便已把被让给于与及或而且但一年天日时候';

function hasBadMid(cand: string): boolean {
  if (cand.length < 3) return false;
  return MID_HARD.includes(cand[1]);
}

export interface EntityCandidate {
  name: string;
  count: number;
  firstChapter: number;
  score: number;
  reason: string;
}

function isCjk(s: string): boolean {
  return /^[\u4e00-\u9fa5]+$/.test(s);
}

export function extractCandidates(chapters: Chapter[], limit = 60): EntityCandidate[] {
  const stats = new Map<string, { count: number; firstChapter: number; speech: number }>();

  const bump = (name: string, chapter: number, speech: boolean) => {
    const cur = stats.get(name);
    if (cur) {
      cur.count += 1;
      if (speech) cur.speech += 1;
    } else {
      stats.set(name, { count: 1, firstChapter: chapter, speech: speech ? 1 : 0 });
    }
  };

  for (const ch of chapters) {
    for (const p of ch.paragraphs) {
      for (let i = 0; i < p.length; i += 1) {
        const ch0 = p[i];
        if (!/[\u4e00-\u9fa5]/.test(ch0)) continue;

        const dbl = DOUBLE.find((d) => p.startsWith(d, i));
        if (dbl) {
          for (const len of [3, 4]) {
            const cand = p.slice(i, i + len);
            if (cand.length !== len || !isCjk(cand)) continue;
            if (STOP.has(cand)) continue;
            if (BAD_TAIL.includes(cand[cand.length - 1])) continue;
            if (hasBadMid(cand)) continue;
            const after = p.slice(i + len, i + len + 6);
            bump(cand, ch.index, SPEECH_RE.test(after) || TITLE_RE.test(after));
          }
          continue;
        }

        if (!SINGLE.includes(ch0)) continue;
        for (const len of [2, 3]) {
          const cand = p.slice(i, i + len);
          if (cand.length !== len || !isCjk(cand)) continue;
          if (STOP.has(cand)) continue;
          if (BAD_TAIL.includes(cand[cand.length - 1])) continue;
          if (hasBadMid(cand)) continue;
          if (cand.includes('的')) continue;
          const after = p.slice(i + len, i + len + 6);
          bump(cand, ch.index, SPEECH_RE.test(after) || TITLE_RE.test(after));
        }
      }
    }
  }

  // 归并一：长名是「短名 + 动词」的误拼。短名频次明显更高时，删长名。
  const byShort = Array.from(stats.keys()).sort((a, b) => a.length - b.length);
  for (const long of byShort) {
    if (!stats.has(long)) continue;
    const l = stats.get(long)!;
    for (let cut = 2; cut < long.length; cut += 1) {
      const s = stats.get(long.slice(0, cut));
      if (s && s.count > l.count * 1.5) {
        stats.delete(long);
        break;
      }
    }
  }

  // 归并二：短名是长名的截断。两字名几乎每次出现都来自三字名时，删短名。
  // 反向也要查，否则「顾长风」和「顾长」会一起进列表，作者得手动挑对的。
  const byLong = Array.from(stats.keys()).sort((a, b) => b.length - a.length);
  for (const long of byLong) {
    if (!stats.has(long)) continue;
    const l = stats.get(long)!;
    for (let cut = 2; cut < long.length; cut += 1) {
      const short = long.slice(0, cut);
      const s = stats.get(short);
      if (s && s.count <= l.count * 1.2) {
        stats.delete(short);
        break;
      }
    }
  }

  const out: EntityCandidate[] = [];
  for (const [name, s] of stats) {
    if (s.count < 3) continue;
    if (STOP.has(name)) continue;
    // 两字名撞车率太高：「山风」「从檐」「步很」都是这个形状，没有动作信号一律不认。
    // 三字名几乎不可能是普通词（山风从、白把剑这种已被 BAD_TAIL / MID_HARD 拦掉），
    // 放宽到频次判断，避免把「陆知远」「秦无咎」这类真角色挡在外面。
    if (name.length === 2 && s.speech === 0) continue;
    if (s.speech === 0 && s.count < (name.length >= 3 ? 4 : 8)) continue;

    const hasDouble = DOUBLE.some((d) => name.startsWith(d));
    let score = s.count + s.speech * 12;
    const reasons: string[] = [];
    if (s.speech > 0) reasons.push('后接动作或称呼');
    if (hasDouble) {
      score += 10;
      reasons.push('复姓');
    } else if (SINGLE.includes(name[0])) {
      score += 6;
      reasons.push('常见姓');
    }
    if (name.length === 2 || name.length === 3) score += 4;

    out.push({
      name,
      count: s.count,
      firstChapter: s.firstChapter,
      score,
      reason: reasons.join(' · ') || '高频出现',
    });
  }

  out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'zh-CN'));
  return out.slice(0, limit);
}
