import { useNavigate } from 'react-router-dom';
import Modal from '../ui/Modal';
import UserSearch from './UserSearch';
import { useChatStore } from '../../store/chatStore';

export default function NewChatModal({ open, onClose }) {
  const navigate = useNavigate();
  const findDirectChat = useChatStore((s) => s.findDirectChat);
  const openDraft = useChatStore((s) => s.openDraft);

  const pick = async (user) => {
    onClose();
    const existing = await findDirectChat(user);
    if (existing) return navigate(`/chat/${existing}`);
    openDraft(user);
    return navigate('/chat/new');
  };

  return (
    <Modal open={open} onClose={onClose} title="New chat">
      <UserSearch onSelect={pick} />
    </Modal>
  );
}
