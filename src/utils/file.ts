// 文件读取与拖拽收集。全部在浏览器内完成，不产生任何网络请求。

export async function readFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('gbk', { fatal: false }).decode(buf);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

const DRAFT_EXT = /\.(txt|md|markdown|text)$/i;

export function isDraftFile(name: string): boolean {
  return DRAFT_EXT.test(name);
}

async function walkEntry(entry: FileSystemEntry, out: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => {
      (entry as FileSystemFileEntry).file(resolve, reject);
    });
    out.push(file);
    return;
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const readBatch = () =>
      new Promise<FileSystemEntry[]>((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });
    let batch = await readBatch();
    while (batch.length > 0) {
      for (const child of batch) {
        await walkEntry(child, out);
      }
      batch = await readBatch();
    }
  }
}

export async function collectFiles(dt: DataTransfer): Promise<File[]> {
  const out: File[] = [];
  const entries: FileSystemEntry[] = [];
  if (dt.items && dt.items.length > 0) {
    for (const item of Array.from(dt.items)) {
      const entry = item.webkitGetAsEntry?.();
      if (entry) entries.push(entry);
    }
  }
  if (entries.length > 0) {
    for (const entry of entries) {
      await walkEntry(entry, out);
    }
    if (out.length > 0) return out;
  }
  return Array.from(dt.files ?? []);
}

export function formatChars(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)} 万字`;
  return `${n.toLocaleString('zh-CN')} 字`;
}
