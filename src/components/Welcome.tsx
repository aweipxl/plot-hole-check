import { IconShield, IconUpload } from './icons';

interface Props {
  dragging: boolean;
  onPickFiles: () => void;
  onSample: () => void;
  loading: boolean;
}

export function Welcome({ dragging, onPickFiles, onSample, loading }: Props) {
  return (
    <div className="welcome">
      <h1 className="welcome-title">帮长篇作者查出人物、时间线、伏笔的自相矛盾</h1>
      <p className="welcome-desc">
        写到四十万字，你记不住第 12 章死掉的人在第 87 章又出场了；断更半年回来，你记不住第 3 章埋的那句话到底收了没有。
        <br />
        <strong>拖进草稿，点一次检查，拿到一份带章号和原文出处的清单。</strong>
      </p>

      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onClick={onPickFiles}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onPickFiles();
        }}
      >
        <div className="dropzone-icon">
          <IconUpload size={21} />
        </div>
        <div className="dropzone-title">{dragging ? '松手即可导入' : '把草稿拖到这里'}</div>
        <div className="dropzone-hint">
          支持 .txt / .md，单文件或整个文件夹
          <br />
          草稿里如果混着卡片文件（frontmatter 开头），会自动分开识别
        </div>
      </div>

      <div className="dropzone-or">或者</div>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
        <button className="btn btn-primary" onClick={onPickFiles} disabled={loading}>
          选择文件
        </button>
        <button className="btn btn-ghost" onClick={onSample} disabled={loading}>
          载入示例，先看效果
        </button>
      </div>

      <div className="steps">
        <div className="step">
          <div className="step-num">01</div>
          <div className="step-title">导入草稿</div>
          <div className="step-desc">自动切章，识别「第 N 章」「Chapter N」「# 标题」等多种写法。</div>
        </div>
        <div className="step">
          <div className="step-num">02</div>
          <div className="step-title">建三类卡片</div>
          <div className="step-desc">人物、伏笔、时间线。可以先点「从正文找人名」，勾选即建卡。</div>
        </div>
        <div className="step">
          <div className="step-num">03</div>
          <div className="step-title">检查并处置</div>
          <div className="step-desc">每条问题带章号与原文，点进去定位，误报一键标掉。</div>
        </div>
      </div>

      <div className="privacy-note">
        <IconShield size={16} />
        <div>
          <strong>草稿与设定只存本机。</strong>所有解析在你的浏览器里完成，全程零网络请求，不上传、不统计、不生成正文。
          本工具输出的是疑似问题，最终判断权在作者。
        </div>
      </div>
    </div>
  );
}
