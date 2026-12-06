import { useEffect, useRef } from 'react';

const EMOJIS = ['😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😢', '😭', '😡', '👍', '👎', '👏', '🙏', '💪', '🙌', '🎉', '🔥', '❤️', '💔', '✨', '⭐', '✅', '❌', '👀', '🤝', '🥳', '😴', '🤗', '😅', '🙄', '😬', '🤯', '💯', '🚀', '☕', '🍕', '🎵'];

export default function EmojiPicker({ onPick, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && !e.target.closest('[data-emoji-toggle]') && onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return (
    <div ref={ref} role="dialog" aria-label="Emoji picker" className="absolute bottom-14 left-0 z-30 grid w-72 animate-pop-in grid-cols-8 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      {EMOJIS.map((e) => (
        <button key={e} type="button" onClick={() => onPick(e)} className="flex h-8 w-8 items-center justify-center rounded-lg text-xl transition hover:bg-slate-100 dark:hover:bg-slate-800">{e}</button>
      ))}
    </div>
  );
}
