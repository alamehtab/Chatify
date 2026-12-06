const sameDay = (a, b) => a.toDateString() === b.toDateString();

export const initials = (name) =>
  (name || '?').trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || '').join('') || '?';

const PALETTE = ['bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-emerald-500', 'bg-teal-500', 'bg-sky-500', 'bg-indigo-500', 'bg-violet-500', 'bg-fuchsia-500', 'bg-pink-500'];
export const avatarColor = (seed = '') => {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
};

export const formatTime = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function formatChatTime(d) {
  if (!d) return '';
  const date = new Date(d);
  const now = new Date();
  if (sameDay(date, now)) return formatTime(date);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';
  if (now - date < 6 * 864e5) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: date.getFullYear() !== now.getFullYear() ? '2-digit' : undefined });
}

export function formatDayLabel(d) {
  const date = new Date(d);
  const now = new Date();
  if (sameDay(date, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

export function formatLastSeen(d) {
  if (!d) return '';
  const date = new Date(d);
  const now = new Date();
  if (sameDay(date, now)) return `last seen today at ${formatTime(date)}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return `last seen yesterday at ${formatTime(date)}`;
  return `last seen ${date.toLocaleDateString([], { day: 'numeric', month: 'short' })}`;
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function lastMessagePreview(chat, meId) {
  const lm = chat.lastMessage;
  if (!lm) return '';
  const prefix = lm.sender === meId ? 'You: ' : '';
  if (lm.isDeleted) return `${prefix}🚫 This message was deleted`;
  if (lm.text) return `${prefix}${lm.text}`;
  return `${prefix}${lm.type === 'image' ? '📷 Photo' : '📎 File'}`;
}

export const dayKey = (d) => new Date(d).toDateString();
