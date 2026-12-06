const origin = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const API_BASE = `${origin}/api`;
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || origin || (typeof window !== 'undefined' ? window.location.origin : '');

export const LIMITS = {
  maxFiles: Number(import.meta.env.VITE_MAX_FILES) || 5,
  maxFileMb: Number(import.meta.env.VITE_MAX_FILE_MB) || 10,
  messageLength: 4000,
  otpResendSeconds: 60,
};

// Keep in sync with the backend upload allow-list.
export const ALLOWED_MIME = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'text/plain', 'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/mpeg', 'audio/ogg', 'audio/wav', 'video/mp4', 'video/webm',
];

export const SECTIONS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'favourites', label: 'Favourites' },
  { key: 'groups', label: 'Groups' },
  { key: 'muted', label: 'Muted' },
  { key: 'requests', label: 'Requests' },
];
