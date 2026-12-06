import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

// Small popover menu. items: [{ label, icon, onClick, danger, hidden }]
export default function Menu({ trigger, items, align = 'right', label = 'Menu', className }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const visible = items.filter((i) => !i.hidden);
  if (!visible.length) return null;

  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{trigger}</button>
      {open && (
        <div role="menu" className={clsx('absolute z-40 mt-1 min-w-48 animate-pop-in overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900', align === 'right' ? 'right-0' : 'left-0')}>
          {visible.map((item) => (
            <button key={item.label} role="menuitem" type="button"
              onClick={() => { setOpen(false); item.onClick(); }}
              className={clsx('flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-800', item.danger ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-200')}>
              {item.icon && <item.icon className="h-4 w-4 shrink-0" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
