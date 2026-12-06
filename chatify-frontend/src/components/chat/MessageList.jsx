import { useEffect, useLayoutEffect, useRef } from 'react';
import { ArrowDown } from 'lucide-react';
import { useState } from 'react';
import MessageBubble from './MessageBubble';
import Spinner from '../ui/Spinner';
import { dayKey, formatDayLabel } from '../../lib/format';

export default function MessageList({ thread, meId, isGroup, onLoadOlder, onDelete, onRetry, onDiscard, onOpenImage, emptyHint }) {
  const scroller = useRef(null);
  const content = useRef(null);
  const stick = useRef(true);
  const restore = useRef(0);
  const [away, setAway] = useState(false);
  const items = thread?.items || [];
  const last = items[items.length - 1];

  const toBottom = (smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  const onScroll = () => {
    const el = scroller.current;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stick.current = nearBottom;
    setAway(!nearBottom);
    if (el.scrollTop < 100 && thread?.hasMore && !thread.loading) { restore.current = el.scrollHeight; onLoadOlder(); }
  };

  // Keep the scroll position when older messages are prepended; otherwise follow new messages.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (restore.current) { el.scrollTop = el.scrollHeight - restore.current; restore.current = 0; }
    else if (stick.current || last?.sender?.id === meId) toBottom();
  }, [items.length, last?.id, meId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Images load after layout: keep the bottom pinned while content grows.
  useEffect(() => {
    if (!content.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { if (stick.current && !restore.current) toBottom(); });
    ro.observe(content.current);
    return () => ro.disconnect();
  }, [thread?.loaded]);

  if (!thread || (!thread.loaded && thread.loading)) return <div className="flex flex-1 items-center justify-center"><Spinner label="Loading messages…" /></div>;

  let prevDay = null;
  let prevSender = null;

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={onScroll} className="scroll-thin chat-bg h-full overflow-y-auto px-3 py-4 sm:px-6" data-testid="message-list">
        <div ref={content} className="mx-auto flex max-w-3xl flex-col gap-1.5">
          {thread.loading && thread.loaded && <Spinner className="py-2" />}
          {thread.hasMore && !thread.loading && <button type="button" onClick={() => { restore.current = scroller.current.scrollHeight; onLoadOlder(); }} className="mx-auto rounded-full bg-white/80 px-4 py-1 text-xs font-medium text-slate-500 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-300">Load older messages</button>}
          {items.length === 0 && <div className="mx-auto mt-10 max-w-xs rounded-2xl bg-white/80 p-4 text-center text-sm text-slate-500 shadow-sm dark:bg-slate-800/80 dark:text-slate-300">{emptyHint || 'No messages yet. Say hello 👋'}</div>}

          {items.map((m) => {
            const day = dayKey(m.createdAt);
            const showDay = day !== prevDay;
            const showSender = isGroup && (showDay || prevSender !== m.sender.id);
            prevDay = day;
            prevSender = m.sender.id;
            return (
              <div key={m.id} className="flex flex-col gap-1.5">
                {showDay && <div className="my-2 flex justify-center"><span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-300">{formatDayLabel(m.createdAt)}</span></div>}
                <MessageBubble message={m} mine={m.sender.id === meId} showSender={showSender} onDelete={onDelete} onRetry={onRetry} onDiscard={onDiscard} onOpenImage={onOpenImage} />
              </div>
            );
          })}
        </div>
      </div>
      {away && (
        <button type="button" onClick={() => toBottom(true)} aria-label="Scroll to latest message" className="absolute bottom-4 right-5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-lg ring-1 ring-slate-200 hover:text-brand-600 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"><ArrowDown className="h-5 w-5" /></button>
      )}
    </div>
  );
}
