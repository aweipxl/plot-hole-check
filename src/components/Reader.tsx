import { useEffect, useRef } from 'react';
import type { Chapter, Issue } from '../core/types';
import { IconAlert, IconChevronLeft, IconChevronRight } from './icons';

interface Props {
  chapters: Chapter[];
  current: number;
  issues: Issue[];
  activeIssueId: string | null;
  activeIssue: Issue | null;
  onChangeChapter: (index: number) => void;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderWithMarks(text: string, names: string[]): React.ReactNode {
  const unique = Array.from(new Set(names.filter(Boolean)));
  if (unique.length === 0) return text;
  const re = new RegExp(`(${unique.map(escapeRe).join('|')})`, 'g');
  const parts = text.split(re);
  return parts.map((part, i) =>
    unique.includes(part) ? (
      <mark className="name-hit" key={i}>
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

export function Reader({ chapters, current, issues, activeIssueId, activeIssue, onChangeChapter }: Props) {
  const chapter = chapters.find((c) => c.index === current) ?? chapters[0];
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeIssueId) return;
    const el = containerRef.current?.querySelector(`[data-issue="${activeIssueId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIssueId, current]);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [current]);

  if (!chapter) {
    return <div className="welcome">没有可显示的章节。</div>;
  }

  const chapterIssues = issues.filter((i) => i.chapter === chapter.index);
  const pos = chapters.findIndex((c) => c.index === chapter.index);
  const prev = pos > 0 ? chapters[pos - 1] : null;
  const next = pos >= 0 && pos < chapters.length - 1 ? chapters[pos + 1] : null;

  return (
    <div className="pane-main" ref={containerRef}>
      <div className="reader">
        <div className="reader-head">
          <div>
            <div className="reader-title">{chapter.title}</div>
            <div className="reader-meta">
              第 {chapter.index} 章 · {chapter.chars.toLocaleString('zh-CN')} 字 · {chapter.paragraphs.length} 段
              {chapterIssues.length > 0 && (
                <span style={{ color: 'var(--danger)', marginLeft: 8 }}>
                  {chapterIssues.length} 条疑似问题
                </span>
              )}
            </div>
          </div>
          <select
            className="select"
            value={chapter.index}
            onChange={(e) => onChangeChapter(Number(e.target.value))}
            style={{ width: 170, height: 30, fontSize: 12.5 }}
          >
            {chapters.map((c) => (
              <option key={c.index} value={c.index}>
                第 {c.index} 章 {c.title !== `第${c.index}章` ? c.title : ''}
              </option>
            ))}
          </select>
        </div>

        {activeIssue && (activeIssue.rule === 'foreshadow-open' || activeIssue.rule === 'timeline-order') && (
          <div className="card-issue-note">
            <IconAlert size={13} />
            <span>
              这条问题来自卡片，不在正文里。下面显示的是它关联的第 {chapter.index} 章，仅供参考。
            </span>
          </div>
        )}

        {chapter.paragraphs.map((p, pi) => {
          const paraIssues = chapterIssues.filter((i) => i.paragraph === pi);
          const active = paraIssues.find((i) => i.id === activeIssueId);
          const hit = paraIssues.length > 0;
          const hard = paraIssues.some((i) => i.severity === 'hard');
          const names = paraIssues.map((i) => i.match);
          return (
            <p
              key={pi}
              className={`para ${hit ? (hard ? 'hit-hard' : 'hit') : ''} ${active ? 'hit' : ''}`}
              data-para={`${chapter.index}-${pi}`}
              data-issue={active?.id}
            >
              {hit ? renderWithMarks(p, names) : p}
            </p>
          );
        })}

        <div className="reader-nav">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => prev && onChangeChapter(prev.index)}
            disabled={!prev}
          >
            <IconChevronLeft size={14} />
            {prev ? prev.title : '已是第一章'}
          </button>
          <span className="reader-meta">
            {pos + 1} / {chapters.length}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => next && onChangeChapter(next.index)}
            disabled={!next}
          >
            {next ? next.title : '已是最后一章'}
            <IconChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
