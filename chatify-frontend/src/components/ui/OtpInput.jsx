import { useRef } from 'react';
import clsx from 'clsx';

// 6-box one-time-code input with paste support and auto-advance.
export default function OtpInput({ value, onChange, length = 6, error, autoFocus = true, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  const focus = (i) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const setDigit = (i, d) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, length));
  };

  const onInput = (i, e) => {
    const clean = e.target.value.replace(/\D/g, '');
    if (!clean) return;
    if (clean.length > 1) { // browser autofill / multi-char input
      onChange((value.slice(0, i) + clean).slice(0, length));
      focus(i + clean.length);
      return;
    }
    setDigit(i, clean);
    focus(i + 1);
  };

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[i]) setDigit(i, ''); else { setDigit(Math.max(0, i - 1), ''); focus(i - 1); }
    } else if (e.key === 'ArrowLeft') focus(i - 1);
    else if (e.key === 'ArrowRight') focus(i + 1);
  };

  const onPaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!text) return;
    e.preventDefault();
    onChange(text);
    focus(text.length);
  };

  return (
    <div>
      <div className="flex justify-between gap-2" onPaste={onPaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            autoFocus={autoFocus && i === 0}
            disabled={disabled}
            maxLength={length}
            aria-label={`Digit ${i + 1}`}
            onChange={(e) => onInput(i, e)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onFocus={(e) => e.target.select()}
            className={clsx('h-12 w-full min-w-0 rounded-xl border bg-white text-center text-xl font-semibold transition focus:outline-none focus:ring-2 dark:bg-slate-900',
              error ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:border-brand-500 focus:ring-brand-200 dark:border-slate-700 dark:focus:ring-brand-500/30')}
          />
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
