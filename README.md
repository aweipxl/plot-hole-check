# 伏笔查 · plot-hole-check

**帮中文长篇小说作者查出人物、时间线与伏笔的自相矛盾。**
Find self-contradictions in character status, timeline, foreshadowing and half-finished renames across a long Chinese manuscript.

[![CI](https://github.com/aweipxl/plot-hole-check/actions/workflows/ci.yml/badge.svg)](https://github.com/aweipxl/plot-hole-check/actions)
[![Download](https://img.shields.io/badge/download-offline%20single%20file-C9A24B)](https://github.com/aweipxl/plot-hole-check/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Offline](https://img.shields.io/badge/network-zero%20requests-success)](#离线保证)

> **草稿与设定只存本机，本工具不生成正文、不替代作者判断。**
> Your draft and notes stay on your machine. This tool does not write prose and does not replace your judgment.

![欢迎页](shots/01-welcome.png)

---

## 它解决什么问题

写到 40 万字，你记不住第 12 章死掉的人在第 87 章又出场了。
断更半年回来，你记不住第 3 章埋的那句话到底收了没有。
修订旧章，你不知道改这一处会牵连后面多少条设定。

Excel 设定表能记，但它不会去读正文。AI 能读，但你要把 40 万字上传，还要担心它替你改写。

伏笔查只做一件事：**读你本机的草稿和设定卡片，告诉你哪里对不上，并给出章号和原文出处。**

短篇（1–3 万字）同样能跑，只是要查的东西更少：通常一张主角卡就够，主要用来核对改名有没有改干净。

| 它做 | 它不做 |
|---|---|
| 维护人物 / 时间线 / 伏笔三类卡片 | 不做正文编辑器 |
| 扫描草稿，标出四类矛盾 | 不生成、不续写任何正文 |
| 每条问题给出章号 + 原文摘录 + 判定依据 | 不接大模型，零网络请求 |
| 误报一键标掉，本地记住，可随时恢复 | 不做账号、云同步、付费版 |
| 导出 / 导入 JSON，往返无损 | 不做通用 AI 聊天框 |

---

## 怎么拿到它

三条路，按你的情况选。网文作者走 A 或 B 就够了，都不用装任何东西。

### 路径 A · 在线用（最快，30 秒看到效果）

1. 用 Chrome 或 Edge 打开 `https://aweipxl.github.io/plot-hole-check/`
2. 点「载入示例，先看效果」，36 章示例立刻出现在眼前
3. 点右上角「开始检查」，右侧列出 4 条问题
4. 点任一条，正文自动滚到对应章节，名字被标出来

不用注册，不用配置，不用读文档。

### 路径 B · 下载离线版，双击就能用（不联网）

1. 打开 [Releases](https://github.com/aweipxl/plot-hole-check/releases/latest)，下载 `plot-hole-check-v*.zip`（约 74 KB）
2. 解压，得到 `伏笔查.html`（约 217 KB）和一份 `使用说明.txt`
3. 双击 `伏笔查.html`，Chrome 或 Edge 会打开页面。就这样，没有安装程序

这个版本的 JS 和 CSS 全部内联在一个 HTML 里，**双击打开就能跑**，不依赖任何本地服务，也不联网。想验证：打开后按 `F12` → `Network`，拖稿、检查、导出全程是空的。

> 草稿不会保存。关掉页面再打开，需要把草稿重新拖进来；人物卡、伏笔卡和「已忽略」记录会留在浏览器里。换电脑时用 JSON 导出带走。

### 路径 C · 源码跑（要改代码，或自己构建）

```bash
git clone https://github.com/aweipxl/plot-hole-check.git
cd plot-hole-check
npm install
npm run dev            # 开发服务器 http://127.0.0.1:5180
npm run build          # 常规构建，产物在 dist/
npm run build:single   # 单文件离线版，产物在 dist-single/伏笔查.html
npm run release:pack   # 单文件版 + 使用说明打成 release/plot-hole-check-v*.zip
```

CI 里有一条专门跑 `file://` 的检查：把单文件产物用 `file://` 协议在 Chromium 里打开，走完「载入示例 → 检查 → 刷新」，断言 React 挂载成功、外部请求 0、页面错误 0。双击能不能用这件事，不靠嘴说。

### 用你自己的稿子

```
1. 把 .txt / .md 草稿拖进窗口（单文件、多个文件、整个文件夹都行）
2. 点左下「从正文找人名」，勾选候选，一键生成人物卡
3. 把「已死」的人标上状态和死亡章号
4. 点「开始检查」
```

![检查结果](shots/03-issues.png)

---

## 四类检查

### 1. 伏笔未回收

卡片声明 `payoff_chapter: null`，且当前最大章号减去埋设章号超过阈值（默认 30 章）时报警。

**这一类零误报**，因为它只读卡片，不读正文。它也是唯一能做到 100% 准确的一类。

### 2. 已死人物再出场

卡片声明 `status: dead` 与 `death_chapter: 12`。第 12 章之后正文再次出现该名字（含 `aliases`）时报警。

**会排除**：以「的」开头（「沈砚的剑」「沈砚留下的东西」）、死亡语境（「沈砚之死」「沈砚的尸体」）、回忆标记（「想起」「当年」「记得」）、引号内转述。

**已知误报来源**：无标记的倒叙、同名不同人。实测误报率见下方「已知局限」。每条都可标「误报」，同一模式记入本地白名单，不再重复报。

### 3. 旧名残留

卡片声明 `former_names: [苏婉]`，正文里还出现「苏婉」时报警。给中途改过名的人物用。

这一条**命中即事实**，不存在解析误差。但「该不该出现」由你判断：「她原名苏婉」是合理交代，标一下误报即可。

**会自动跳过**：旧名与新名互为子串的情况（「苏」是「苏晚」的一部分，查了全是噪音），以及引号内的转述。

改名改到一半，是「改一处牵连多处」最典型的样子，也是唯一能用纯规则百分之百定位的一类。

### 4. 时间冲突

V0 只做**卡片内自校验**：同一时间线上的事件按章号排序后，`story_date` 必须单调不减。作者自己填错的日期会被标出来。

> V0 不解析正文里的「三日后」「翌年开春」。中文相对时间解析误报率过高，会把工具变成噪音源。这条留在 V0.2，且默认关闭。

![定位原文](shots/04-locate.png)

---

## 卡片格式

卡片是带 frontmatter 的 Markdown，一个文件一张卡，纯文本，可以进 Git。

```markdown
---
id: shen-yan
type: character
name: 沈砚
aliases: [沈三, 三爷]
former_names: []
status: dead
death_chapter: 12
first_chapter: 2
---

沈砚，青锋阁前任执剑人。第 12 章坠崖，尸体未找到（作者注：这是伏笔，不是矛盾）。
```

```markdown
---
id: brother-avoid
type: foreshadow
title: 主角总是避开提到他哥
planted_chapter: 3
payoff_chapter: null
related: [shen-yan]
---

第 3 章：「他顿了一下，把话咽回去，只说他哥早就不在了。」
```

```markdown
---
id: su-wan
type: character
name: 苏晚
aliases: []
former_names: [苏婉]
status: alive
death_chapter: null
first_chapter: 2
---

入阁那年自己改的名。正文里任何一处还写着「苏婉」，都会被列出来。
```

```markdown
---
id: main-timeline
type: timeline
name: 主线
events:
  - chapter: 1
    story_date: 承平三年 三月初七
    event: 主角入门
  - chapter: 12
    story_date: 承平三年 三月廿一
    event: 沈砚坠崖
  - chapter: 30
    story_date: 承平三年 二月初二
    event: 宗门大比
---

第 30 章的日期早于第 12 章，会被标为时间冲突。
```

可运行的文件在 [`examples/`](./examples)，直接拖进窗口就能看到效果。

![人物卡编辑](shots/05-card.png)

![人名候选](shots/06-candidates.png)

---

## 离线保证

这不是一句承诺，是 CI 里跑的三道检查：

1. **依赖白名单**：运行时依赖只允许 `react` / `react-dom`，出现别的直接失败
2. **静态扫描**：扫 `src/` 全部源码，出现 `fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、外链 URL 即失败
3. **运行时断言**：用 Playwright 打开构建产物，跑完「导入 → 检查 → 打开卡片 → 导出」全流程，出现任何外部请求即失败

```bash
npm run verify:offline
```

实测输出：

```
[1/3] 依赖白名单      ✓ 运行时依赖 2 个，全部在白名单内
[2/3] 静态扫描 src/   ✓ 扫描 17 个源文件，未发现网络调用
[3/3] 运行时零请求    ✓ 全流程跑通，示例检出 4 条问题
                     ✓ 全流程零外部请求
```

零遥测，零统计，零上报。GitHub 上的 star 数可以公开验证；使用人数无法验证，也不打算验证。

---

## 数据与隐私

- 所有解析在浏览器内存中完成，不落盘、不上传
- 导入靠拖拽和 `<input type="file">`，没有申请任何文件系统常驻权限，不需要授权文件夹
- 卡片与误报白名单存在浏览器 localStorage，刷新不丢；正文不存，每次重新导入
- 导出 JSON 是唯一的持久化格式，可以放进你自己的 Git 仓库，也可以重新导入
- 离线版（单文件 HTML）同样如此：跑在本机文件上，没有任何服务端

---

## 浏览器支持

| 浏览器 | 拖文件 | 拖文件夹 | 状态 |
|---|---|---|---|
| Chrome / Edge 115+ | ✅ | ✅ | 完整支持，在线版与离线版均可 |
| Firefox | ✅ | ⚠️ 不可靠 | 拖文件夹走 `webkitGetAsEntry`，非标准，不做承诺 |
| Safari | ✅ | ⚠️ 不可靠 | 同上 |

---

## 实测数据

本机 Chromium / Windows，220 章 49.5 万字草稿，33 张卡片（含 10 张人物卡）：

| 操作 | 耗时 |
|---|---|
| 导入并切章 | 240 ms |
| 全量检查 | 435 ms |
| 从正文找人名 | 420 ms |
| 连续翻 10 章 | 640 ms |
| 导出 JSON（1.54 MB） | 600 ms |
| 导出后重新导入 | 720 ms |
| 无章节标记的 25 万字整篇（1 章 / 3000 段） | 300 ms 完成渲染 |

JS 堆 32 MB，全流程零页面错误。GBK 编码文件正确解码。

## 已知局限（请先读完再判断）

- **漏报是常态**。卡片没覆盖到的人物、伏笔、时间线，工具不会发现。它只能核对你自己声明过的设定。
- **已死人物误报率约 30%**。主要来自无标记的倒叙、同名不同人、他人转述。示例数据实测 0 误报，真实稿件会更高。
- **人名候选只认有动作或称呼线索的名字**。纯背景提及的配角（只被说了一句、没做过动作）不会进候选，手动加。候选质量在构造文本上是零误报，真实稿件没验证过。
- **旧名残留会连「刻意交代」一起报**。规则只判断旧名是否出现在正文里，判断不了作者是有意写的。标误报即可。
- **时间线只校验卡片**，不读正文。正文里的时间表达一个都不解析。
- **不做 .docx / .epub**。Word 用户请先另存为 txt。
- **一次只处理一本书**。不做多项目切换。

---

## 技术栈与依赖

TypeScript + React 18 + Vite。运行时依赖只有两个：`react`、`react-dom`。
frontmatter 解析器是手写的（约 150 行），没有引 `gray-matter`。

```
src/
  core/
    types.ts          领域模型
    frontmatter.ts    YAML 子集解析与序列化
    chapterSplit.ts   多正则章节切分 + 中文数字转换
    entityExtract.ts  人名候选抽取（姓氏表 + 动作线索 + 前缀归并）
    checker.ts        四条规则
    project.ts        JSON 往返、localStorage、卡片序列化
    sample.ts         内置示例数据
  components/         UI
  utils/file.ts       文件读取（UTF-8 / GBK 自动回退）
tests/core.test.ts    21 个用例
docs/离线版使用说明.txt  随发布包分发给作者
scripts/
  check-offline.mjs   离线三道检查
  build-single.mjs    整理单文件产物 + 外链断言
  verify-single.mjs   file:// 双击可用性实测
  pack-release.mjs    打离线发布包
  shots.mjs           截图
```

---

## 路线图

- **V0（当前）**：三类卡片、四类检查、人名候选、误报白名单、JSON 往返、离线 CI
- **V0.2**：正文相对时间解析（可选开关，默认关）
- **V0.3**：跨卡片引用断链检查
- **以后**：AI 能力若引入，放独立包或独立仓库，主仓库零依赖，默认关闭，key 只存本地，不进日志与遥测；云端模式逐次告知将发送哪些记录并需逐次确认

**明确不做**：正文编辑器、AI 续写、账号体系、云端同步、付费版、通用 AI 聊天框。

---

## 贡献

Issue 比 PR 更有用。最需要的是**真实稿件上的误报案例**：带上问题截图、卡片 frontmatter、被误判的那段原文（人名可以替换）。

---

## License

MIT，附免责条款，见 [`LICENSE`](./LICENSE)。

本工具输出的是**疑似问题**，不是判决。最终判断权在作者。

---

## English

**plot-hole-check finds self-contradictions in long Chinese manuscripts: characters who reappear after death, foreshadowing that never pays off, timeline events that run backwards.**

It reads your local draft (`.txt` / `.md`) and a set of Markdown cards with frontmatter, then reports issues with chapter numbers and quoted source text.

**What it does not do**: it does not write, continue, or rewrite your prose. It makes zero network requests. No account, no cloud sync, no paid tier, no AI in the core repo.

### Quick start

Three ways in, none of them needs a runtime:

1. **Online**: open `https://aweipxl.github.io/plot-hole-check/` in Chrome or Edge, click "Load sample", then "Check"
2. **Download**: grab the zip from [Releases](https://github.com/aweipxl/plot-hole-check/releases/latest), unzip, double-click `伏笔查.html` (a `使用说明.txt` is included). JS and CSS are inlined into that single file, so it runs straight from `file://` with no server and no network
3. **From source**: `npm install && npm run dev`, or `npm run build:single` to produce the same single-file build

The single-file build is verified in CI by opening it over `file://` in Chromium and asserting the app mounts, with zero outbound requests and zero page errors.

Drafts are not persisted (re-import each session); cards and the ignore-list live in the browser's localStorage.

### Card format

One Markdown file per card, YAML frontmatter, plain text, Git-friendly. See [`examples/cards/`](./examples/cards).

### Offline proof

Three CI checks, not a promise: dependency allowlist (only `react` / `react-dom` at runtime), static scan for network APIs in `src/`, and a Playwright run that fails on any outbound request.

```bash
npm run verify:offline
```

### Scope

Character cards, timeline cards, foreshadowing cards. Four checks. JSON export/import. That is V0, and that is the whole point.

### Known limits

False negatives are normal: anything not declared in a card will not be found. The dead-character check has roughly 30% false positives on real manuscripts (unmarked flashbacks, shared names, reported speech). The stale-name check flags every occurrence of a name you declared as `former_names`; it never misreads text, but whether the mention is intentional is yours to judge. The timeline check only validates card data, never prose. `.docx` is not supported.
