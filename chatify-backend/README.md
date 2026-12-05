# Chat System Backend

Secure real-time chat backend built with **Node.js, Express, MongoDB (Mongoose) and Socket.IO**.

## Features

- Sign-up with name, email, username, phone and password, verified by an **email OTP** (user is logged in right after verifying)
- Login by email / username / phone, **JWT access token + rotating refresh tokens** (reuse detection), logout / logout-all
- Forgot / reset password with OTP (all sessions are revoked after a reset)
- **User search** by username (prefix match)
- **Message-request rule:** a user who is unknown to the recipient can send **only one message** until the recipient accepts (or replies). Rejected requests stay blocked.
- Chat list with sections: `all`, `unread`, `favourites`, `groups`, `muted` (+ `requests` for pending message requests)
- Favourite / mute, clear chat, delete chat (reappears on a new message), block / unblock
- Send **images and files** (type allow-list, size limit, random file names, authenticated downloads)
- Group chats (admin / member roles, add / remove / leave, rename)
- Delete message for me / for everyone
- Settings: change name, password; change **username / phone / email with OTP verification**
- Real-time events (Socket.IO): new message, accepted request, typing, read, deleted
- Security: bcrypt (12 rounds), hashed OTPs and refresh tokens, helmet, CORS, rate limiting, zod validation, role-based authorization (`user` / `admin`), membership checks on every chat resource

## Quick start

```bash
npm install
cp .env.example .env        # then edit the secrets
npm run dev                 # or: npm start
```

Requires Node 18+ and a running MongoDB (`MONGO_URI` in `.env`).

> **OTP emails:** leave `SMTP_HOST` empty during development and the OTP is **printed in the server console** (`[DEV MAIL] ... OTP=123456`). For real emails fill in the `SMTP_*` variables (Gmail, Brevo, Mailtrap, SES ...).

## Project structure

```
server.js                  entry point (HTTP + Socket.IO + graceful shutdown)
src/
  app.js                   express app (helmet, cors, limits, routes, error handling)
  config/                  env + database connection
  models/                  User, Otp, RefreshToken, Conversation, Message
  validators/              zod schemas
  middlewares/             auth (authenticate/authorize), validate, upload, rate limiter, errors
  services/                otp, token, chat (all chat business rules)
  controllers/             thin request handlers
  routes/                  route definitions
  sockets/                 Socket.IO auth + events
uploads/                   uploaded files (git-ignored)
```

## API

Base URL: `http://localhost:5000/api`. All responses look like `{ success, message?, data? }`; errors like `{ success:false, message, errors? }`.
Protected routes need `Authorization: Bearer <accessToken>`.

### Auth
| Method | Endpoint | Body |
|---|---|---|
| POST | `/auth/register` | `name, email, username, phone, password` -> OTP emailed |
| POST | `/auth/verify-otp` | `email, otp` -> returns `user, accessToken, refreshToken` |
| POST | `/auth/resend-otp` | `email` |
| POST | `/auth/login` | `identifier` (email/username/phone), `password` |
| POST | `/auth/refresh` | `refreshToken` -> new token pair (old one is invalidated) |
| POST | `/auth/logout` | `refreshToken` |
| POST | `/auth/logout-all` | (auth) |
| POST | `/auth/forgot-password` | `email` |
| POST | `/auth/reset-password` | `email, otp, newPassword` |

### Users & settings
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/users/me` | current user |
| PATCH | `/users/me` | `{ name }` |
| PATCH | `/users/me/password` | `{ currentPassword, newPassword }` -> returns fresh tokens |
| POST | `/users/me/change/request` | `{ field: "email"\|"username"\|"phone", value }` -> sends OTP (to the **new** email for email changes, otherwise to the current email) |
| POST | `/users/me/change/confirm` | `{ otp }` applies the change |
| GET | `/users/search?q=john` | find users by username |
| POST / DELETE | `/users/:userId/block` | block / unblock |
| GET | `/users/blocked` | blocked users |
| GET | `/users` | **admin only**, paginated user list |

### Chats
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/chats?section=all\|unread\|favourites\|groups\|muted\|requests&search=&page=&limit=` | chat list |
| GET | `/chats/:chatId` | chat details |
| POST | `/chats/direct/:userId/messages` | start/continue a chat with a user. `multipart/form-data` (`text`, `files`) or JSON (`text`) |
| POST | `/chats/:chatId/messages` | send a message (same body) |
| GET | `/chats/:chatId/messages?limit=30&before=<ISO date>` | history, oldest->newest; use `nextBefore` for older pages |
| DELETE | `/chats/:chatId/messages/:messageId?forEveryone=true` | delete a message |
| POST | `/chats/:chatId/accept` / `/reject` | respond to a message request |
| POST | `/chats/:chatId/read` | mark as read |
| PATCH | `/chats/:chatId/preferences` | `{ isFavourite?, isMuted? }` |
| POST | `/chats/:chatId/clear` | clear history (only for you) |
| DELETE | `/chats/:chatId` | delete chat (only for you) |
| POST | `/chats/group` | `{ name, memberIds: [] }` |
| PATCH | `/chats/:chatId/group` | `{ name }` (admin) |
| POST | `/chats/:chatId/members` | `{ memberIds }` (admin) |
| DELETE | `/chats/:chatId/members/:userId` | remove member (admin) |
| POST | `/chats/:chatId/leave` | leave group |

### Files
`GET /files/:filename` (authenticated) - only members of the chat the file was sent in can download it. Attachment `url`s returned by the API point here. Because this needs the `Authorization` header, fetch the file as a blob from your client.

Allowed types: JPEG/PNG/GIF/WebP, PDF, TXT, ZIP, Word/Excel/PowerPoint, MP3/OGG/WAV, MP4/WebM. Max 10 MB per file and 5 files per message (configurable).

### Real-time (Socket.IO)
```js
const socket = io('http://localhost:5000', { auth: { token: accessToken } });
socket.on('message:new',     ({ chatId, message }) => {});
socket.on('chat:accepted',   ({ chatId }) => {});
socket.on('chat:updated',    ({ chatId }) => {});   // group changes
socket.on('messages:read',   ({ chatId, userId }) => {});
socket.on('message:deleted', ({ chatId, messageId }) => {});
socket.on('typing',          ({ chatId, userId, isTyping }) => {});
socket.emit('typing', { chatId, isTyping: true });
```

## How the "unknown user" rule works

1. Alice messages Bob for the first time -> a chat with status `pending` is created, Alice's single message is stored.
2. Alice tries to send another message -> `403` until Bob decides.
3. Bob sees it under `section=requests` (`isRequest: true`). He can **accept** (chat becomes normal for both), **reject** (Alice can never message again in that chat), or simply **reply** (counts as accepting).

## Notes for production

- Set strong `JWT_*` secrets, `NODE_ENV=production`, real `SMTP_*` and a specific `CLIENT_ORIGIN`.
- Refresh tokens rotate on every use; re-using an old one revokes all sessions of that user.
- Files are stored on local disk (`UPLOAD_DIR`). To scale horizontally, swap `src/middlewares/upload.js` and `file.controller.js` for S3/GCS storage and use the Socket.IO Redis adapter.
- Redis is not required. It can be added later for the Socket.IO adapter or caching without touching the API.
