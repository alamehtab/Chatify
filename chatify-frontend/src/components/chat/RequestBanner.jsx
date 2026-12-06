import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import Button from '../ui/Button';

// Shown to the recipient of a message request from someone they have not chatted with before.
export default function RequestBanner({ name, onAccept, onDecline, onBlock }) {
  const [busy, setBusy] = useState('');
  const run = (key, fn) => async () => { setBusy(key); try { await fn(); } finally { setBusy(''); } };

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-500/20 dark:bg-amber-500/10" role="region" aria-label="Message request">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{name} wants to chat with you</p>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80">They can send only this one message until you accept. Replying also accepts the request.</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" loading={busy === 'accept'} disabled={!!busy} onClick={run('accept', onAccept)}>Accept</Button>
          <Button size="sm" variant="outline" loading={busy === 'decline'} disabled={!!busy} onClick={run('decline', onDecline)}>Decline</Button>
          <Button size="sm" variant="ghost" className="!text-red-600 dark:!text-red-400" loading={busy === 'block'} disabled={!!busy} onClick={run('block', onBlock)}>Block</Button>
        </div>
      </div>
    </div>
  );
}
