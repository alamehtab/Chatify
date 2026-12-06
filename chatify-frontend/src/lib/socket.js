import { io } from 'socket.io-client';
import { SOCKET_URL } from './config';
import { tokenStorage } from './tokenStorage';
import { refreshTokens } from '../api/client';

let socket = null;
let authRetries = 0;

// One shared connection. The access token is read on every (re)connect so it is always current.
export function connectSocket() {
  if (socket) return socket;

  socket = io(SOCKET_URL, {
    auth: (cb) => cb({ token: tokenStorage.getAccess() }),
    transports: ['websocket', 'polling'],
    reconnectionDelayMax: 5000,
  });

  socket.on('connect', () => { authRetries = 0; });

  // The server rejects expired tokens with "Unauthorized": refresh once, then reconnect manually.
  socket.on('connect_error', async (err) => {
    if (err.message !== 'Unauthorized' || authRetries >= 2) return;
    authRetries += 1;
    try {
      await refreshTokens();
      socket.connect();
    } catch {
      /* the API client logs the user out if the session is really gone */
    }
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

export const emitTyping = (chatId, isTyping) => socket?.connected && socket.emit('typing', { chatId, isTyping });
