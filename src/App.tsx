import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './styles.css';
import type { Card, Chapter, CharacterCard, Issue, ProjectData } from './core/types';
import { checkAll, whitelistKey } from './core/checker';
import { parseAsSingleChapter, parseDraft } from './core/chapterSplit';
import { extractCandidates, type EntityCandidate } from './core/entityExtract';
import {
  cardFromMarkdown,
  cardToMarkdown,
  clearSession,
  deserializeProject,
  downloadText,
  loadSession,
  makeId,
  newCharacterCard,
  newForeshadowCard,
  newTimelineCard,
  saveSession,
  serializeProject,
} from './core/project';
import { buildSampleProject } from './core/sample';
import { collectFiles, isDraftFile, readFileText } from './utils/file';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { Welcome } from './components/Welcome';
import { Reader } from './components/Reader';
import { IssuePanel } from './components/IssuePanel';
import { CandidateModal, CardModal, WhitelistModal } from './components/Modals';
import { IconAlert, IconShield } from './components/icons';

const CARD_SEP = '\n\n<!-- ===== card ===== -->\n\n';

type ModalState = null | { kind: 'candidates' } | { kind: 'card'; card: Card } | { kind: 'whitelist' };

function naturalSort(a: string, b: string): number {
  return a.localeCompare(b, 'zh-CN', { numeric: true, sensitivity: 'base' });
}

function dedupeCards(cards: Card[]): Card[] {
  const map = new Map<string, Card>();
  for (const c of cards) map.set(c.id, c);
  return Array.from(map.values());
}

export default function App() {
  const [project, setProject] = useState<ProjectData | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [hasChecked, setHasChecked] = useState(false);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [viewChapter, setViewChapter] = useState(1);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [candidates, setCandidates] = useState<EntityCandidate[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(30);
  const [warning, setWarning] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // 恢复上次的卡片
  useEffect(() => {
    const s = loadSession();
    if (s && s.cards.length > 0) {
      setThreshold(s.threshold);
      setProject((p) =>
        p ?? { version: 1, fileName: '（未导入草稿）', chapters: [], cards: s.cards, issues: [], whitelist: s.whitelist },
      );
      showToast(`已恢复 ${s.cards.length} 张卡片，请重新导入草稿`);
    }
  }, [showToast]);

  // 卡片与白名单变化时落盘
  useEffect(() => {
    if (!project) return;
    saveSession({ cards: project.cards, whitelist: project.whitelist, threshold });
  }, [project, threshold]);

  const chapters = project?.chapters ?? [];
  const cards = project?.cards ?? [];
  const totalChars = useMemo(() => chapters.reduce((s, c) => s + c.chars, 0), [chapters]);

  /* ---------------- 导入 ---------------- */

  const applyChapters = useCallback(
    (next: Chapter[], fileName: string, mode: string, warn: string | undefined) => {
      setProject((prev) => ({
        version: 1,
        fileName,
        chapters: next,
        cards: prev?.cards ?? [],
        issues: [],
        whitelist: prev?.whitelist ?? [],
      }));
      setIssues([]);
      setHasChecked(false);
      setActiveIssueId(null);
      setViewChapter(next[0]?.index ?? 1);
      setWarning(warn ?? null);
      setSplitMode(mode);
    },
    [],
  );

  const ingest = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setBusy(true);
      try {
        const drafts: { name: string; text: string }[] = [];
        const incomingCards: Card[] = [];
        let jsonProject: ProjectData | null = null;

        for (const f of files) {
          if (/\.json$/i.test(f.name)) {
            try {
              jsonProject = deserializeProject(await readFileText(f));
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'JSON 读取失败');
            }
            continue;
          }
          if (!isDraftFile(f.name)) continue;
          const text = await readFileText(f);

          if (text.includes('<!-- ===== card ===== -->')) {
            for (const part of text.split('<!-- ===== card ===== -->')) {
              const c = cardFromMarkdown(part.trim());
              if (c) incomingCards.push(c);
            }
            continue;
          }
          if (text.trimStart().startsWith('---')) {
            const c = cardFromMarkdown(text);
            if (c) {
              incomingCards.push(c);
              continue;
            }
          }
          drafts.push({ name: f.name, text });
        }

        if (jsonProject) {
          const p = jsonProject as ProjectData;
          setProject(p);
          setIssues(p.issues ?? []);
          setHasChecked((p.issues ?? []).length > 0);
          setViewChapter(p.chapters[0]?.index ?? 1);
          setWarning(null);
          setSplitMode('来自 JSON');
          showToast(`已导入项目：${p.chapters.length} 章 / ${p.cards.length} 张卡片`);
          return;
        }

        if (drafts.length === 0 && incomingCards.length === 0) {
          showToast('没有识别到可导入的文件（支持 .txt / .md / .json）');
          return;
        }

        if (incomingCards.length > 0) {
          setProject((prev) => ({
            version: 1,
            fileName: prev?.fileName ?? '（未导入草稿）',
            chapters: prev?.chapters ?? [],
            cards: dedupeCards([...(prev?.cards ?? []), ...incomingCards]),
            issues: [],
            whitelist: prev?.whitelist ?? [],
          }));
          setHasChecked(false);
          showToast(`已载入 ${incomingCards.length} 张卡片`);
        }

        if (drafts.length === 0) return;

        drafts.sort((a, b) => naturalSort(a.name, b.name));
        let next: Chapter[] = [];
        let mode = '';
        let warn: string | undefined;

        if (drafts.length === 1) {
          const r = parseDraft(drafts[0].text, drafts[0].name);
          next = r.chapters;
          mode = r.mode;
          warn = r.warning;
        } else {
          const merged = drafts.map((d) => d.text).join('\n\n');
          const r = parseDraft(merged, '合并');
          if (r.chapters.length >= Math.max(2, Math.floor(drafts.length * 0.8))) {
            next = r.chapters;
            mode = `${r.mode} · 多文件合并`;
            warn = r.warning;
          } else {
            next = drafts.map((d, i) => parseAsSingleChapter(d.text, d.name, i + 1));
            mode = '一文件一章';
          }
        }

        applyChapters(next, drafts.length === 1 ? drafts[0].name : `${drafts.length} 个文件`, mode, warn);
        const words = next.reduce((s, c) => s + c.chars, 0);
        showToast(`识别到 ${next.length} 章 / ${(words / 10000).toFixed(1)} 万字`);
      } finally {
        setBusy(false);
      }
    },
    [applyChapters, showToast],
  );

  const onPickFiles = () => fileRef.current?.click();

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const files = await collectFiles(e.dataTransfer);
    await ingest(files);
  };

  /* ---------------- 检查 ---------------- */

  const runCheck = useCallback(() => {
    if (!project || project.chapters.length === 0) {
      showToast('先导入草稿再检查');
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      const result = checkAll(project.chapters, project.cards, {
        foreshadowThreshold: threshold,
        whitelist: project.whitelist,
      });
      setIssues(result.issues);
      setHasChecked(true);
      setBusy(false);
      if (result.issues.length === 0) {
        showToast('没有发现疑似问题。卡片没覆盖到的地方，工具也查不到。');
      } else {
        const hard = result.issues.filter((i) => i.severity === 'hard').length;
        showToast(`发现 ${result.issues.length} 条疑似问题（硬伤 ${hard} 条）`);
      }
    }, 40);
  }, [project, threshold, showToast]);

  const selectIssue = (issue: Issue) => {
    setActiveIssueId(issue.id);
    setViewChapter(issue.chapter);
  };

  const dismissIssue = (issue: Issue) => {
    if (!project) return;
    const key = whitelistKey(issue.rule, issue.cardId, issue.chapter, issue.match);
    setProject({ ...project, whitelist: Array.from(new Set([...project.whitelist, key])) });
    setIssues((list) => list.filter((i) => i.id !== issue.id));
    setActiveIssueId(null);
    showToast('已标为误报，下次检查不再出现');
  };

  const removeWhitelist = (key: string) => {
    if (!project) return;
    setProject({ ...project, whitelist: project.whitelist.filter((k) => k !== key) });
    showToast('已恢复这条，下次检查会重新出现');
  };

  /* ---------------- 卡片 ---------------- */

  const openCandidates = () => {
    if (!project || project.chapters.length === 0) {
      showToast('先导入草稿，才能从正文找人名');
      return;
    }
    const list = extractCandidates(project.chapters);
    setCandidates(list);
    if (list.length === 0) {
      showToast('没有找到人名候选，可以手动新增人物卡');
      return;
    }
    setModal({ kind: 'candidates' });
  };

  const confirmCandidates = (names: string[]) => {
    if (!project) return;
    const existing = new Set(
      project.cards.filter((c) => c.type === 'character').map((c) => (c as CharacterCard).name),
    );
    const added: Card[] = [];
    for (const name of names) {
      if (existing.has(name)) continue;
      const first = project.chapters.find((ch) => ch.paragraphs.some((p) => p.includes(name)));
      const card = newCharacterCard(name, first?.index ?? null);
      card.id = makeId('ch', name + project.chapters.length);
      added.push(card);
    }
    setProject({ ...project, cards: [...project.cards, ...added] });
    setModal(null);
    showToast(`已生成 ${added.length} 张人物卡，记得把状态和死亡章号填上`);
  };

  const addCard = (type: 'character' | 'foreshadow' | 'timeline') => {
    const seed = String(Date.now()) + Math.random();
    let card: Card;
    if (type === 'character') {
      card = newCharacterCard('未命名人物', null);
      card.id = makeId('ch', seed);
    } else if (type === 'foreshadow') {
      card = newForeshadowCard('未命名伏笔', 1);
      card.id = makeId('fs', seed);
    } else {
      card = newTimelineCard('未命名时间线');
      card.id = makeId('tl', seed);
    }
    setModal({ kind: 'card', card });
  };

  const saveCard = (card: Card) => {
    if (!project) return;
    const exists = project.cards.some((c) => c.id === card.id);
    setProject({
      ...project,
      cards: exists ? project.cards.map((c) => (c.id === card.id ? card : c)) : [...project.cards, card],
    });
    setModal(null);
    setHasChecked(false);
    showToast('已保存。改动卡片后需要重新检查。');
  };

  const deleteCard = (id: string) => {
    if (!project) return;
    setProject({ ...project, cards: project.cards.filter((c) => c.id !== id) });
    setModal(null);
    setActiveCardId(null);
    setHasChecked(false);
    showToast('已删除');
  };

  const selectCard = (id: string) => {
    const card = project?.cards.find((c) => c.id === id);
    if (!card) return;
    setActiveCardId(id);
    setModal({ kind: 'card', card });
  };

  /* ---------------- 导出 ---------------- */

  const stamp = () => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  };

  const exportJson = () => {
    if (!project) return;
    const data: ProjectData = { ...project, issues };
    downloadText(`伏笔查-${stamp()}.json`, serializeProject(data));
    showToast('已导出 JSON，可随时重新导入');
  };

  const exportCards = () => {
    if (!project || project.cards.length === 0) {
      showToast('还没有卡片可导出');
      return;
    }
    const text = project.cards.map(cardToMarkdown).join(CARD_SEP);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `伏笔查-卡片包-${stamp()}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`已导出 ${project.cards.length} 张卡片（Markdown + frontmatter）`);
  };

  const reset = () => {
    if (!confirm('清空当前草稿、全部卡片与误报记录？已导出的文件不受影响。')) return;
    clearSession();
    setProject(null);
    setIssues([]);
    setHasChecked(false);
    setActiveIssueId(null);
    setWarning(null);
    setSplitMode('');
    setActiveCardId(null);
    showToast('已清空');
  };

  const loadSample = () => {
    const p = buildSampleProject();
    setProject(p);
    setIssues([]);
    setHasChecked(false);
    setActiveIssueId(null);
    setViewChapter(p.chapters[0].index);
    setSplitMode('示例数据');
    setWarning(null);
    showToast('示例已载入。点右上角「开始检查」看看能查出什么');
  };

  /* ---------------- 快捷键 ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null);
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCandidates();
      }
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        runCheck();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------------- 渲染 ---------------- */

  const hasDraft = chapters.length > 0;

  return (
    <div
      className="app"
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <TopBar
        chapterCount={chapters.length}
        charCount={totalChars}
        cardCount={cards.length}
        issueCount={issues.length}
        hasProject={Boolean(project && (hasDraft || cards.length > 0))}
        checking={busy}
        onImport={onPickFiles}
        onExport={exportJson}
        onCheck={runCheck}
        onReset={reset}
      />

      <div className="layout">
        {project && (hasDraft || cards.length > 0) && (
          <Sidebar
            cards={cards}
            activeCardId={activeCardId}
            threshold={threshold}
            onSelectCard={selectCard}
            onAddCard={addCard}
            onFindCandidates={openCandidates}
            onThresholdChange={setThreshold}
            onExportCards={exportCards}
            ignoredCount={project.whitelist.length}
            onManageWhitelist={() => setModal({ kind: 'whitelist' })}
          />
        )}

        <div className="content">
          {!hasDraft ? (
            <div className="pane-main">
              <Welcome
                dragging={dragging}
                onPickFiles={onPickFiles}
                onSample={loadSample}
                loading={busy}
              />
            </div>
          ) : (
            <>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                {warning && (
                  <div style={{ padding: '12px 24px 0' }}>
                    <div className="warn-banner">
                      <IconAlert size={14} />
                      <span>{warning}</span>
                    </div>
                  </div>
                )}
                <Reader
                  chapters={chapters}
                  current={viewChapter}
                  issues={issues}
                  activeIssueId={activeIssueId}
                  activeIssue={issues.find((i) => i.id === activeIssueId) ?? null}
                  onChangeChapter={setViewChapter}
                />
              </div>
              <IssuePanel
                issues={issues}
                activeId={activeIssueId}
                hasChecked={hasChecked}
                onSelect={selectIssue}
                onDismiss={dismissIssue}
                onCheck={runCheck}
              />
            </>
          )}
        </div>
      </div>

      <div className="statusbar">
        <span className="status-item">
          <span className="status-dot" />
          离线运行
        </span>
        <span className="status-item">
          <IconShield size={12} />
          零网络请求 · 数据只存本机
        </span>
        {splitMode && <span className="status-item">切章方式：{splitMode}</span>}
        {project?.fileName && <span className="status-item">{project.fileName}</span>}
        <span className="status-spacer" />
        <span className="status-item">
          <span className="kbd">Ctrl</span>
          <span className="kbd">K</span>
          找人名
        </span>
        <span className="status-item">
          <span className="kbd">Ctrl</span>
          <span className="kbd">↵</span>
          检查
        </span>
      </div>

      {modal?.kind === 'candidates' && (
        <CandidateModal
          candidates={candidates}
          existing={
            new Set(
              cards.filter((c) => c.type === 'character').map((c) => (c as CharacterCard).name),
            )
          }
          onConfirm={confirmCandidates}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === 'card' && (
        <CardModal
          card={modal.card}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === 'whitelist' && (
        <WhitelistModal
          keys={project?.whitelist ?? []}
          cards={cards}
          onRemove={removeWhitelist}
          onClose={() => setModal(null)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}

      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".txt,.md,.markdown,.json"
        className="hidden-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void ingest(files);
        }}
      />
    </div>
  );
}
