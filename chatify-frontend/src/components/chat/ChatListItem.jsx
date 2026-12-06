import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { BellOff, Star } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { formatChatTime, lastMessagePreview } from '../../lib/format';

export default function ChatListItem({ chat, active, meId, typingNames }) {
  const isGroup = chat.type === 'group';
  const waiting = chat.type === 'direct' && chat.status === 'pending' && !chat.isRequest;
  const declined = chat.type === 'direct' && chat.status === 'rejected' && !chat.isRequest;

  let preview = lastMessagePreview(chat, meId);
  if (chat.isRequest && !preview) preview = 'wants to message you';

  return (
    <Link
      to={`/chat/${chat.id}`}
      aria-current={active ? 'page' : undefined}
      className={clsx('flex items-center gap-3 rounded-2xl px-3 py-2.5 transition', active ? 'bg-brand-50 dark:bg-brand-500/15' : 'hover:bg-slate-100 dark:hover:bg-slate-800/70')}
    >
      <Avatar name={chat.name} seed={chat.user?.id || chat.id} group={isGroup} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold">
            <span className="truncate">{chat.name}</span>
            {chat.isFavourite && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Favourite" />}
          </p>
          <span className={clsx('shrink-0 text-xs', chat.unreadCount ? 'font-semibold text-brand-600 dark:text-brand-300' : 'text-slate-400')}>{formatChatTime(chat.lastMessageAt)}</span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className={clsx('truncate text-sm', typingNames ? 'font-medium text-brand-600 dark:text-brand-300' : chat.unreadCount ? 'font-medium text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400')}>
            {typingNames ? 'typing…' : chat.isRequest ? <><span className="font-semibold text-amber-600 dark:text-amber-400">Request · </span>{preview}</> : waiting ? <span className="italic">Request sent · {preview}</span> : declined ? <span className="italic text-red-500">Request declined</span> : preview}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            {chat.isMuted && <BellOff className="h-3.5 w-3.5 text-slate-400" aria-label="Muted" />}
            {chat.unreadCount > 0 && (
              <span className={clsx('flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold text-white', chat.isMuted ? 'bg-slate-400' : 'bg-brand-600')}>
                {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
