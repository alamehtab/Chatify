import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { api } from '../api/client';
import { tokenStorage } from '../lib/tokenStorage';

// A fake network: protected routes accept only the "fresh" token, /auth/refresh rotates tokens.
function fakeServer({ refreshOk = true } = {}) {
  const calls = { refresh: 0, chats: 0 };
  const adapter = async (config) => {
    const url = config.url.replace(/^.*\/api/, '');
    const respond = (status, data) => {
      const res = { data, status, statusText: '', headers: {}, config };
      if (status >= 400) { const err = new Error(`status ${status}`); err.config = config; err.response = res; err.isAxiosError = true; throw err; }
      return res;
    };
    if (url === '/auth/refresh') {
      calls.refresh += 1;
      await new Promise((r) => setTimeout(r, 20));
      return refreshOk ? respond(200, { data: { accessToken: 'fresh', refreshToken: 'r2' } }) : respond(401, { message: 'bad refresh' });
    }
    calls.chats += 1;
    return config.headers.Authorization === 'Bearer fresh' ? respond(200, { data: { ok: true } }) : respond(401, { message: 'Access token expired' });
  };
  axios.defaults.adapter = adapter;
  api.defaults.adapter = adapter;
  return calls;
}

describe('api client token refresh', () => {
  beforeEach(() => { tokenStorage.set('expired', 'r1'); });

  it('refreshes once for many parallel 401s and retries them all', async () => {
    const calls = fakeServer();
    const results = await Promise.all([api.get('/chats'), api.get('/chats'), api.get('/chats')]);
    expect(results.every((r) => r.data.data.ok)).toBe(true);
    expect(calls.refresh).toBe(1);
    expect(tokenStorage.getAccess()).toBe('fresh');
    expect(tokenStorage.getRefresh()).toBe('r2');
  });

  it('logs out when the refresh token is rejected', async () => {
    fakeServer({ refreshOk: false });
    const onLogout = vi.fn();
    window.addEventListener('auth:logout', onLogout);
    await expect(api.get('/chats')).rejects.toBeTruthy();
    expect(onLogout).toHaveBeenCalled();
    expect(tokenStorage.getAccess()).toBeNull();
    window.removeEventListener('auth:logout', onLogout);
  });

  it('does not try to refresh for /auth/* endpoints (e.g. wrong password)', async () => {
    const calls = fakeServer();
    await expect(api.post('/auth/login', {})).rejects.toBeTruthy();
    expect(calls.refresh).toBe(0);
  });
});
