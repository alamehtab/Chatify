import { useState } from 'react';
import { Check, LogOut, Pencil, UserMinus, UserPlus, X } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import UserSearch from './UserSearch';
import { useChatStore } from '../../store/chatStore';
import { getErrorMessage } from '../../api/client';

export default function GroupInfoPanel({ chat, meId, onClose, onLeave }) {
  const renameGroup = useChatStore((s) => s.renameGroup);
  const addMembers = useChatStore((s) => s.addMembers);
  const removeMember = useChatStore((s) => s.removeMember);
  const blockedUsers = useChatStore((s) => s.blockedUsers);

  const isAdmin = chat.members.find((m) => m.id === meId)?.role === 'admin';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(chat.name);
  const [adding, setAdding] = useState(false);
  const [toRemove, setToRemove] = useState(null);

  const saveName = async () => {
    if (!name.trim() || name.trim() === chat.name) return setEditing(false);
    try { await renameGroup(chat.id, name.trim()); toast.success('Group renamed'); setEditing(false); } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const add = async (user) => {
    if (blockedUsers.some((b) => b.id === user.id)) return toast.error('Unblock this user before adding them');
    try { await addMembers(chat.id, [user.id]); toast.success(`${user.name} added`); } catch (err) { toast.error(getErrorMessage(err)); }
    return undefined;
  };

  return (
    <div className="absolute inset-0 z-30 flex justify-end" role="dialog" aria-label="Group info">
      <div className="absolute inset-0 animate-fade-in bg-slate-900/40" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-sm animate-slide-left flex-col bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-semibold">Group info</h2>
          <button type="button" onClick={onClose} aria-label="Close group info" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-col items-center gap-3 px-5 py-6">
            <Avatar group name={chat.name} size="xl" />
            {editing ? (
              <div className="flex w-full items-center gap-2">
                <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveName()} aria-label="Group name"
                  className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300 dark:border-slate-700 dark:bg-slate-800" />
                <Button size="icon" aria-label="Save name" onClick={saveName}><Check className="h-4 w-4" /></Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold">{chat.name}</h3>
                {isAdmin && <button type="button" aria-label="Rename group" onClick={() => { setName(chat.name); setEditing(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>}
              </div>
            )}
            <p className="text-sm text-slate-500">{chat.membersCount} members</p>
          </div>

          <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Members</h4>
              {isAdmin && <Button size="sm" variant="secondary" onClick={() => setAdding((v) => !v)}><UserPlus className="h-4 w-4" />{adding ? 'Done' : 'Add'}</Button>}
            </div>
            {adding && <div className="mb-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/50"><UserSearch autoFocus excludeIds={chat.members.map((m) => m.id)} onSelect={add} placeholder="Search to add…" /></div>}
            <ul className="space-y-1">
              {chat.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-xl p-2">
                  <Avatar name={m.name} seed={m.id} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.name}{m.id === meId && <span className="text-slate-400"> (you)</span>}</p>
                    <p className="truncate text-xs text-slate-500">@{m.username}</p>
                  </div>
                  <span className={clsx('rounded-full px-2 py-0.5 text-xs font-medium', m.role === 'admin' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'text-slate-400')}>{m.role === 'admin' ? 'Admin' : ''}</span>
                  {isAdmin && m.id !== meId && <button type="button" aria-label={`Remove ${m.name}`} onClick={() => setToRemove(m)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><UserMinus className="h-4 w-4" /></button>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <Button variant="outline" className="w-full !text-red-600 dark:!text-red-400" onClick={onLeave}><LogOut className="h-4 w-4" />Leave group</Button>
        </div>
      </aside>

      <ConfirmDialog open={!!toRemove} danger title="Remove member" message={`Remove ${toRemove?.name} from this group?`} confirmLabel="Remove" onClose={() => setToRemove(null)}
        onConfirm={async () => { try { await removeMember(chat.id, toRemove.id); toast.success('Member removed'); } catch (err) { toast.error(getErrorMessage(err)); } }} />
    </div>
  );
}
