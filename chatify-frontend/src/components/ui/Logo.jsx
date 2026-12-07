import { MessageCircleMore } from 'lucide-react';
import clsx from 'clsx';

export default function Logo({ className, light = false }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <div className={clsx('flex h-10 w-10 items-center justify-center rounded-xl', light ? 'bg-white/20 text-white' : 'bg-brand-600 text-white shadow-lg shadow-brand-600/30')}>
        <MessageCircleMore className="h-6 w-6" />
      </div>
      <span className={clsx('text-xl font-bold tracking-tight', light ? 'text-white' : 'text-slate-900 dark:text-white')}>Chatify</span>
    </div>
  );
}
