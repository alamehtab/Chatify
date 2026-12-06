import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock('../api/chats');
vi.mock('../api/users');

import * as chatsApi from '../api/chats';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';

const me = { id: 'me', name: 'Me', username: 'me' };
const msg = (id, extra = {}) => ({ id, chatId: 'c1', sender: { id: 'other', name: 'Other', username: 'other' }, type: 'text', text: id, attachments: [], isDeleted: false, createdAt: new Date().toISOString(), ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: me, status: 'authed' });
  useChatStore.getState().reset();
  useChatStore.setState({ activeChatId: 'c1', activeChat: { id: 'c1', type: 'direct', unreadCount: 0 }, threads: { c1: { items: [], hasMore: false, nextBefore: null, loading: false, loaded: true } } });
});

describe('chat store', () => {
  it('optimistically adds a bubble and replaces it with the server message', async () => {
    chatsApi.sendToChat.mockResolvedValue({ data: { data: { chatId: 'c1', message: msg('real', { sender: me, text: 'yo' }) } } });
    chatsApi.get.mockResolvedValue({ data: { data: { chat: { id: 'c1' } } } });
    chatsApi.list.mockResolvedValue({ data: { data: { chats: [], pagination: { page: 1, pages: 1, total: 0 } } } });

    const p = useChatStore.getState().sendMessage({ text: 'yo' });
    expect(useChatStore.getState().threads.c1.items[0]).toMatchObject({ status: 'sending', text: 'yo' });
    expect(await p).toBe(true);
    const items = useChatStore.getState().threads.c1.items;
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('real');
    expect(items[0].tempId).toBeUndefined();
  });

  it('does not duplicate when the realtime event arrives before the HTTP response', async () => {
    let resolve;
    chatsApi.sendToChat.mockReturnValue(new Promise((r) => { resolve = r; }));
    chatsApi.get.mockResolvedValue({ data: { data: { chat: { id: 'c1' } } } });
    chatsApi.list.mockResolvedValue({ data: { data: { chats: [], pagination: { page: 1, pages: 1, total: 0 } } } });
    const p = useChatStore.getState().sendMessage({ text: 'yo' });
    const real = msg('real', { sender: me, text: 'yo' });
    useChatStore.getState().addMessage('c1', real); // socket event first
    resolve({ data: { data: { chatId: 'c1', message: real } } });
    await p;
    expect(useChatStore.getState().threads.c1.items.map((m) => m.id)).toEqual(['real']);
  });

  it('marks a failed send, keeps the text and allows retry', async () => {
    chatsApi.sendToChat.mockRejectedValueOnce({ response: { data: { message: 'You can send only one message until the recipient accepts your request' } } });
    expect(await useChatStore.getState().sendMessage({ text: 'again' })).toBe(false);
    const failed = useChatStore.getState().threads.c1.items[0];
    expect(failed).toMatchObject({ status: 'failed', error: expect.stringContaining('only one message') });

    chatsApi.sendToChat.mockResolvedValue({ data: { data: { chatId: 'c1', message: msg('ok', { sender: me }) } } });
    chatsApi.get.mockResolvedValue({ data: { data: { chat: { id: 'c1' } } } });
    chatsApi.list.mockResolvedValue({ data: { data: { chats: [], pagination: { page: 1, pages: 1, total: 0 } } } });
    useChatStore.getState().retryMessage('c1', failed.tempId);
    await vi.waitFor(() => expect(useChatStore.getState().threads.c1.items[0].id).toBe('ok'));
  });

  it('prepends older messages when paginating', async () => {
    useChatStore.setState({ threads: { c1: { items: [msg('new')], hasMore: true, nextBefore: '2020-01-01T00:00:00.000Z', loading: false, loaded: true } } });
    chatsApi.messages.mockResolvedValue({ data: { data: { messages: [msg('old1'), msg('old2')], hasMore: false, nextBefore: null } } });
    await useChatStore.getState().loadMessages('c1', { older: true });
    expect(chatsApi.messages).toHaveBeenCalledWith('c1', { limit: 30, before: '2020-01-01T00:00:00.000Z' });
    expect(useChatStore.getState().threads.c1.items.map((m) => m.id)).toEqual(['old1', 'old2', 'new']);
    expect(useChatStore.getState().threads.c1.hasMore).toBe(false);
  });

  it('applies realtime deletes and typing events', () => {
    useChatStore.setState({ threads: { c1: { items: [msg('a', { text: 'secret' })], hasMore: false, loading: false, loaded: true } } });
    useChatStore.getState().handleDeleted({ chatId: 'c1', messageId: 'a' });
    expect(useChatStore.getState().threads.c1.items[0]).toMatchObject({ isDeleted: true, text: null });

    useChatStore.getState().handleTyping({ chatId: 'c1', userId: 'other', isTyping: true });
    expect(useChatStore.getState().typing.c1.other).toBe(true);
    useChatStore.getState().handleTyping({ chatId: 'c1', userId: 'other', isTyping: false });
    expect(useChatStore.getState().typing.c1.other).toBeUndefined();
  });

  it('ignores messages for threads that are not loaded', () => {
    useChatStore.getState().addMessage('zzz', msg('x'));
    expect(useChatStore.getState().threads.zzz).toBeUndefined();
  });

  it('optimistic favourite toggle rolls back when the API fails', async () => {
    useChatStore.setState({ activeChat: { id: 'c1', isFavourite: false }, chats: [{ id: 'c1', isFavourite: false }] });
    chatsApi.preferences.mockRejectedValue({ response: { data: { message: 'nope' } } });
    await useChatStore.getState().setPreference('c1', { isFavourite: true });
    expect(useChatStore.getState().activeChat.isFavourite).toBe(false);
  });
});
