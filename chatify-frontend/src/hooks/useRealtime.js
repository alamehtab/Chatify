import { useEffect } from 'react';
import { connectSocket } from '../lib/socket';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';

// Connects the socket while logged in and routes server events into the chat store.
export function useRealtime() {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (status !== 'authed') return undefined;
    const socket = connectSocket();
    const store = () => useChatStore.getState();

    const handlers = {
      'message:new': (p) => store().handleIncoming(p),
      'message:deleted': (p) => store().handleDeleted(p),
      'chat:accepted': (p) => store().handleAccepted(p),
      'chat:updated': (p) => store().handleChatUpdated(p),
      'messages:read': (p) => store().handleRead(p),
      typing: (p) => store().handleTyping(p),
    };
    Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));

    // After a reconnect, catch up on anything missed while offline.
    const onConnect = () => {
      const { activeChatId } = store();
      store().scheduleRefresh();
      if (activeChatId) store().loadMessages(activeChatId);
    };
    socket.on('connect', onConnect);

    // Returning to the tab marks the open chat as read.
    const onVisible = () => {
      const { activeChatId, activeChat } = store();
      if (document.visibilityState === 'visible' && activeChatId && activeChat?.unreadCount > 0) store().markRead(activeChatId);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
      socket.off('connect', onConnect);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [status]);
}
