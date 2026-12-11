import { useMemo, useState } from 'react';
import type { Card, CharacterCard, CharStatus, ForeshadowCard, RuleId, TimelineCard } from '../core/types';
import { RULE_LABEL, STATUS_LABEL } from '../core/types';
import type { EntityCandidate } from '../core/entityExtract';
import { IconCheck, IconPlus, IconX } from './icons';

function Mask({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="modal-mask"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </div>
  );
}

/* ---------------- 人名候选 ---------------- */

interface CandidateProps {
  candidates: EntityCandidate[];
  existing: Set<string>;
  onConfirm: (names: string[]) => void;
  onClose: () => void;
}

export function CandidateModal({ candidates, existing, onConfirm, onClose }: CandidateProps) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const kw = q.trim();
    return candidates.filter((c) => (kw ? c.name.includes(kw) : true));
  }, [candidates, q]);

  const toggle = (name: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <Mask onClose={onClose}>
      <div className="modal" style={{ maxWidth: 700 }}>
        <div className="modal-head">
          <div>
            <div className="modal-title">从正文里找人名</div>
            <div className="modal-sub">
              按「常见姓氏 + 后接说话动作 + 出现频次」排序。勾选后生成骨架卡片，你只需要再改状态和死亡章号。
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <IconX size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="cand-toolbar">
            <input
              className="input cand-search"
              placeholder="搜索名字"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setPicked(new Set(list.filter((c) => !existing.has(c.name)).map((c) => c.name)))}
            >
              全选本页
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setPicked(new Set())}>
              清空
            </button>
          </div>

          {list.length === 0 && (
            <div className="empty-issues">
              <div className="empty-issues-title">没有找到候选</div>
              <div className="empty-issues-desc">
                换一个关键词，或者直接用侧栏的 + 手动新增人物卡。
                <br />
                候选只收录有动作或称呼线索的人名，戏份少的配角建议手动加。
              </div>
            </div>
          )}

          <div className="cand-grid">
            {list.map((c) => {
              const has = existing.has(c.name);
              const on = picked.has(c.name);
              return (
                <button
                  key={c.name}
                  className={`cand ${on ? 'checked' : ''}`}
                  onClick={() => !has && toggle(c.name)}
                  disabled={has}
                  title={has ? '已经在卡片里了' : c.reason}
                  style={has ? { opacity: 0.45, cursor: 'default' } : undefined}
                >
                  <span className="cand-box">{on && <IconCheck size={10} />}</span>
                  <span className="cand-name">{c.name}</span>
                  <span className="cand-meta">{has ? '已存在' : `${c.count}次`}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-foot">
          <span style={{ marginRight: 'auto', fontSize: 12, color: 'var(--ink-3)' }}>
            已选 {picked.size} 个
          </span>
          <button className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onConfirm(Array.from(picked))}
            disabled={picked.size === 0}
          >
            生成卡片
          </button>
        </div>
      </div>
    </Mask>
  );
}

/* ---------------- 已忽略的问题 ---------------- */

interface WhitelistProps {
  keys: string[];
  cards: Card[];
  onRemove: (key: string) => void;
  onClose: () => void;
}

function describeKey(key: string, cards: Card[]): { rule: string; label: string; chapter: string; match: string } {
  const [rule, cardId, chapter, ...rest] = key.split('|');
  const match = rest.join('|');
  const card = cards.find((c) => c.id === cardId);
  const label = card ? (card.type === 'foreshadow' ? card.title : card.name) : cardId;
  return { rule: RULE_LABEL[rule as RuleId] ?? rule, label, chapter, match };
}

export function WhitelistModal({ keys, cards, onRemove, onClose }: WhitelistProps) {
  return (
    <Mask onClose={onClose}>
      <div className="modal" style={{ maxWidth: 620 }}>
        <div className="modal-head">
          <div>
            <div className="modal-title">已忽略的问题</div>
            <div className="modal-sub">
              这些是你标过「这是误报」的条目，不会再出现在检查结果里。标错了点「恢复」。
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <IconX size={16} />
          </button>
        </div>

        <div className="modal-body">
          {keys.length === 0 ? (
            <div className="empty-issues">
              <div className="empty-issues-title">还没有忽略任何问题</div>
              <div className="empty-issues-desc">在检查结果里点「这是误报」，条目会收到这里。</div>
            </div>
          ) : (
            <div className="wl-list">
              {keys.map((key) => {
                const d = describeKey(key, cards);
                return (
                  <div key={key} className="wl-row">
                    <span className="issue-rule">{d.rule}</span>
                    <span className="wl-label">{d.label}</span>
                    <span className="issue-chapter">第 {d.chapter} 章</span>
                    <span className="wl-match">{d.match}</span>
                    <button className="btn btn-ghost btn-sm" onClick={() => onRemove(key)}>
                      恢复
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-foot">
          <span style={{ marginRight: 'auto', fontSize: 12, color: 'var(--ink-3)' }}>
            共 {keys.length} 条
          </span>
          <button className="btn btn-primary" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </Mask>
  );
}

/* ---------------- 卡片编辑 ---------------- */

interface CardModalProps {
  card: Card;
  onSave: (card: Card) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function CardModal({ card, onSave, onDelete, onClose }: CardModalProps) {
  const [draft, setDraft] = useState<Card>(() => JSON.parse(JSON.stringify(card)));

  const patch = (p: Record<string, unknown>) => setDraft((d) => ({ ...d, ...p }) as Card);

  return (
    <Mask onClose={onClose}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="modal-title">
              {card.type === 'character' ? '人物卡' : card.type === 'foreshadow' ? '伏笔卡' : '时间线'}
            </div>
            <div className="modal-sub">
              卡片是检查的唯一依据。字段填得准，误报就少。
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <IconX size={16} />
          </button>
        </div>

        <div className="modal-body">
          {draft.type === 'character' && (
            <CharacterForm card={draft as CharacterCard} patch={patch} />
          )}
          {draft.type === 'foreshadow' && (
            <ForeshadowForm card={draft as ForeshadowCard} patch={patch} />
          )}
          {draft.type === 'timeline' && <TimelineForm card={draft as TimelineCard} patch={patch} />}

          <div className="field">
            <label className="field-label">备注</label>
            <textarea
              className="textarea"
              value={draft.body}
              onChange={(e) => patch({ body: e.target.value })}
              placeholder="写给自己看的话。不参与检查。"
            />
          </div>
        </div>

        <div className="modal-foot">
          <button
            className="btn btn-ghost"
            style={{ marginRight: 'auto', color: 'var(--danger)' }}
            onClick={() => {
              if (confirm(`删除「${card.type === 'foreshadow' ? (card as ForeshadowCard).title : (card as CharacterCard | TimelineCard).name}」？`)) {
                onDelete(card.id);
              }
            }}
          >
            删除
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button className="btn btn-primary" onClick={() => onSave(draft)}>
            保存
          </button>
        </div>
      </div>
    </Mask>
  );
}

function CharacterForm({
  card,
  patch,
}: {
  card: CharacterCard;
  patch: (p: Record<string, unknown>) => void;
}) {
  return (
    <>
      <div className="field">
        <label className="field-label">姓名</label>
        <input className="input" value={card.name} onChange={(e) => patch({ name: e.target.value })} />
      </div>
      <div className="field">
        <label className="field-label">别名 / 称呼</label>
        <input
          className="input"
          value={card.aliases.join('、')}
          onChange={(e) =>
            patch({
              aliases: e.target.value
                .split(/[,，、\s]+/)
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="沈三、三爷（用顿号或逗号分隔）"
        />
        <div className="field-hint">别名也要查。作者常换称呼，读者不会。</div>
      </div>
      <div className="field">
        <label className="field-label">旧名（改名前用过的写法）</label>
        <input
          className="input"
          value={card.former_names.join('、')}
          onChange={(e) =>
            patch({
              former_names: e.target.value
                .split(/[,，、\s]+/)
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="苏婉（中途改过名就填在这里）"
        />
        <div className="field-hint">
          旧名在正文里再出现会被列出来，方便查漏改的地方。不改名就留空。
        </div>
      </div>
      <div className="field">
        <label className="field-label">状态</label>
        <div className="seg">
          {(['alive', 'dead', 'missing', 'unknown'] as CharStatus[]).map((s) => (
            <button
              key={s}
              className={`seg-item ${card.status === s ? 'active' : ''}`}
              onClick={() => patch({ status: s })}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        <div className="field-hint">
          只有标成「已死」并填了死亡章号，才会检查「死后又出场」。
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label className="field-label">死亡章号</label>
          <input
            className="input"
            type="number"
            min={1}
            value={card.death_chapter ?? ''}
            onChange={(e) => patch({ death_chapter: e.target.value === '' ? null : Number(e.target.value) })}
            placeholder="12"
          />
        </div>
        <div className="field">
          <label className="field-label">首次出场章号</label>
          <input
            className="input"
            type="number"
            min={1}
            value={card.first_chapter ?? ''}
            onChange={(e) => patch({ first_chapter: e.target.value === '' ? null : Number(e.target.value) })}
            placeholder="1"
          />
        </div>
      </div>
    </>
  );
}

function ForeshadowForm({
  card,
  patch,
}: {
  card: ForeshadowCard;
  patch: (p: Record<string, unknown>) => void;
}) {
  return (
    <>
      <div className="field">
        <label className="field-label">伏笔内容</label>
        <input
          className="input"
          value={card.title}
          onChange={(e) => patch({ title: e.target.value })}
          placeholder="主角总是避开提到他哥"
        />
      </div>
      <div className="row">
        <div className="field">
          <label className="field-label">埋在第几章</label>
          <input
            className="input"
            type="number"
            min={1}
            value={card.planted_chapter || ''}
            onChange={(e) => patch({ planted_chapter: Number(e.target.value) || 1 })}
          />
        </div>
        <div className="field">
          <label className="field-label">第几章回收</label>
          <input
            className="input"
            type="number"
            min={1}
            value={card.payoff_chapter ?? ''}
            onChange={(e) => patch({ payoff_chapter: e.target.value === '' ? null : Number(e.target.value) })}
            placeholder="留空表示还没收"
          />
        </div>
      </div>
      <div className="field-hint" style={{ marginTop: -6, marginBottom: 14 }}>
        回收章号留空，且距离最后一章超过阈值时，会被列为「未回收」。这一条不读正文，所以零误报。
      </div>
    </>
  );
}

function TimelineForm({
  card,
  patch,
}: {
  card: TimelineCard;
  patch: (p: Record<string, unknown>) => void;
}) {
  const update = (i: number, key: 'chapter' | 'story_date' | 'event', val: string | number) => {
    const events = card.events.map((e, idx) => (idx === i ? { ...e, [key]: val } : e));
    patch({ events });
  };

  return (
    <>
      <div className="field">
        <label className="field-label">时间线名称</label>
        <input className="input" value={card.name} onChange={(e) => patch({ name: e.target.value })} />
      </div>
      <div className="field">
        <label className="field-label">事件（按章号填，日期倒挂会被标出）</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {card.events.map((e, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                className="input"
                type="number"
                min={1}
                style={{ width: 68, flex: '0 0 68px' }}
                value={e.chapter || ''}
                onChange={(ev) => update(i, 'chapter', Number(ev.target.value) || 0)}
                placeholder="章"
              />
              <input
                className="input"
                style={{ flex: '0 0 150px' }}
                value={e.story_date}
                onChange={(ev) => update(i, 'story_date', ev.target.value)}
                placeholder="承平三年 三月初七"
              />
              <input
                className="input"
                value={e.event}
                onChange={(ev) => update(i, 'event', ev.target.value)}
                placeholder="事件"
              />
              <button
                className="btn-icon"
                onClick={() => patch({ events: card.events.filter((_, idx) => idx !== i) })}
              >
                <IconX size={14} />
              </button>
            </div>
          ))}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => patch({ events: [...card.events, { chapter: 0, story_date: '', event: '' }] })}
            style={{ alignSelf: 'flex-start' }}
          >
            <IconPlus size={12} />
            加一条事件
          </button>
        </div>
        <div className="field-hint">
          只校验卡片内的日期先后，不解析正文里的「三日后」。后者误报太高，留到后续版本。
        </div>
      </div>
    </>
  );
}
