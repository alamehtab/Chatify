import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Avatar from '../ui/Avatar';
import UserSearch from './UserSearch';
import { useChatStore } from '../../store/chatStore';
import { getErrorMessage } from '../../api/client';

export default function NewGroupModal({ open, onClose }) {
  const navigate = useNavigate();
  const createGroup = useChatStore((s) => s.createGroup);
  const [name, setName] = useState('');
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const close = () => { setName(''); setMembers([]); setError(''); onClose(); };

  const create = async () => {
    if (!name.trim()) return setError('Give your group a name');
    if (!members.length) return setError('Add at least one member');
    setLoading(true);
    try {
      const chat = await createGroup({ name: name.trim(), memberIds: members.map((m) => m.id) });
      toast.success('Group created');
      close();
      navigate(`/chat/${chat.id}`);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={close} title="New group" size="lg"
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button onClick={create} loading={loading}>Create group</Button></>}>
      <div className="space-y-4">
        <Input label="Group name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Weekend trip" autoFocus />
        {members.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Selected members">
            {members.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-1 pr-2 text-sm text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
                <Avatar size="xs" name={m.name} seed={m.id} />{m.name}
                <button type="button" aria-label={`Remove ${m.name}`} onClick={() => setMembers((l) => l.filter((x) => x.id !== m.id))}><X className="h-3.5 w-3.5" /></button>
              </span>
            ))}
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Add members</p>
          <UserSearch autoFocus={false} excludeIds={members.map((m) => m.id)} onSelect={(u) => { if (u.isBlocked) return toast.error('Unblock this user to add them'); setError(''); return setMembers((l) => [...l, u]); }} />
        </div>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
