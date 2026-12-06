import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, Lock, Palette, ShieldCheck, ShieldOff, User, UserCog } from 'lucide-react';
import { AccountSection, AdminSection, AppearanceSection, BlockedSection, ProfileSection, SecuritySection } from '../components/settings/Sections';
import { useAuthStore } from '../store/authStore';

const TABS = [
  { key: 'profile', label: 'Profile', icon: User, Component: ProfileSection },
  { key: 'account', label: 'Account', icon: UserCog, Component: AccountSection },
  { key: 'security', label: 'Security', icon: Lock, Component: SecuritySection },
  { key: 'blocked', label: 'Blocked users', icon: ShieldOff, Component: BlockedSection },
  { key: 'appearance', label: 'Appearance', icon: Palette, Component: AppearanceSection },
  { key: 'admin', label: 'Admin', icon: ShieldCheck, Component: AdminSection, adminOnly: true },
];

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const tabs = TABS.filter((t) => !t.adminOnly || user.role === 'admin');
  const [active, setActive] = useState('profile');
  const { Component } = tabs.find((t) => t.key === active) || tabs[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link to="/" aria-label="Back to chats" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowLeft className="h-5 w-5" /></Link>
          <h1 className="text-lg font-semibold">Settings</h1>
        </div>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 md:flex-row">
        <nav aria-label="Settings sections" className="scroll-thin flex gap-1 overflow-x-auto md:w-56 md:shrink-0 md:flex-col">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" onClick={() => setActive(key)} aria-current={active === key ? 'page' : undefined}
              className={clsx('flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition', active === key ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800')}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1" key={active}><Component /></div>
      </div>
    </div>
  );
}
