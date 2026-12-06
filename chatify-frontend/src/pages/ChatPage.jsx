import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ChatWindow from '../components/chat/ChatWindow';
import { useChatStore } from '../store/chatStore';

// Route: /chat/:chatId (existing chat) and /chat/new (draft with a user you have no chat with yet)
export default function ChatPage({ draft = false }) {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const draftUser = useChatStore((s) => s.draftUser);

  useEffect(() => {
    if (draft) {
      if (!draftUser) navigate('/', { replace: true });
      return undefined;
    }
    let cancelled = false;
    useChatStore.getState().openChat(chatId).then((ok) => { if (ok === false && !cancelled) navigate('/', { replace: true }); });
    return () => { cancelled = true; };
  }, [chatId, draft]); // eslint-disable-line react-hooks/exhaustive-deps

  return <ChatWindow draft={draft} key={draft ? 'draft' : chatId} />;
}
