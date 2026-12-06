import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hourglass, ShieldOff, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import ChatHeader from './ChatHeader';
import MessageList from './MessageList';
import Composer from './Composer';
import RequestBanner from './RequestBanner';
import GroupInfoPanel from './GroupInfoPanel';
import Lightbox from './Lightbox';
import ConfirmDialog from '../ui/ConfirmDialog';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { emitTyping } from '../../lib/socket';
import { getErrorMessage } from '../../api/client';

const CONFIRMS = {
  clear: { title: 'Clear chat', message: 'This removes all messages for you only. The other person keeps their copy.', confirm: 'Clear', danger: true },
  delete: { title: 'Delete chat', message: 'The chat disappears from your list and its history is removed for you. It returns if a new message arrives.', confirm: 'Delete', danger: true },
  block: { title: 'Block user', message: 'They will no longer be able to message you, and you will not be able to message them.', confirm: 'Block', danger: true },
  leave: { title: 'Leave group', message: 'You will stop receiving messages from this group.', confirm: 'Leave', danger: true },
};

function Notice({ icon: Icon, children, action }) {
  return (
    <div className="flex items-center justify-center gap-3 border-t border-slate-200 bg-white px-4 py-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <Icon className="h-5 w-5 shrink-0" /><span>{children}</span>{action}
    </div>
  );
}

export default function ChatWindow({ draft = false }) {
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user);
  const chat = useChatStore((s) => s.activeChat);
  const draftUser = useChatStore((s) => s.draftUser);
  const thread = useChatStore((s) => (s.activeChatId ? s.threads[s.activeChatId] : undefined));
  const typingMap = useChatStore((s) => (s.activeChatId ? s.typing[s.activeChatId] : undefined));
  const blockedUsers = useChatStore((s) => s.blockedUsers);
  const store = useChatStore.getState; // actions only, read lazily

  const composer = useRef(null);
  const [lightbox, setLightbox] = useState(null);
  const [confirm, setConfirm] = useState(null); // { type } | { message, forEveryone }
  const [info, setInfo] = useState(false);
  const [dragging, setDragging] = useState(false);

  const otherUser = chat?.user || draftUser;
  const isGroup = chat?.type === 'group';
  const isBlocked = !!otherUser && blockedUsers.some((u) => u.id === otherUser.id);

  const typingText = useMemo(() => {
    const ids = Object.keys(typingMap || {}).filter((id) => id !== me.id);
    if (!ids.length) return '';
    if (!isGroup) return 'typing…';
    const names = ids.map((id) => chat.members.find((m) => m.id === id)?.name?.split(' ')[0]).filter(Boolean);
    return `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'} typing…`;
  }, [typingMap, isGroup, chat, me.id]);

  const handleSend = useCallback(async (payload) => {
    if (draft) {
      try {
        const chatId = await store().sendDraft(payload);
        navigate(`/chat/${chatId}`, { replace: true });
        return true;
      } catch (err) { toast.error(getErrorMessage(err)); return false; }
    }
    store().sendMessage(payload); // optimistic: the bubble shows progress and a retry button on failure
    return true;
  }, [draft, navigate, store]);

  const runAction = (type) => {
    const s = store();
    if (type === 'favourite') s.setPreference(chat.id, { isFavourite: !chat.isFavourite });
    else if (type === 'mute') s.setPreference(chat.id, { isMuted: !chat.isMuted });
    else if (type === 'unblock') s.unblockUser(otherUser.id);
    else setConfirm({ type });
  };

  const confirmAction = async () => {
    const s = store();
    const { type } = confirm;
    if (type === 'clear') await s.clearChat(chat.id);
    else if (type === 'delete') { if (await s.deleteChat(chat.id)) navigate('/'); }
    else if (type === 'block') await s.blockUser(otherUser);
    else if (type === 'leave') { try { await s.leaveGroup(chat.id); toast.success('You left the group'); navigate('/'); } catch (err) { toast.error(getErrorMessage(err)); } }
  };

  if (!draft && !chat) return <div className="flex flex-1 items-center justify-center"><Spinner label="Opening chat…" /></div>;

  const iAmInitiator = chat?.type === 'direct' && chat.status === 'pending' && !chat.isRequest;
  const alreadySent = iAmInitiator && !!thread?.items.some((m) => m.sender.id === me.id && m.status !== 'failed');
  const declined = chat?.type === 'direct' && chat.status === 'rejected' && !chat.isRequest;

  let notice = null;
  if (isBlocked) notice = <Notice icon={ShieldOff} action={<Button size="sm" variant="outline" onClick={() => store().unblockUser(otherUser.id)}>Unblock</Button>}>You blocked {otherUser.name}. Unblock to send messages.</Notice>;
  else if (declined) notice = <Notice icon={UserX}>{chat.name} declined your message request.</Notice>;
  else if (alreadySent) notice = <Notice icon={Hourglass}>Waiting for {chat.name} to accept. You can send more once they accept your request.</Notice>;

  const hint = draft ? `Say hi to ${draftUser?.name}. Until they accept, you can send only one message — make it count.` : undefined;

  return (
    <section
      className="relative flex h-full min-w-0 flex-1 flex-col"
      onDragOver={(e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (!notice) composer.current?.addFiles(e.dataTransfer.files); }}
    >
      <ChatHeader chat={chat} draftUser={draft ? draftUser : null} typingText={typingText} isBlocked={isBlocked} onInfo={() => setInfo(true)} onAction={runAction} />

      {chat?.isRequest && (
        <RequestBanner name={chat.name}
          onAccept={() => store().respondToRequest(chat.id, true)}
          onDecline={async () => { if (await store().respondToRequest(chat.id, false)) navigate('/'); }}
          onBlock={async () => { if (await store().blockUser(chat.user)) { await store().respondToRequest(chat.id, false); navigate('/'); } }} />
      )}

      {draft
        ? <div className="chat-bg flex min-h-0 flex-1 items-center justify-center p-6"><div className="max-w-xs rounded-2xl bg-white/90 p-5 text-center text-sm text-slate-600 shadow-sm dark:bg-slate-800/90 dark:text-slate-300">{hint}</div></div>
        : <MessageList key={chat.id} thread={thread} meId={me.id} isGroup={isGroup}
            onLoadOlder={() => store().loadMessages(chat.id, { older: true })}
            onDelete={(message, forEveryone) => setConfirm({ message, forEveryone })}
            onRetry={(m) => store().retryMessage(chat.id, m.tempId)}
            onDiscard={(m) => store().discardMessage(chat.id, m.tempId)}
            onOpenImage={(attachment, src) => setLightbox({ name: attachment.name, src })} />}

      {notice || <Composer ref={composer} onSend={handleSend} onTyping={(v) => chat && emitTyping(chat.id, v)} placeholder={draft ? `Message ${draftUser?.name}…` : 'Type a message'} />}

      {dragging && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center border-4 border-dashed border-brand-400 bg-brand-500/10 text-lg font-semibold text-brand-700 backdrop-blur-[1px] dark:text-brand-200">Drop files to attach</div>}
      {info && isGroup && <GroupInfoPanel chat={chat} meId={me.id} onClose={() => setInfo(false)} onLeave={() => { setInfo(false); setConfirm({ type: 'leave' }); }} />}
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />

      {confirm?.type && (
        <ConfirmDialog open title={CONFIRMS[confirm.type].title} message={CONFIRMS[confirm.type].message} confirmLabel={CONFIRMS[confirm.type].confirm} danger={CONFIRMS[confirm.type].danger}
          onClose={() => setConfirm(null)} onConfirm={confirmAction} />
      )}
      {confirm?.message && (
        <ConfirmDialog open danger={confirm.forEveryone} title={confirm.forEveryone ? 'Delete for everyone' : 'Delete for me'}
          message={confirm.forEveryone ? 'This message will be removed for everyone in this chat.' : 'This message will be removed only for you.'}
          confirmLabel="Delete" onClose={() => setConfirm(null)} onConfirm={() => store().deleteMessage(chat.id, confirm.message.id, confirm.forEveryone)} />
      )}
    </section>
  );
}
