import type { Issue } from '../core/types';
import { RULE_LABEL } from '../core/types';
import { IconScan } from './icons';

interface Props {
  issues: Issue[];
  activeId: string | null;
  hasChecked: boolean;
  onSelect: (issue: Issue) => void;
  onDismiss: (issue: Issue) => void;
  onCheck: () => void;
}

function renderExcerpt(excerpt: string, match: string): React.ReactNode {
  if (!match) return excerpt;
  const idx = excerpt.indexOf(match);
  if (idx === -1) return excerpt;
  return (
    <>
      {excerpt.slice(0, idx)}
      <em>{match}</em>
      {excerpt.slice(idx + match.length)}
    </>
  );
}

export function IssuePanel({ issues, activeId, hasChecked, onSelect, onDismiss, onCheck }: Props) {
  const hard = issues.filter((i) => i.severity === 'hard').length;
  const soft = issues.length - hard;

  return (
    <aside className="pane-issues">
      <div className="issues-head">
        <div className="issues-title-row">
          <span className="issues-title">检查结果</span>
          <button className="btn btn-ghost btn-sm" onClick={onCheck}>
            <IconScan size={13} />
            重新检查
          </button>
        </div>
        <div className="issues-summary">
          {!hasChecked && <span className="chip chip-soft">尚未检查</span>}
          {hasChecked && issues.length === 0 && <span className="chip chip-ok">没有发现疑似问题</span>}
          {hasChecked && hard > 0 && <span className="chip chip-hard">硬伤 {hard}</span>}
          {hasChecked && soft > 0 && <span className="chip chip-soft">提示 {soft}</span>}
        </div>
      </div>

      <div className="issues-scroll">
        {!hasChecked && (
          <div className="empty-issues">
            <div className="empty-issues-title">还没有检查</div>
            <div className="empty-issues-desc">
              先把人物卡的状态标好（尤其是「已死」和死亡章号），
              <br />
              再点右上角「开始检查」。
            </div>
          </div>
        )}

        {hasChecked && issues.length === 0 && (
          <div className="empty-issues">
            <div className="empty-issues-title">没有发现疑似问题</div>
            <div className="empty-issues-desc">
              这只说明按当前卡片能查的都查过了。
              <br />
              卡片没覆盖到的人物和伏笔，工具不会替你发现。
            </div>
          </div>
        )}

        {issues.map((issue) => (
          <div
            key={issue.id}
            className={`issue ${issue.severity} ${activeId === issue.id ? 'active' : ''}`}
            onClick={() => onSelect(issue)}
          >
            <div className="issue-top">
              <span className={`card-dot ${issue.severity === 'hard' ? 'dead' : 'missing'}`} />
              <span className="issue-rule">{RULE_LABEL[issue.rule]}</span>
              <span className="issue-chapter">第 {issue.chapter} 章</span>
            </div>
            <div className="issue-excerpt">{renderExcerpt(issue.excerpt, issue.match)}</div>
            <div className="issue-evidence">{issue.evidence}</div>
            <div className="issue-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(issue);
                }}
              >
                定位原文
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(issue);
                }}
                title="标记后本次不再出现，导出 JSON 会记住这条"
              >
                这是误报
              </button>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
