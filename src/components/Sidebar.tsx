import type { Card, CharacterCard, ForeshadowCard, TimelineCard } from '../core/types';
import { IconPlus, IconWand } from './icons';

interface Props {
  cards: Card[];
  activeCardId: string | null;
  threshold: number;
  onSelectCard: (id: string) => void;
  onAddCard: (type: 'character' | 'foreshadow' | 'timeline') => void;
  onFindCandidates: () => void;
  onThresholdChange: (n: number) => void;
  onExportCards: () => void;
  ignoredCount: number;
  onManageWhitelist: () => void;
}

function Group({
  title,
  count,
  onAdd,
  children,
  empty,
}: {
  title: string;
  count: number;
  onAdd: () => void;
  children: React.ReactNode;
  empty: string;
}) {
  return (
    <section className="side-section">
      <div className="side-head">
        <span className="side-title">
          {title}
          <span className="side-count">{count}</span>
        </span>
        <button className="side-add" onClick={onAdd} title={`新增${title}`}>
          <IconPlus size={13} />
        </button>
      </div>
      {count === 0 ? <div className="side-empty">{empty}</div> : <div className="card-list">{children}</div>}
    </section>
  );
}

export function Sidebar({
  cards,
  activeCardId,
  threshold,
  onSelectCard,
  onAddCard,
  onFindCandidates,
  onThresholdChange,
  onExportCards,
  ignoredCount,
  onManageWhitelist,
}: Props) {
  const chars = cards.filter((c): c is CharacterCard => c.type === 'character');
  const fores = cards.filter((c): c is ForeshadowCard => c.type === 'foreshadow');
  const timelines = cards.filter((c): c is TimelineCard => c.type === 'timeline');

  return (
    <aside className="sidebar">
      <div className="sidebar-scroll">
        <Group
          title="人物"
          count={chars.length}
          onAdd={() => onAddCard('character')}
          empty="还没有人物卡。点右上角 + 手动新增，或用下面的「从正文找人名」。"
        >
          {chars.map((c) => (
            <button
              key={c.id}
              className={`card-item ${activeCardId === c.id ? 'active' : ''}`}
              onClick={() => onSelectCard(c.id)}
            >
              <span className={`card-dot ${c.status}`} />
              <span className="card-name">{c.name}</span>
              {c.status === 'dead' && c.death_chapter != null && (
                <span className="card-tag danger">第{c.death_chapter}章亡</span>
              )}
              {c.status === 'alive' && <span className="card-tag">在世</span>}
              {c.status === 'missing' && <span className="card-tag">失踪</span>}
              {c.status === 'unknown' && <span className="card-tag">未标注</span>}
            </button>
          ))}
        </Group>

        <Group
          title="伏笔"
          count={fores.length}
          onAdd={() => onAddCard('foreshadow')}
          empty="还没有伏笔卡。埋了一条线就记一张，写清埋在第几章。"
        >
          {fores.map((c) => (
            <button
              key={c.id}
              className={`card-item ${activeCardId === c.id ? 'active' : ''}`}
              onClick={() => onSelectCard(c.id)}
            >
              <span className={`card-dot ${c.payoff_chapter != null ? 'alive' : 'missing'}`} />
              <span className="card-name">{c.title}</span>
              <span className={`card-tag ${c.payoff_chapter == null ? 'danger' : ''}`}>
                {c.payoff_chapter == null ? '未收' : `第${c.payoff_chapter}章`}
              </span>
            </button>
          ))}
        </Group>

        <Group
          title="时间线"
          count={timelines.length}
          onAdd={() => onAddCard('timeline')}
          empty="还没有时间线。把关键事件按章号记下来，日期倒挂会被标出。"
        >
          {timelines.map((c) => (
            <button
              key={c.id}
              className={`card-item ${activeCardId === c.id ? 'active' : ''}`}
              onClick={() => onSelectCard(c.id)}
            >
              <span className="card-dot unknown" />
              <span className="card-name">{c.name}</span>
              <span className="card-tag">{c.events.length} 事件</span>
            </button>
          ))}
        </Group>
      </div>

      <div className="side-foot">
        <button className="btn btn-ghost btn-sm" onClick={onFindCandidates} style={{ width: '100%' }}>
          <IconWand size={13} />
          从正文找人名
        </button>
        <div className="side-foot-row">
          <span style={{ fontSize: 11.5, color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>伏笔阈值</span>
          <input
            className="input"
            type="number"
            min={1}
            max={500}
            value={threshold}
            onChange={(e) => onThresholdChange(Math.max(1, Number(e.target.value) || 1))}
            style={{ height: 26, padding: '0 6px', fontSize: 12 }}
          />
          <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>章</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onExportCards} style={{ width: '100%' }}>
          导出全部卡片 (.md)
        </button>
        {ignoredCount > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={onManageWhitelist} style={{ width: '100%' }}>
            已忽略 {ignoredCount} 条
          </button>
        )}
      </div>
    </aside>
  );
}
