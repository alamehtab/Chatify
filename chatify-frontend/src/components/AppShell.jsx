import { useEffect } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import clsx from 'clsx';
import Sidebar from './chat/Sidebar';
import { useRealtime } from '../hooks/useRealtime';
import { useChatStore } from '../store/chatStore';

// Two-pane layout. On phones only one pane is visible at a time (list or conversation).
export default function AppShell() {
  useRealtime();
  const hasActive = !!useMatch('/chat/*');

  useEffect(() => {
    const s = useChatStore.getState();
    s.loadChats();
    s.loadCounts();
    s.loadBlocked();
  }, []);

  return (
    <div className="flex h-screen-safe overflow-hidden bg-white dark:bg-slate-950">
      <Sidebar className={clsx(hasActive && 'hidden md:flex')} />
      <main className={clsx('min-w-0 flex-1 flex-col', hasActive ? 'flex' : 'hidden md:flex')}><Outlet /></main>
    </div>
  );
}
