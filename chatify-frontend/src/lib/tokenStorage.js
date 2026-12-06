const ACCESS = 'chat.accessToken';
const REFRESH = 'chat.refreshToken';

const safe = (fn, fallback = null) => {
  try { return fn(); } catch { return fallback; }
};

export const tokenStorage = {
  getAccess: () => safe(() => localStorage.getItem(ACCESS)),
  getRefresh: () => safe(() => localStorage.getItem(REFRESH)),
  set(accessToken, refreshToken) {
    safe(() => {
      localStorage.setItem(ACCESS, accessToken);
      localStorage.setItem(REFRESH, refreshToken);
    });
  },
  clear() {
    safe(() => {
      localStorage.removeItem(ACCESS);
      localStorage.removeItem(REFRESH);
    });
  },
};
