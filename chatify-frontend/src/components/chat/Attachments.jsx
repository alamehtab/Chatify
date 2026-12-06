import { useState } from 'react';
import clsx from 'clsx';
import { Download, File as FileIcon, FileArchive, FileAudio, FileText, FileVideo, ImageOff, Loader2 } from 'lucide-react';
import { downloadAttachment, useBlobUrl } from '../../hooks/useBlobUrl';
import { formatBytes } from '../../lib/format';
import toast from 'react-hot-toast';

export function ImageAttachment({ attachment, onOpen }) {
  const { src, error } = useBlobUrl(attachment.url);
  const display = attachment.localUrl || src;

  if (error) {
    return <div className="flex h-32 w-52 flex-col items-center justify-center gap-1 rounded-xl bg-slate-200/70 text-xs text-slate-500 dark:bg-slate-700/50"><ImageOff className="h-5 w-5" />Image unavailable</div>;
  }
  return (
    <button type="button" onClick={() => display && onOpen?.(attachment, display)} aria-label={`Open image ${attachment.name}`}
      className="block overflow-hidden rounded-xl bg-slate-200/60 dark:bg-slate-700/40">
      {display
        ? <img src={display} alt={attachment.name} className="max-h-72 w-full max-w-[18rem] object-cover" loading="lazy" />
        : <div className="flex h-40 w-56 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>}
    </button>
  );
}

function iconFor(mime = '') {
  if (mime.startsWith('audio/')) return FileAudio;
  if (mime.startsWith('video/')) return FileVideo;
  if (mime === 'application/zip') return FileArchive;
  if (mime.includes('pdf') || mime.startsWith('text/') || mime.includes('word') || mime.includes('sheet') || mime.includes('presentation')) return FileText;
  return FileIcon;
}

export function FileAttachment({ attachment, mine }) {
  const [busy, setBusy] = useState(false);
  const Icon = iconFor(attachment.mimeType);

  const download = async () => {
    if (!attachment.url) return;
    setBusy(true);
    try { await downloadAttachment(attachment); } catch { toast.error('Could not download the file'); } finally { setBusy(false); }
  };

  return (
    <div className={clsx('flex w-60 items-center gap-3 rounded-xl p-2.5', mine ? 'bg-white/15' : 'bg-slate-100 dark:bg-slate-700/60')}>
      <div className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', mine ? 'bg-white/20' : 'bg-white dark:bg-slate-800')}><Icon className="h-5 w-5" /></div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={attachment.name}>{attachment.name}</p>
        <p className={clsx('text-xs', mine ? 'text-white/70' : 'text-slate-500')}>{formatBytes(attachment.size)}</p>
      </div>
      {attachment.url && (
        <button type="button" onClick={download} disabled={busy} aria-label={`Download ${attachment.name}`}
          className={clsx('rounded-lg p-2 transition', mine ? 'hover:bg-white/20' : 'hover:bg-white dark:hover:bg-slate-800')}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
