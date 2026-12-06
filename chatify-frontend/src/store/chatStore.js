import { create } from 'zustand';
import toast from 'react-hot-toast';
import * as chatsApi from '../api/chats';
import * as usersApi from '../api/users';
import { getErrorMessage } from '../api/client';
import { useAuthStore } from './authStore';

const emptyThread = () => ({ items: [], hasMore: false, nextBefore: null, loading: false, loaded: false });
const initial = () => ({
  chats: [],
  pagination: { page: 1, pages: 1, total: 0 },
  section: 'all',
  search: '',
  listLoading: false,
  counts: { unread: 0, requests: 0 },
  activeChatId: null,
  activeChat: null,
  draftUser: null,
  threads: {},
  typing: {}, // chatId -> { userId: true }
  blockedUsers: [],
});

let listRequest = 0;
let refreshTimer = null;
const typingTimers = {};
const me = () => useAuthStore.getState().user;

export const useChatStore = create((set, get) => {
  const patchThread = (chatId, fn) =>
    set((s) => ({ threads: { ...s.threads, [chatId]: fn(s.threads[chatId] || emptyThread()) } }));

  const patchChat = (chatId, patch) =>
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, ...patch } : c)),
      activeChat: s.activeChat?.id === chatId ? { ...s.activeChat, ...patch } : s.activeChat,
    }));

  const updateTemp = (chatId, tempId, patch) =>
    patchThread(chatId, (t) => ({ ...t, items: t.items.map((m) => (m.tempId === tempId ? { ...m, ...patch } : m)) }));

  return {
    ...initial(),

    reset: () => {
      clearTimeout(refreshTimer);
      Object.values(typingTimers).forEach(clearTimeout);
      set(initial());
    },

    // ------------------------------------------------------------ chat list
    setSection: (section) => { set({ section }); get().loadChats(); },
    setSearch: (search) => { set({ search }); get().loadChats(); },

    loadChats: async ({ page = 1, silent = false } = {}) => {
      const reqId = ++listRequest;
      if (!silent && page === 1) set({ listLoading: true });
      try {
        const { section, search } = get();
        const { data } = await chatsApi.list({ section, search: search || undefined, page, limit: 30 });
        if (page === 1 && reqId !== listRequest) return; // a newer request superseded this one
        const { chats, pagination } = data.data;
        set((s) => ({ chats: page === 1 ? chats : [...s.chats, ...chats], pagination, listLoading: false }));
      } catch (err) {
        if (reqId === listRequest) set({ listLoading: false });
        if (!silent) toast.error(getErrorMessage(err));
      }
    },

    loadMoreChats: () => {
      const { pagination, listLoading } = get();
      if (!listLoading && pagination.page < pagination.pages) return get().loadChats({ page: pagination.page + 1, silent: true });
      return undefined;
    },

    loadCounts: async () => {
      try {
        const [unread, requests] = await Promise.all([
          chatsApi.list({ section: 'unread', limit: 1 }),
          chatsApi.list({ section: 'requests', limit: 1 }),
        ]);
        set({ counts: { unread: unread.data.data.pagination.total, requests: requests.data.data.pagination.total } });
      } catch { /* badges are non-critical */ }
    },

    // Debounced refresh used after realtime events and mutations.
    scheduleRefresh: () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        get().loadChats({ silent: true });
        get().loadCounts();
      }, 250);
    },

    // ------------------------------------------------------------ active chat
    openChat: async (chatId) => {
      if (get().activeChatId !== chatId) set({ activeChat: null });
      set({ activeChatId: chatId, draftUser: null });
      try {
        const { data } = await chatsApi.get(chatId);
        if (get().activeChatId !== chatId) return true;
        set({ activeChat: data.data.chat });
      } catch (err) {
        set({ activeChatId: null, activeChat: null });
        toast.error(err?.response?.status === 404 ? 'This chat is not available' : getErrorMessage(err));
        return false;
      }
      await get().loadMessages(chatId);
      if (get().activeChat?.unreadCount > 0) get().markRead(chatId);
      return true;
    },

    refreshActiveChat: async () => {
      const id = get().activeChatId;
      if (!id) return;
      try {
        const { data } = await chatsApi.get(id);
        if (get().activeChatId === id) set({ activeChat: data.data.chat });
      } catch (err) {
        if (err?.response?.status === 404) {
          set({ activeChatId: null, activeChat: null });
          toast('You no longer have access to that chat', { icon: 'ℹ️' });
        }
      }
    },

    closeChat: () => set({ activeChatId: null, activeChat: null, draftUser: null }),

    openDraft: (user) => set({ draftUser: user, activeChatId: null, activeChat: null }),

    // Finds an existing direct chat with a user (also pending requests), so "new chat" never duplicates one.
    findDirectChat: async (user) => {
      try {
        const [all, requests] = await Promise.all([
          chatsApi.list({ section: 'all', search: user.username, limit: 10 }),
          chatsApi.list({ section: 'requests', search: user.username, limit: 10 }),
        ]);
        const found = [...all.data.data.chats, ...requests.data.data.chats].find((c) => c.type === 'direct' && c.user?.id === user.id);
        return found?.id || null;
      } catch { return null; }
    },

    // ------------------------------------------------------------ messages
    loadMessages: async (chatId, { older = false } = {}) => {
      const t = get().threads[chatId] || emptyThread();
      if (t.loading || (older && !t.hasMore)) return;
      patchThread(chatId, (x) => ({ ...x, loading: true }));
      try {
        const { data } = await chatsApi.messages(chatId, { limit: 30, before: older ? t.nextBefore : undefined });
        const { messages, hasMore, nextBefore } = data.data;
        patchThread(chatId, (x) => ({
          ...x,
          items: older ? [...messages, ...x.items] : [...messages, ...x.items.filter((m) => m.tempId)],
          hasMore,
          nextBefore,
          loading: false,
          loaded: true,
        }));
      } catch (err) {
        patchThread(chatId, (x) => ({ ...x, loading: false }));
        toast.error(getErrorMessage(err));
      }
    },

    addMessage: (chatId, message) =>
      set((s) => {
        const t = s.threads[chatId];
        if (!t || !t.loaded || t.items.some((m) => m.id === message.id)) return s;
        return { threads: { ...s.threads, [chatId]: { ...t, items: [...t.items, message] } } };
      }),

    // Sends into an existing chat with an optimistic bubble (progress + retry on failure).
    sendMessage: async ({ text, files = [] }) => {
      const chatId = get().activeChatId;
      const user = me();
      if (!chatId || !user) return false;
      const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const temp = {
        id: tempId,
        tempId,
        chatId,
        sender: { id: user.id, name: user.name, username: user.username },
        type: files.length ? (files.every((f) => f.type.startsWith('image/')) ? 'image' : 'file') : 'text',
        text: text || '',
        attachments: files.map((f) => ({ name: f.name, mimeType: f.type, size: f.size, url: null, localUrl: f.type.startsWith('image/') ? URL.createObjectURL(f) : null })),
        isDeleted: false,
        status: 'sending',
        progress: 0,
        createdAt: new Date().toISOString(),
        _files: files,
      };
      patchThread(chatId, (t) => ({ ...t, loaded: true, items: [...t.items, temp] }));
      return get()._deliver(chatId, temp);
    },

    _deliver: async (chatId, temp) => {
      updateTemp(chatId, temp.tempId, { status: 'sending', progress: 0, error: null });
      try {
        const { data } = await chatsApi.sendToChat(chatId, { text: temp.text, files: temp._files }, (progress) => updateTemp(chatId, temp.tempId, { progress }));
        const { message } = data.data;
        temp.attachments.forEach((a) => a.localUrl && URL.revokeObjectURL(a.localUrl));
        patchThread(chatId, (t) => {
          const withoutTemp = t.items.filter((m) => m.tempId !== temp.tempId);
          // The realtime event may already have delivered the real message.
          return { ...t, items: withoutTemp.some((m) => m.id === message.id) ? withoutTemp : [...withoutTemp, message] };
        });
        get().scheduleRefresh();
        get().refreshActiveChat();
        return true;
      } catch (err) {
        const error = getErrorMessage(err);
        updateTemp(chatId, temp.tempId, { status: 'failed', error });
        toast.error(error);
        return false;
      }
    },

    retryMessage: (chatId, tempId) => {
      const temp = (get().threads[chatId]?.items || []).find((m) => m.tempId === tempId);
      if (temp) get()._deliver(chatId, temp);
    },

    discardMessage: (chatId, tempId) =>
      patchThread(chatId, (t) => ({ ...t, items: t.items.filter((m) => m.tempId !== tempId) })),

    // First message to someone you have no chat with yet. Resolves with the new chat id, throws on failure.
    sendDraft: async ({ text, files = [] }, onProgress) => {
      const { draftUser } = get();
      const { data } = await chatsApi.sendToUser(draftUser.id, { text, files }, onProgress);
      get().scheduleRefresh();
      return data.data.chatId;
    },

    deleteMessage: async (chatId, messageId, forEveryone) => {
      try {
        await chatsApi.deleteMessage(chatId, messageId, forEveryone);
        patchThread(chatId, (t) => ({
          ...t,
          items: forEveryone
            ? t.items.map((m) => (m.id === messageId ? { ...m, isDeleted: true, text: null, attachments: [] } : m))
            : t.items.filter((m) => m.id !== messageId),
        }));
        get().scheduleRefresh();
      } catch (err) { toast.error(getErrorMessage(err)); }
    },

    // ------------------------------------------------------------ chat actions
    markRead: async (chatId) => {
      try {
        await chatsApi.markRead(chatId);
        patchChat(chatId, { unreadCount: 0 });
        get().scheduleRefresh();
      } catch { /* ignore */ }
    },

    setPreference: async (chatId, prefs) => {
      const previous = get().activeChat;
      patchChat(chatId, prefs); // optimistic
      try {
        await chatsApi.preferences(chatId, prefs);
        get().scheduleRefresh();
      } catch (err) {
        if (previous) patchChat(chatId, Object.fromEntries(Object.keys(prefs).map((k) => [k, previous[k]])));
        toast.error(getErrorMessage(err));
      }
    },

    clearChat: async (chatId) => {
      try {
        await chatsApi.clear(chatId);
        patchThread(chatId, () => ({ ...emptyThread(), loaded: true }));
        patchChat(chatId, { lastMessage: null, unreadCount: 0 });
        get().scheduleRefresh();
        toast.success('Chat cleared');
      } catch (err) { toast.error(getErrorMessage(err)); }
    },

    deleteChat: async (chatId) => {
      try {
        await chatsApi.remove(chatId);
        set((s) => ({ chats: s.chats.filter((c) => c.id !== chatId), activeChatId: null, activeChat: null, threads: { ...s.threads, [chatId]: undefined } }));
        get().scheduleRefresh();
        toast.success('Chat deleted');
        return true;
      } catch (err) { toast.error(getErrorMessage(err)); return false; }
    },

    respondToRequest: async (chatId, accept) => {
      try {
        if (accept) await chatsApi.accept(chatId); else await chatsApi.reject(chatId);
        if (accept) { await get().refreshActiveChat(); toast.success('Request accepted'); }
        else { set({ activeChatId: null, activeChat: null }); toast('Request declined', { icon: '🚫' }); }
        get().scheduleRefresh();
        return true;
      } catch (err) { toast.error(getErrorMessage(err)); return false; }
    },

    // ------------------------------------------------------------ groups
    createGroup: async (payload) => {
      const { data } = await chatsApi.createGroup(payload);
      get().scheduleRefresh();
      return data.data.chat;
    },

    renameGroup: async (chatId, name) => {
      const { data } = await chatsApi.renameGroup(chatId, name);
      set({ activeChat: data.data.chat });
      get().scheduleRefresh();
    },

    addMembers: async (chatId, memberIds) => {
      const { data } = await chatsApi.addMembers(chatId, memberIds);
      set({ activeChat: data.data.chat });
      get().scheduleRefresh();
    },

    removeMember: async (chatId, userId) => {
      await chatsApi.removeMember(chatId, userId);
      await get().refreshActiveChat();
      get().scheduleRefresh();
    },

    leaveGroup: async (chatId) => {
      await chatsApi.leave(chatId);
      set({ activeChatId: null, activeChat: null });
      get().scheduleRefresh();
    },

    // ------------------------------------------------------------ blocking
    loadBlocked: async () => {
      try {
        const { data } = await usersApi.blocked();
        set({ blockedUsers: data.data.users });
      } catch { /* ignore */ }
    },

    blockUser: async (user) => {
      try {
        await usersApi.block(user.id);
        set((s) => ({ blockedUsers: s.blockedUsers.some((u) => u.id === user.id) ? s.blockedUsers : [...s.blockedUsers, { id: user.id, name: user.name, username: user.username }] }));
        toast.success(`${user.name} blocked`);
        return true;
      } catch (err) { toast.error(getErrorMessage(err)); return false; }
    },

    unblockUser: async (userId) => {
      try {
        await usersApi.unblock(userId);
        set((s) => ({ blockedUsers: s.blockedUsers.filter((u) => u.id !== userId) }));
        toast.success('User unblocked');
        return true;
      } catch (err) { toast.error(getErrorMessage(err)); return false; }
    },

    // ------------------------------------------------------------ realtime handlers
    handleIncoming: ({ chatId, message }) => {
      const user = me();
      get().addMessage(chatId, message);
      const isMine = message.sender?.id === user?.id;
      const isActive = get().activeChatId === chatId;

      if (isActive && !isMine && document.visibilityState === 'visible') get().markRead(chatId);
      if (!isMine && !(isActive && document.visibilityState === 'visible')) {
        const known = get().chats.find((c) => c.id === chatId);
        if (!known?.isMuted) {
          const preview = message.text || (message.type === 'image' ? '📷 Photo' : '📎 File');
          toast(`${message.sender.name}: ${preview.slice(0, 60)}`, { icon: '💬', id: `msg-${chatId}` });
        }
      }
      if (isActive) get().refreshActiveChat();
      get().scheduleRefresh();
    },

    handleAccepted: () => { get().refreshActiveChat(); get().scheduleRefresh(); },
    handleChatUpdated: () => { get().refreshActiveChat(); get().scheduleRefresh(); },
    handleRead: ({ userId }) => { if (userId === me()?.id) get().scheduleRefresh(); },

    handleDeleted: ({ chatId, messageId }) => {
      patchThread(chatId, (t) => ({ ...t, items: t.items.map((m) => (m.id === messageId ? { ...m, isDeleted: true, text: null, attachments: [] } : m)) }));
      get().scheduleRefresh();
    },

    handleTyping: ({ chatId, userId, isTyping }) => {
      const key = `${chatId}:${userId}`;
      clearTimeout(typingTimers[key]);
      set((s) => {
        const users = { ...(s.typing[chatId] || {}) };
        if (isTyping) users[userId] = true; else delete users[userId];
        return { typing: { ...s.typing, [chatId]: users } };
      });
      if (isTyping) {
        typingTimers[key] = setTimeout(() => get().handleTyping({ chatId, userId, isTyping: false }), 4000);
      }
    },
  };
});

if (typeof window !== 'undefined') {
  window.addEventListener('auth:cleared', () => useChatStore.getState().reset());
}
