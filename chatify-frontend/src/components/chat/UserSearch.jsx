import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Input from '../ui/Input';
import Spinner from '../ui/Spinner';
import * as usersApi from '../../api/users';
import { useDebounce } from '../../hooks/useDebounce';
import { getErrorMessage } from '../../api/client';

// Search box + results for finding people by username. `onSelect(user)` fires on click.
export default function UserSearch({ onSelect, excludeIds = [], placeholder = 'Search by username…', autoFocus = true }) {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim().replace(/^@/, ''), 300);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef(null);

  useEffect(() => {
    controller.current?.abort();
    if (!debounced) { setResults([]); setError(''); setLoading(false); return undefined; }

    const ctrl = new AbortController();
    controller.current = ctrl;
    setLoading(true);
    setError('');
    usersApi.search(debounced, ctrl.signal)
      .then(({ data }) => { setResults(data.data.users); setLoading(false); })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(getErrorMessage(err));
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [debounced]);

  const visible = results.filter((u) => !excludeIds.includes(u.id));

  return (
    <div>
      <Input icon={Search} maxLength={30} autoFocus={autoFocus} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label="Search users" />
      <div className="mt-3 min-h-24">
        {loading && <Spinner className="py-6" />}
        {!loading && error && <p role="alert" className="py-6 text-center text-sm text-red-500">{error}</p>}
        {!loading && !error && !debounced && <p className="py-6 text-center text-sm text-slate-400">Type a username to find people.</p>}
        {!loading && !error && debounced && !visible.length && <p className="py-6 text-center text-sm text-slate-400">No users found for “{debounced}”.</p>}
        <ul className="space-y-1">
          {!loading && visible.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => onSelect(u)} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800">
                <Avatar name={u.name} seed={u.id} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{u.name}</p>
                  <p className="truncate text-xs text-slate-500">@{u.username}</p>
                </div>
                {u.isBlocked && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600 dark:bg-red-500/10 dark:text-red-300">Blocked</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
