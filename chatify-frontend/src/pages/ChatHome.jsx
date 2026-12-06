import { useEffect } from 'react';
import { MessageCircleMore, ShieldCheck } from 'lucide-react';
import { useChatStore } from '../store/chatStore';

export default function ChatHome() {
  // Landing here means no conversation is open (also covers back-navigation on phones).
  useEffect(() => { useChatStore.getState().closeChat(); }, []);

  return (
    <div className="chat-bg flex h-full flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-600 text-white shadow-xl shadow-brand-600/30"><MessageCircleMore className="h-10 w-10" /></div>
      <h2 className="text-2xl font-bold">Your messages</h2>
      <p className="max-w-sm text-slate-500 dark:text-slate-400">Pick a conversation from the list, or start a new one by searching for a username.</p>
      <p className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4" /> New contacts can send only one message until you accept.</p>
    </div>
  );
}
