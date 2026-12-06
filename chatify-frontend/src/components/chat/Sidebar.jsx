import { useEffect, useState } from 'react';
import { Link, useMatch, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { LogOut, MessageSquarePlus, Search, Settings, Users, Inbox, X, MessagesSquare } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Logo from '../ui/Logo';
import Spinner from '../ui/Spinner';
import EmptyState from '../ui/EmptyState';
import ThemeToggle from '../ui/ThemeToggle';
import ConfirmDialog from '../ui/ConfirmDialog';
import ChatListItem from './ChatListItem';
import NewChatModal from './NewChatModal';
import NewGroupModal from './NewGroupModal';
import { SECTIONS } from '../../lib/config';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { useDebounce } from '../../hooks/useDebounce';

const EMPTY = {
  all: { icon: MessagesSquare, title: 'No conversations yet', text: 'Start a new chat by searching for someone’s username.' },
  unread: { icon: Inbox, title: 'All caught up', text: 'You have no unread chats.' },
  favourites: { icon: MessagesSquare, title: 'No favourites', text: 'Star a chat from its menu to pin it here.' },
  groups: { icon: Users, title: 'No groups', text: 'Create a group to chat with several people at once.' },
  muted: { icon: MessagesSquare, title: 'Nothing muted', text: 'Chats you mute will show up here.' },
  requests: { icon: Inbox, title: 'No message requests', text: 'Messages from people you have not chatted with appear here until you accept.' },
};

export default function Sidebar({ className }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const chats = useChatStore((s) => s.chats);
  const section = useChatStore((s) => s.section);
  const listLoading = useChatStore((s) => s.listLoading);
  const counts = useChatStore((s) => s.counts);
  const pagination = useChatStore((s) => s.pagination);
  const typing = useChatStore((s) => s.typing);
  const setSection = useChatStore((s) => s.setSection);
  const setSearch = useChatStore((s) => s.setSearch);
  const loadMoreChats = useChatStore((s) => s.loadMoreChats);
  const match = useMatch('/chat/:chatId');
  const activeId = match?.params.chatId;

  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim(), 300);
  const [newChat, setNewChat] = useState(false);
  const [newGroup, setNewGroup] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => { setSearch(debounced); }, [debounced, setSearch]);

  const badge = { unread: counts.unread, requests: counts.requests };

  return (
    <aside className={clsx('flex h-full w-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:w-[380px] md:shrink-0', className)}>
      <header className="flex items-center justify-between px-4 pb-2 pt-4">
        <Logo />
        <div className="flex items-center gap-0.5">
          <button type="button" aria-label="New chat" title="New chat" onClick={() => setNewChat(true)} className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-brand-600 dark:text-slate-400 dark:hover:bg-slate-800"><MessageSquarePlus className="h-5 w-5" /></button>
          <button type="button" aria-label="New group" title="New group" onClick={() => setNewGroup(true)} className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-brand-600 dark:text-slate-400 dark:hover:bg-slate-800"><Users className="h-5 w-5" /></button>
          <ThemeToggle />
        </div>
      </header>

      <div className="px-4 pb-2 pt-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} maxLength={50} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" aria-label="Search chats"
            className="h-10 w-full rounded-xl border-0 bg-slate-100 pl-9 pr-9 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:bg-slate-800" />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>}
        </div>
      </div>

      <nav aria-label="Chat sections" className="scroll-thin flex gap-1.5 overflow-x-auto px-4 pb-3 pt-1">
        {SECTIONS.map((s) => (
          <button key={s.key} type="button" onClick={() => setSection(s.key)} aria-pressed={section === s.key}
            className={clsx('flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition',
              section === s.key ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700')}>
            {s.label}
            {badge[s.key] > 0 && <span className={clsx('flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold', section === s.key ? 'bg-white/25 text-white' : 'bg-brand-600 text-white')}>{badge[s.key]}</span>}
          </button>
        ))}
      </nav>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-2" data-testid="chat-list">
        {listLoading && !chats.length ? <Spinner className="py-10" /> : chats.length === 0 ? (
          debounced
            ? <EmptyState icon={Search} title="No matching chats" text={`Nothing found for “${debounced}”.`} />
            : <EmptyState {...EMPTY[section]} action={section === 'all' ? <button type="button" onClick={() => setNewChat(true)} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Start a chat</button> : null} />
        ) : (
          <ul className="space-y-0.5">
            {chats.map((chat) => (
              <li key={chat.id}>
                <ChatListItem chat={chat} active={chat.id === activeId} meId={user.id} typingNames={Object.keys(typing[chat.id] || {}).length > 0} />
              </li>
            ))}
          </ul>
        )}
        {pagination.page < pagination.pages && (
          <button type="button" onClick={loadMoreChats} className="my-2 w-full rounded-xl py-2 text-sm font-medium text-brand-600 hover:bg-slate-100 dark:text-brand-300 dark:hover:bg-slate-800">Load more</button>
        )}
      </div>

      <footer className="flex items-center gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
        <Link to="/settings" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Open settings">
          <Avatar name={user.name} seed={user.id} size="sm" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-slate-500">@{user.username}</p></div>
        </Link>
        <Link to="/settings" aria-label="Settings" title="Settings" className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"><Settings className="h-5 w-5" /></Link>
        <button type="button" aria-label="Log out" title="Log out" onClick={() => setConfirmLogout(true)} className="rounded-xl p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/10"><LogOut className="h-5 w-5" /></button>
      </footer>

      <NewChatModal open={newChat} onClose={() => setNewChat(false)} />
      <NewGroupModal open={newGroup} onClose={() => setNewGroup(false)} />
      <ConfirmDialog open={confirmLogout} title="Log out" message="Are you sure you want to log out of this device?" confirmLabel="Log out" onClose={() => setConfirmLogout(false)} onConfirm={async () => { await logout(); navigate('/login', { replace: true }); }} />
    </aside>
  );
}
