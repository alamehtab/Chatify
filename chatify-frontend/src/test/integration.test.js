// @vitest-environment node
// Runs the REAL frontend API modules + stores against a live backend.
//   npm run test:integration      (backend must run with: OTP_RESEND_COOLDOWN_SECONDS=1 AUTH_RATE_LIMIT_MAX=1000, SMTP_HOST empty)
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const run = process.env.INTEGRATION ? describe : describe.skip;
const LOG = process.env.BACKEND_LOG || '/tmp/server.log';

// minimal localStorage for the token storage in node
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const otpFor = (email) => {
  const lines = fs.readFileSync(LOG, 'utf8').split('\n').filter((l) => l.includes(`to=${email}`));
  return lines.at(-1)?.match(/OTP=(\d{6})/)?.[1];
};
const stamp = Date.now().toString(36);

run('frontend ↔ backend integration', () => {
  let authApi; let usersApi; let chatsApi; let client; let tokenStorage; let authStore; let chatStore; let socketLib;
  const users = {};
  const as = (name) => tokenStorage.set(users[name].accessToken, users[name].refreshToken);

  beforeAll(async () => {
    client = await import('../api/client');
    authApi = await import('../api/auth');
    usersApi = await import('../api/users');
    chatsApi = await import('../api/chats');
    tokenStorage = (await import('../lib/tokenStorage')).tokenStorage;
    authStore = (await import('../store/authStore')).useAuthStore;
    chatStore = (await import('../store/chatStore')).useChatStore;
    socketLib = await import('../lib/socket');
  });

  const signup = async (n, i) => {
    const u = { name: `Test ${n}`, email: `${n}${stamp}@t.com`, username: `${n}_${stamp}`, phone: `+9177${stamp.replace(/\D/g, '0').padEnd(6, '0').slice(0, 6)}${i}${i}${i}`, password: 'Passw0rd!x' };
    await authApi.register(u);
    const { data } = await authApi.verifyOtp({ email: u.email, otp: otpFor(u.email) });
    users[n] = { ...u, id: data.data.user.id, accessToken: data.data.accessToken, refreshToken: data.data.refreshToken };
  };

  it('registers + verifies 3 users through the frontend API layer', async () => {
    await signup('ann', 1); await signup('ben', 2); await signup('cat', 3);
    expect(users.ann.accessToken).toBeTruthy();
    as('ann');
    const { data } = await usersApi.me();
    expect(data.data.user.username).toBe(users.ann.username);
  });

  it('login by username, and the interceptor transparently refreshes an expired access token', async () => {
    const { data } = await authApi.login({ identifier: users.ann.username, password: users.ann.password });
    users.ann.accessToken = data.data.accessToken; users.ann.refreshToken = data.data.refreshToken;
    tokenStorage.set('garbage.expired.token', users.ann.refreshToken);
    const res = await usersApi.me(); // 401 -> refresh -> retry
    expect(res.data.data.user.id).toBe(users.ann.id);
    expect(tokenStorage.getAccess()).not.toBe('garbage.expired.token');
    users.ann.accessToken = tokenStorage.getAccess(); users.ann.refreshToken = tokenStorage.getRefresh();
  });

  it('parallel expired requests share ONE refresh (rotation-safe)', async () => {
    tokenStorage.set('bad.token.x', users.ann.refreshToken);
    const results = await Promise.all([usersApi.me(), usersApi.blocked(), chatsApi.list({ section: 'all' }), usersApi.search('be')]);
    expect(results.every((r) => r.status === 200)).toBe(true);
    users.ann.accessToken = tokenStorage.getAccess(); users.ann.refreshToken = tokenStorage.getRefresh();
    // the session is still alive (no reuse-detection logout)
    expect((await usersApi.me()).status).toBe(200);
  });

  it('user search finds people by username prefix', async () => {
    const { data } = await usersApi.search(`ben_${stamp}`.slice(0, 6));
    expect(data.data.users.some((u) => u.id === users.ben.id)).toBe(true);
  });

  it('message-request rule via chatStore: first message ok, second is refused', async () => {
    as('ann');
    authStore.setState({ user: { id: users.ann.id, name: 'Test ann', username: users.ann.username }, status: 'authed' });
    chatStore.getState().reset();
    const first = await chatsApi.sendToUser(users.ben.id, { text: 'hi ben' });
    expect(first.status).toBe(201);
    const chatId = first.data.data.chatId;
    users.chatAB = chatId;

    chatStore.setState({ activeChatId: chatId, activeChat: { id: chatId }, threads: { [chatId]: { items: [], hasMore: false, loading: false, loaded: true } } });
    const ok = await chatStore.getState().sendMessage({ text: 'second' });
    expect(ok).toBe(false);
    const failed = chatStore.getState().threads[chatId].items[0];
    expect(failed.status).toBe('failed');
    expect(failed.error).toMatch(/only one message/);
  });

  it('recipient sees the request, list sections and counts work', async () => {
    as('ben');
    chatStore.getState().reset();
    await chatStore.getState().loadCounts();
    expect(chatStore.getState().counts.requests).toBe(1);
    expect(chatStore.getState().counts.unread).toBe(0); // requests are not in "unread"

    chatStore.getState().setSection('requests');
    await vi_waitFor(() => chatStore.getState().chats.length === 1);
    const chat = chatStore.getState().chats[0];
    expect(chat).toMatchObject({ id: users.chatAB, isRequest: true, unreadCount: 1, type: 'direct' });
    expect(chat.user.id).toBe(users.ann.id);

    // existing-chat lookup used by the "new chat" modal
    const found = await chatStore.getState().findDirectChat({ id: users.ann.id, username: users.ann.username });
    expect(found).toBe(users.chatAB);
  });

  it('openChat loads details + messages and marks read; accept works', async () => {
    as('ben');
    const ok = await chatStore.getState().openChat(users.chatAB);
    expect(ok).toBe(true);
    expect(chatStore.getState().threads[users.chatAB].items.map((m) => m.text)).toEqual(['hi ben']);
    await sleep(200);
    expect(chatStore.getState().activeChat.unreadCount).toBe(0);
    expect(await chatStore.getState().respondToRequest(users.chatAB, true)).toBe(true);
    expect(chatStore.getState().activeChat.status).toBe('accepted');
  });

  it('realtime: ben receives ann’s message through the socket into the store', async () => {
    as('ben');
    const socket = socketLib.connectSocket();
    await new Promise((res, rej) => { socket.on('connect', res); socket.on('connect_error', rej); if (socket.connected) res(); });
    socket.on('message:new', (p) => chatStore.getState().handleIncoming(p));
    socket.on('typing', (p) => chatStore.getState().handleTyping(p));

    as('ann');
    await chatsApi.sendToChat(users.chatAB, { text: 'live message' });
    await vi_waitFor(() => chatStore.getState().threads[users.chatAB].items.some((m) => m.text === 'live message'));
    expect(chatStore.getState().threads[users.chatAB].items.filter((m) => m.text === 'live message')).toHaveLength(1);
    socketLib.disconnectSocket();
  });

  it('sends an image + a pdf as multipart and downloads them with auth', async () => {
    as('ann');
    const png = new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'pic.png', { type: 'image/png' });
    const pdf = new File(['%PDF-1.4 x'], 'doc.pdf', { type: 'application/pdf' });
    const res = await chatsApi.sendToChat(users.chatAB, { text: 'files', files: [png, pdf] });
    const m = res.data.data.message;
    expect(m.attachments).toHaveLength(2);
    expect(m.attachments[0].url).toMatch(/^\/api\/files\//);

    const dl = await chatsApi.fetchFile(m.attachments[0].url);
    expect(dl.status).toBe(200);
    as('cat');
    await expect(chatsApi.fetchFile(m.attachments[0].url)).rejects.toMatchObject({ response: { status: 404 } });
    as('ann');
    await expect(chatsApi.sendToChat(users.chatAB, { files: [new File(['<b>'], 'x.html', { type: 'text/html' })] })).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('preferences, sections, clear, delete message flavours', async () => {
    as('ben');
    await chatsApi.preferences(users.chatAB, { isFavourite: true, isMuted: true });
    expect((await chatsApi.list({ section: 'favourites' })).data.data.chats).toHaveLength(1);
    expect((await chatsApi.list({ section: 'muted' })).data.data.chats).toHaveLength(1);

    const msgs = (await chatsApi.messages(users.chatAB, { limit: 30 })).data.data.messages;
    const target = msgs.find((m) => m.text === 'live message');
    await chatsApi.deleteMessage(users.chatAB, target.id, false);
    expect((await chatsApi.messages(users.chatAB, {})).data.data.messages.some((m) => m.id === target.id)).toBe(false);

    as('ann');
    const mine = (await chatsApi.messages(users.chatAB, {})).data.data.messages.find((m) => m.text === 'live message');
    await chatsApi.deleteMessage(users.chatAB, mine.id, true);
    as('ben');
    expect((await chatsApi.messages(users.chatAB, {})).data.data.messages.find((m) => m.id === mine.id)).toBeUndefined(); // ben deleted it for himself earlier
    as('ann');
    expect((await chatsApi.messages(users.chatAB, {})).data.data.messages.find((m) => m.id === mine.id).isDeleted).toBe(true);

    as('ben');
    await chatsApi.clear(users.chatAB);
    expect((await chatsApi.messages(users.chatAB, {})).data.data.messages).toHaveLength(0);
    await chatsApi.remove(users.chatAB);
    expect((await chatsApi.list({ section: 'all' })).data.data.chats.some((c) => c.id === users.chatAB)).toBe(false);
  });

  it('block / unblock through the store', async () => {
    as('ben');
    expect(await chatStore.getState().blockUser({ id: users.ann.id, name: 'Test ann', username: users.ann.username })).toBe(true);
    expect(chatStore.getState().blockedUsers.map((u) => u.id)).toContain(users.ann.id);
    as('ann');
    await expect(chatsApi.sendToChat(users.chatAB, { text: 'hey' })).rejects.toMatchObject({ response: { status: 403 } });
    as('ben');
    expect(await chatStore.getState().unblockUser(users.ann.id)).toBe(true);
    expect(chatStore.getState().blockedUsers).toHaveLength(0);
  });

  it('groups: create, rename, add/remove member, leave', async () => {
    as('ann');
    const chat = await chatStore.getState().createGroup({ name: 'Crew', memberIds: [users.ben.id] });
    expect(chat).toMatchObject({ type: 'group', name: 'Crew', membersCount: 2 });
    chatStore.setState({ activeChatId: chat.id, activeChat: chat });
    await chatStore.getState().renameGroup(chat.id, 'Crew 2');
    expect(chatStore.getState().activeChat.name).toBe('Crew 2');
    await chatStore.getState().addMembers(chat.id, [users.cat.id]);
    expect(chatStore.getState().activeChat.membersCount).toBe(3);
    await chatStore.getState().removeMember(chat.id, users.cat.id);
    expect(chatStore.getState().activeChat.membersCount).toBe(2);
    await chatStore.getState().leaveGroup(chat.id);
    expect(chatStore.getState().activeChat).toBeNull();
    as('ben');
    const g = (await chatsApi.get(chat.id)).data.data.chat;
    expect(g.members.find((m) => m.id === users.ben.id).role).toBe('admin'); // promoted
  });

  it('settings: profile, OTP-verified username/email/phone change, password change', async () => {
    as('cat');
    expect((await usersApi.updateProfile({ name: 'Cat Updated' })).data.data.user.name).toBe('Cat Updated');

    await usersApi.requestChange({ field: 'username', value: `cat2_${stamp}` });
    const r1 = await usersApi.confirmChange(otpFor(users.cat.email));
    expect(r1.data.data.user.username).toBe(`cat2_${stamp}`);
    await sleep(1100);

    const newEmail = `cat.new${stamp}@t.com`;
    await usersApi.requestChange({ field: 'email', value: newEmail });
    expect((await usersApi.confirmChange(otpFor(newEmail))).data.data.user.email).toBe(newEmail);
    await sleep(1100);

    await usersApi.requestChange({ field: 'phone', value: `+9188${stamp.replace(/\D/g, '0').padEnd(6, '0').slice(0, 6)}99` });
    expect((await usersApi.confirmChange(otpFor(newEmail))).status).toBe(200);

    const pw = await usersApi.changePassword({ currentPassword: users.cat.password, newPassword: 'Another1pass' });
    expect(pw.data.data.accessToken).toBeTruthy();
    await expect(usersApi.changePassword({ currentPassword: 'wrong', newPassword: 'Another1pass2' })).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('forgot/reset password and logout flows', async () => {
    await authApi.forgotPassword(users.ben.email);
    await authApi.resetPassword({ email: users.ben.email, otp: otpFor(users.ben.email), newPassword: 'Reset1password' });
    const { data } = await authApi.login({ identifier: users.ben.email, password: 'Reset1password' });
    tokenStorage.set(data.data.accessToken, data.data.refreshToken);
    await authApi.logout(data.data.refreshToken);
    expect((await authApi.logout('garbage')).status).toBe(200); // idempotent
    // authStore.init with no valid session ends up as guest
    tokenStorage.clear();
    await authStore.getState().init();
    expect(authStore.getState().status).toBe('guest');
  });

  it('error helpers surface backend validation + messages', async () => {
    try { await authApi.register({ name: '', email: 'x', username: 'a', phone: '1', password: 'x' }); } catch (e) {
      expect(Object.keys(client.getFieldErrors(e)).length).toBeGreaterThan(3);
      expect(client.getErrorMessage(e)).toBe('Validation failed');
    }
  });
});

// tiny polling helper (avoids importing vi at top-level in a skipped suite)
async function vi_waitFor(fn, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) { if (fn()) return; await sleep(50); }
  throw new Error('waitFor timed out');
}
