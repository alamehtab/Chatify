import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '../../store/uiStore';

export default function ThemeToggle({ className }) {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const isDark = document.documentElement.classList.contains('dark');
  const next = (theme === 'dark' || (theme === 'system' && isDark)) ? 'light' : 'dark';

  return (
    <button type="button" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={() => setTheme(next)}
      className={className || 'rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}>
      {next === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </button>
  );
}
