import { create } from 'zustand';

const read = () => {
  try { return localStorage.getItem('theme') || 'system'; } catch { return 'system'; }
};

export function applyTheme(theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', !!dark);
}

export const useUiStore = create((set) => ({
  theme: read(), // 'light' | 'dark' | 'system'
  setTheme: (theme) => {
    try { localStorage.setItem('theme', theme); } catch { /* ignore */ }
    applyTheme(theme);
    set({ theme });
  },
}));
