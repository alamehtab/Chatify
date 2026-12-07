import { useEffect, useState } from 'react';
import { AtSign, Check, KeyRound, LogOut, Mail, Monitor, Moon, Pencil, Phone, ShieldOff, Sun } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Spinner from '../ui/Spinner';
import EmptyState from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';
import ChangeFieldModal from './ChangeFieldModal';
import * as usersApi from '../../api/users';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { useUiStore } from '../../store/uiStore';
import { tokenStorage } from '../../lib/tokenStorage';
import { rules } from '../../lib/validators';

const Card = ({ title, description, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
    <h2 className="text-base font-semibold">{title}</h2>
    {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

export function ProfileSection() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const msg = rules.name(name);
    if (msg) return setError(msg);
    setLoading(true);
    try {
      const { data } = await usersApi.updateProfile({ name: name.trim() });
      setUser(data.data.user);
      toast.success('Profile updated');
    } catch (err) { setError(getFieldErrors(err).name || getErrorMessage(err)); } finally { setLoading(false); }
    return undefined;
  };

  return (
    <Card title="Profile" description="This is how other people see you in chats.">
      <div className="mb-6 flex items-center gap-4"><Avatar name={user.name} seed={user.id} size="lg" /><div><p className="font-semibold">{user.name}</p><p className="text-sm text-slate-500">@{user.username}</p></div></div>
      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <Input className="flex-1" aria-label="Display name" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} error={error} />
        <Button type="submit" loading={loading} disabled={name.trim() === user.name} className="sm:h-11"><Check className="h-4 w-4" />Save</Button>
      </form>
    </Card>
  );
}

export function AccountSection() {
  const user = useAuthStore((s) => s.user);
  const [field, setField] = useState(null);
  const rows = [
    { key: 'username', label: 'Username', icon: AtSign, value: `@${user.username}` },
    { key: 'email', label: 'Email', icon: Mail, value: user.email },
    { key: 'phone', label: 'Phone number', icon: Phone, value: user.phone },
  ];

  return (
    <Card title="Account" description="Changing any of these needs a one-time code sent by email.">
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map(({ key, label, icon: Icon, value }) => (
          <li key={key} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800"><Icon className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">{label}</p><p className="truncate text-sm font-medium" data-testid={`account-${key}`}>{value}</p></div>
            <Button size="sm" variant="outline" onClick={() => setField(key)} aria-label={`Change ${label}`}><Pencil className="h-3.5 w-3.5" />Change</Button>
          </li>
        ))}
      </ul>
      {field && <ChangeFieldModal field={field} onClose={() => setField(null)} />}
    </Card>
  );
}

export function SecuritySection() {
  const logout = useAuthStore((s) => s.logout);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: '' })); };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.currentPassword) found.currentPassword = 'Enter your current password';
    if (rules.password(form.newPassword)) found.newPassword = rules.password(form.newPassword);
    if (form.newPassword !== form.confirm) found.confirm = 'Passwords do not match';
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const { data } = await usersApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      // Other devices were logged out; keep this one with the fresh token pair.
      tokenStorage.set(data.data.accessToken, data.data.refreshToken);
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed. Other devices were logged out.');
    } catch (err) {
      const fields = getFieldErrors(err);
      setErrors(Object.keys(fields).length ? fields : { currentPassword: getErrorMessage(err) });
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <Card title="Change password" description="You will stay logged in here; every other device is signed out.">
        <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
          <Input label="Current password" type="password" icon={KeyRound} autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
          <Input label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
          <Button type="submit" loading={loading}>Update password</Button>
        </form>
      </Card>
      <Card title="Sessions" description="Sign out of every browser and device where you are logged in, including this one.">
        <Button variant="danger" onClick={() => setConfirmAll(true)}><LogOut className="h-4 w-4" />Log out from all devices</Button>
        <ConfirmDialog open={confirmAll} danger title="Log out everywhere" message="You will be signed out on all devices and need to log in again." confirmLabel="Log out all" onClose={() => setConfirmAll(false)} onConfirm={() => logout({ everywhere: true })} />
      </Card>
    </div>
  );
}

export function BlockedSection() {
  const blocked = useChatStore((s) => s.blockedUsers);
  const loadBlocked = useChatStore((s) => s.loadBlocked);
  const unblockUser = useChatStore((s) => s.unblockUser);
  const [loading, setLoading] = useState(true);
  useEffect(() => { loadBlocked().finally(() => setLoading(false)); }, [loadBlocked]);

  return (
    <Card title="Blocked users" description="Blocked people cannot message you, and you cannot message them.">
      {loading ? <Spinner className="py-6" /> : !blocked.length ? <EmptyState icon={ShieldOff} title="No blocked users" text="People you block will appear here." /> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {blocked.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Avatar name={u.name} seed={u.id} size="sm" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{u.name}</p><p className="truncate text-xs text-slate-500">@{u.username}</p></div>
              <Button size="sm" variant="outline" onClick={() => unblockUser(u.id)}>Unblock</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function AppearanceSection() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const options = [{ key: 'light', label: 'Light', icon: Sun }, { key: 'dark', label: 'Dark', icon: Moon }, { key: 'system', label: 'System', icon: Monitor }];

  return (
    <Card title="Appearance" description="Choose how Chatify looks on this device.">
      <div className="grid max-w-md grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
        {options.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="radio" aria-checked={theme === key} onClick={() => setTheme(key)}
            className={clsx('flex flex-col items-center gap-2 rounded-2xl border-2 p-4 text-sm font-medium transition', theme === key ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200' : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300')}>
            <Icon className="h-6 w-6" />{label}
          </button>
        ))}
      </div>
    </Card>
  );
}

export function AdminSection() {
  const [state, setState] = useState({ users: [], pagination: { page: 1, pages: 1, total: 0 }, loading: true });

  const load = async (page = 1) => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const { data } = await usersApi.adminList({ page, limit: 10 });
      setState({ ...data.data, loading: false });
    } catch (err) { toast.error(getErrorMessage(err)); setState((s) => ({ ...s, loading: false })); }
  };
  useEffect(() => { load(1); }, []);

  const { users, pagination, loading } = state;
  return (
    <Card title="All users" description={`${pagination.total} registered accounts (admins only).`}>
      {loading && !users.length ? <Spinner className="py-6" /> : (
        <>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <li key={u.id} className="flex items-center gap-3 py-3 first:pt-0">
                <Avatar name={u.name} seed={u.id} size="sm" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{u.name} <span className="text-slate-400">@{u.username}</span></p><p className="truncate text-xs text-slate-500">{u.email} · {u.phone}</p></div>
                <span className={clsx('rounded-full px-2 py-0.5 text-xs font-medium', u.role === 'admin' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'bg-slate-100 text-slate-500 dark:bg-slate-800')}>{u.role}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between text-sm">
            <Button size="sm" variant="outline" disabled={pagination.page <= 1 || loading} onClick={() => load(pagination.page - 1)}>Previous</Button>
            <span className="text-slate-500">Page {pagination.page} of {pagination.pages}</span>
            <Button size="sm" variant="outline" disabled={pagination.page >= pagination.pages || loading} onClick={() => load(pagination.page + 1)}>Next</Button>
          </div>
        </>
      )}
    </Card>
  );
}
