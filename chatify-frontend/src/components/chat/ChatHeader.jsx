import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Ban, BellOff, Bell, Brush, Info, LogOut, MoreVertical, ShieldCheck, Star, StarOff, Trash2 } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Menu from '../ui/Menu';
import { formatLastSeen } from '../../lib/format';

export default function ChatHeader({ chat, draftUser, typingText, isBlocked, onInfo, onAction }) {
  const navigate = useNavigate();
  const isGroup = chat?.type === 'group';
  const name = chat?.name || draftUser?.name;
  const username = chat?.user?.username || draftUser?.username;

  let subtitle = '';
  if (typingText) subtitle = typingText;
  else if (isGroup) subtitle = `${chat.membersCount} members`;
  else if (chat?.status === 'pending' && chat.isRequest) subtitle = 'Message request';
  else if (chat?.user?.lastSeen) subtitle = formatLastSeen(chat.user.lastSeen);
  else subtitle = username ? `@${username}` : '';

  const items = chat ? [
    { label: 'Group info', icon: Info, hidden: !isGroup, onClick: onInfo },
    { label: chat.isFavourite ? 'Remove from favourites' : 'Add to favourites', icon: chat.isFavourite ? StarOff : Star, onClick: () => onAction('favourite') },
    { label: chat.isMuted ? 'Unmute notifications' : 'Mute notifications', icon: chat.isMuted ? Bell : BellOff, onClick: () => onAction('mute') },
    { label: 'Clear chat', icon: Brush, onClick: () => onAction('clear') },
    { label: 'Delete chat', icon: Trash2, danger: true, onClick: () => onAction('delete') },
    { label: isBlocked ? 'Unblock user' : 'Block user', icon: isBlocked ? ShieldCheck : Ban, danger: !isBlocked, hidden: isGroup, onClick: () => onAction(isBlocked ? 'unblock' : 'block') },
    { label: 'Leave group', icon: LogOut, danger: true, hidden: !isGroup, onClick: () => onAction('leave') },
  ] : [];

  return (
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:px-4">
      <button type="button" aria-label="Back to chats" onClick={() => navigate('/')} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"><ArrowLeft className="h-5 w-5" /></button>
      <button type="button" onClick={isGroup ? onInfo : undefined} className="flex min-w-0 flex-1 items-center gap-3 text-left" disabled={!isGroup}>
        <Avatar name={name} seed={chat?.user?.id || draftUser?.id || chat?.id} group={isGroup} />
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold leading-tight">{name}</h1>
          <p className={typingText ? 'truncate text-xs font-medium text-brand-600 dark:text-brand-300' : 'truncate text-xs text-slate-500 dark:text-slate-400'} aria-live="polite">{subtitle}</p>
        </div>
      </button>
      {chat?.isFavourite && <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-label="Favourite" />}
      {chat?.isMuted && <BellOff className="h-4 w-4 text-slate-400" aria-label="Muted" />}
      {chat && <Menu label="Chat options" items={items} trigger={<span className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"><MoreVertical className="h-5 w-5" /></span>} />}
    </header>
  );
}
