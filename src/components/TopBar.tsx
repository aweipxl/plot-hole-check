import { IconCheck, IconDownload, IconLogo, IconScan, IconUpload } from './icons';
import { formatChars } from '../utils/file';

interface Props {
  chapterCount: number;
  charCount: number;
  cardCount: number;
  issueCount: number;
  hasProject: boolean;
  checking: boolean;
  onImport: () => void;
  onExport: () => void;
  onCheck: () => void;
  onReset: () => void;
}

export function TopBar({
  chapterCount,
  charCount,
  cardCount,
  issueCount,
  hasProject,
  checking,
  onImport,
  onExport,
  onCheck,
  onReset,
}: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">
          <IconLogo size={17} />
        </div>
        <div>
          <div className="brand-name">
            伏笔查
            <span className="brand-sub">plot-hole-check</span>
          </div>
        </div>
      </div>

      {hasProject && (
        <div className="stats">
          <div className="stat">
            <span className="stat-num">{chapterCount}</span>
            <span className="stat-label">章</span>
          </div>
          <div className="stat">
            <span className="stat-num">{formatChars(charCount)}</span>
            <span className="stat-label">正文</span>
          </div>
          <div className="stat">
            <span className="stat-num">{cardCount}</span>
            <span className="stat-label">张卡片</span>
          </div>
          <div className="stat">
            <span className="stat-num" style={{ color: issueCount > 0 ? '#F0B7A9' : '#8FD1AE' }}>
              {issueCount}
            </span>
            <span className="stat-label">条疑似问题</span>
          </div>
        </div>
      )}

      <div className="topbar-actions">
        <button className="btn btn-on-dark btn-sm" onClick={onImport} title="导入草稿或卡片">
          <IconUpload size={14} />
          导入
        </button>
        {hasProject && (
          <>
            <button className="btn btn-on-dark btn-sm" onClick={onExport} title="导出项目 JSON">
              <IconDownload size={14} />
              导出
            </button>
            <button className="btn btn-on-dark btn-sm" onClick={onReset} title="清空当前项目">
              重置
            </button>
            <button className="btn btn-gold btn-sm" onClick={onCheck} disabled={checking}>
              {checking ? <IconScan size={14} /> : <IconCheck size={14} />}
              {checking ? '检查中' : '开始检查'}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
