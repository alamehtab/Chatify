import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

export default function Spinner({ className, label }) {
  return (
    <div role="status" className={clsx('flex items-center justify-center gap-2 text-slate-400', className)}>
      <Loader2 className="h-5 w-5 animate-spin" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}
