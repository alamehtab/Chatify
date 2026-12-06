import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { File as FileIcon, Paperclip, SendHorizontal, Smile, X } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import EmojiPicker from './EmojiPicker';
import { ALLOWED_MIME, LIMITS } from '../../lib/config';
import { formatBytes } from '../../lib/format';

const Composer = forwardRef(function Composer({ onSend, onTyping, disabled, placeholder = 'Type a message' }, ref) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [emoji, setEmoji] = useState(false);
  const [sending, setSending] = useState(false);
  const textarea = useRef(null);
  const fileInput = useRef(null);
  const lastTyping = useRef(0);

  const previews = useMemo(() => files.map((f) => ({ file: f, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : null })), [files]);
  useEffect(() => () => previews.forEach((p) => p.url && URL.revokeObjectURL(p.url)), [previews]);

  // Auto-grow the textarea up to ~6 lines.
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const addFiles = useCallback((incoming) => {
    const list = Array.from(incoming || []);
    if (!list.length) return;
    setFiles((current) => {
      const next = [...current];
      for (const f of list) {
        if (next.length >= LIMITS.maxFiles) { toast.error(`You can attach up to ${LIMITS.maxFiles} files per message`); break; }
        if (!ALLOWED_MIME.includes(f.type)) { toast.error(`“${f.name}” is not a supported file type`); continue; }
        if (f.size > LIMITS.maxFileMb * 1024 * 1024) { toast.error(`“${f.name}” is larger than ${LIMITS.maxFileMb} MB`); continue; }
        if (f.size === 0) { toast.error(`“${f.name}” is empty`); continue; }
        next.push(f);
      }
      return next;
    });
    textarea.current?.focus();
  }, []);

  useImperativeHandle(ref, () => ({ addFiles, focus: () => textarea.current?.focus() }), [addFiles]);

  const stopTyping = () => { if (lastTyping.current) { lastTyping.current = 0; onTyping?.(false); } };

  const handleChange = (e) => {
    setText(e.target.value);
    const now = Date.now();
    if (e.target.value && now - lastTyping.current > 2500) { lastTyping.current = now; onTyping?.(true); }
    if (!e.target.value) stopTyping();
  };

  const canSend = (text.trim() || files.length) && !disabled && !sending;

  const submit = async () => {
    if (!canSend) return;
    const payload = { text: text.trim(), files };
    setText(''); setFiles([]); setEmoji(false); stopTyping();
    setSending(true);
    try {
      const ok = await onSend(payload);
      if (ok === false) { setText((t) => t || payload.text); setFiles((f) => (f.length ? f : payload.files)); } // restore so nothing is lost
    } finally { setSending(false); textarea.current?.focus(); }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };

  const onPaste = (e) => {
    const pasted = Array.from(e.clipboardData?.files || []);
    if (pasted.length) { e.preventDefault(); addFiles(pasted); }
  };

  return (
    <div className="border-t border-slate-200 bg-white px-3 pb-3 pt-2 dark:border-slate-800 dark:bg-slate-900 sm:px-4">
      {previews.length > 0 && (
        <ul className="scroll-thin mb-2 flex gap-2 overflow-x-auto pb-1" aria-label="Attachments">
          {previews.map(({ file, url }, i) => (
            <li key={`${file.name}-${i}`} className="relative shrink-0">
              {url
                ? <img src={url} alt={file.name} className="h-16 w-16 rounded-xl object-cover" />
                : <div className="flex h-16 w-40 items-center gap-2 rounded-xl bg-slate-100 px-2.5 dark:bg-slate-800"><FileIcon className="h-5 w-5 shrink-0 text-slate-500" /><div className="min-w-0"><p className="truncate text-xs font-medium">{file.name}</p><p className="text-[11px] text-slate-500">{formatBytes(file.size)}</p></div></div>}
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((f) => f.filter((_, idx) => idx !== i))}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-white shadow hover:bg-red-600"><X className="h-3 w-3" /></button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative flex items-end gap-1.5">
        {emoji && <EmojiPicker onClose={() => setEmoji(false)} onPick={(e) => { setText((t) => t + e); textarea.current?.focus(); }} />}
        <button type="button" data-emoji-toggle aria-label="Emoji" disabled={disabled} onClick={() => setEmoji((v) => !v)} className="mb-0.5 rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"><Smile className="h-5 w-5" /></button>
        <button type="button" aria-label="Attach files" disabled={disabled} onClick={() => fileInput.current?.click()} className="mb-0.5 rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"><Paperclip className="h-5 w-5" /></button>
        <input ref={fileInput} type="file" multiple hidden accept={ALLOWED_MIME.join(',')} data-testid="file-input" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />

        <textarea
          ref={textarea} rows={1} value={text} disabled={disabled} maxLength={LIMITS.messageLength}
          onChange={handleChange} onKeyDown={onKeyDown} onPaste={onPaste} onBlur={stopTyping}
          placeholder={placeholder} aria-label="Message"
          className="scroll-thin max-h-36 min-h-[44px] flex-1 resize-none rounded-2xl border-0 bg-slate-100 px-4 py-2.5 text-[15px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50 dark:bg-slate-800"
        />

        <button type="button" onClick={submit} disabled={!canSend} aria-label="Send message"
          className={clsx('mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition', canSend ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30 hover:bg-brand-700' : 'bg-slate-200 text-slate-400 dark:bg-slate-800')}>
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
});

export default Composer;
