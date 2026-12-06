import axios from 'axios';
import { API_BASE } from '../lib/config';
import { tokenStorage } from '../lib/tokenStorage';

export const api = axios.create({ baseURL: API_BASE, timeout: 30000 });

// -------- error helpers
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') return 'Cannot reach the server. Check your connection.';
  if (err?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return err?.message || fallback;
}

// Maps backend validation errors ([{ field, message }]) to { field: message }
export function getFieldErrors(err) {
  const list = err?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, e) => ({ ...acc, [e.field]: acc[e.field] || e.message }), {});
}

// -------- token refresh (single-flight, safe across tabs)
let inFlight = null;

async function doRefresh() {
  const refreshToken = tokenStorage.getRefresh();
  if (!refreshToken) throw new Error('No refresh token');
  const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken }, { timeout: 15000 });
  tokenStorage.set(data.data.accessToken, data.data.refreshToken);
  return data.data.accessToken;
}

// Refresh tokens rotate (each works once), so only one refresh may run at a time - also across browser tabs.
export function refreshTokens(staleAccess = tokenStorage.getAccess()) {
  if (inFlight) return inFlight;

  const run = async () => {
    const current = tokenStorage.getAccess();
    if (current && staleAccess && current !== staleAccess) return current; // another tab already refreshed
    return doRefresh();
  };

  inFlight = (typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('chat-token-refresh', run)
    : run()
  ).finally(() => { inFlight = null; });
  return inFlight;
}

export const emitLogout = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('auth:logout')); };

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    const isAuthRoute = config?.url?.startsWith('/auth/');
    if (response?.status !== 401 || !config || config._retried || isAuthRoute) throw error;

    config._retried = true;
    const stale = (config.headers?.Authorization || '').replace('Bearer ', '');
    try {
      const token = await refreshTokens(stale);
      config.headers.Authorization = `Bearer ${token}`;
      return api(config);
    } catch (refreshError) {
      // Only a rejected refresh token means the session is dead; network errors should not log the user out.
      if (refreshError?.response?.status === 401 || refreshError?.message === 'No refresh token') {
        tokenStorage.clear();
        emitLogout();
      }
      throw error;
    }
  }
);
