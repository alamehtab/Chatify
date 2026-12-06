import { create } from 'zustand';
import * as authApi from '../api/auth';
import * as usersApi from '../api/users';
import { tokenStorage } from '../lib/tokenStorage';
import { disconnectSocket } from '../lib/socket';

export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'loading', // 'loading' | 'authed' | 'guest'

  // Called once on app start: restores the session if tokens exist.
  init: async () => {
    if (!tokenStorage.getAccess() && !tokenStorage.getRefresh()) return set({ status: 'guest', user: null });
    try {
      const { data } = await usersApi.me();
      set({ user: data.data.user, status: 'authed' });
    } catch (err) {
      // Network problems must not wipe a valid session; only a rejected session does.
      if (err?.response) { tokenStorage.clear(); set({ status: 'guest', user: null }); }
      else set({ status: 'guest', user: null });
    }
  },

  setSession: ({ user, accessToken, refreshToken }) => {
    tokenStorage.set(accessToken, refreshToken);
    set({ user, status: 'authed' });
  },

  setUser: (user) => set({ user }),

  login: async (identifier, password) => {
    const { data } = await authApi.login({ identifier, password });
    get().setSession(data.data);
  },

  verifyRegistration: async (email, otp) => {
    const { data } = await authApi.verifyOtp({ email, otp });
    get().setSession(data.data);
  },

  logout: async ({ everywhere = false } = {}) => {
    try {
      if (everywhere) await authApi.logoutAll();
      else if (tokenStorage.getRefresh()) await authApi.logout(tokenStorage.getRefresh());
    } catch { /* logging out locally is enough */ }
    get().clearSession();
  },

  clearSession: () => {
    tokenStorage.clear();
    disconnectSocket();
    set({ user: null, status: 'guest' });
    window.dispatchEvent(new Event('auth:cleared'));
  },
}));

// The API client emits this when the refresh token is rejected (expired / revoked / reused).
if (typeof window !== 'undefined') {
  window.addEventListener('auth:logout', () => useAuthStore.getState().clearSession());
}
