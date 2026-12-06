import { Link } from 'react-router-dom';
import { Lock, MessagesSquare, ShieldCheck, Zap } from 'lucide-react';
import Logo from './ui/Logo';
import ThemeToggle from './ui/ThemeToggle';

const features = [
  { icon: Zap, title: 'Real-time messaging', text: 'Messages, typing indicators and file sharing, instantly.' },
  { icon: ShieldCheck, title: 'Safe by design', text: 'Strangers can send one message until you accept.' },
  { icon: MessagesSquare, title: 'Groups & sections', text: 'Favourites, unread, muted and group chats organised for you.' },
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen bg-white dark:bg-slate-950">
      <aside className="relative hidden w-[46%] max-w-xl flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-violet-800 p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <Logo light className="relative" />
        <div className="relative space-y-8">
          <h2 className="text-4xl font-bold leading-tight">Conversations that feel effortless.</h2>
          <ul className="space-y-5">
            {features.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15"><Icon className="h-5 w-5" /></div>
                <div><p className="font-semibold">{t}</p><p className="text-sm text-white/70">{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-white/60"><Lock className="h-4 w-4" /> Your session is protected with rotating refresh tokens.</p>
      </aside>

      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <ThemeToggle className="absolute right-4 top-4 rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" />
        <div className="w-full max-w-md animate-fade-in">
          <Link to="/login" className="mb-8 block lg:hidden"><Logo /></Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
