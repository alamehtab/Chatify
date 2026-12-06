import { api } from './client';

// JSON when there are no files, multipart/form-data otherwise (field name must be "files").
function buildBody({ text, files = [] }) {
  if (!files.length) return { text: text || '' };
  const form = new FormData();
  if (text) form.append('text', text);
  files.forEach((file) => form.append('files', file));
  return form;
}

const uploadConfig = (onProgress) => ({
  timeout: 120000,
  onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)) : undefined,
});

export const list = (params) => api.get('/chats', { params });
export const get = (chatId) => api.get(`/chats/${chatId}`);
export const messages = (chatId, params) => api.get(`/chats/${chatId}/messages`, { params });
export const sendToUser = (userId, payload, onProgress) => api.post(`/chats/direct/${userId}/messages`, buildBody(payload), uploadConfig(onProgress));
export const sendToChat = (chatId, payload, onProgress) => api.post(`/chats/${chatId}/messages`, buildBody(payload), uploadConfig(onProgress));
export const deleteMessage = (chatId, messageId, forEveryone = false) =>
  api.delete(`/chats/${chatId}/messages/${messageId}`, { params: { forEveryone } });
export const accept = (chatId) => api.post(`/chats/${chatId}/accept`);
export const reject = (chatId) => api.post(`/chats/${chatId}/reject`);
export const markRead = (chatId) => api.post(`/chats/${chatId}/read`);
export const clear = (chatId) => api.post(`/chats/${chatId}/clear`);
export const remove = (chatId) => api.delete(`/chats/${chatId}`);
export const preferences = (chatId, prefs) => api.patch(`/chats/${chatId}/preferences`, prefs);

export const createGroup = (payload) => api.post('/chats/group', payload);
export const renameGroup = (chatId, name) => api.patch(`/chats/${chatId}/group`, { name });
export const addMembers = (chatId, memberIds) => api.post(`/chats/${chatId}/members`, { memberIds });
export const removeMember = (chatId, userId) => api.delete(`/chats/${chatId}/members/${userId}`);
export const leave = (chatId) => api.post(`/chats/${chatId}/leave`);

// Attachment URLs from the API look like "/api/files/<name>" and need the Authorization header.
export const fetchFile = (url) => api.get(url.replace(/^\/api/, ''), { responseType: 'blob' });
