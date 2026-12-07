# Chatify — chat frontend

React 18 + Vite + Tailwind CSS frontend for the **chat-backend** (Express / MongoDB / Socket.IO) project.
Every backend endpoint and socket event is wired up.

## Features

| Area | What you get |
|---|---|
| **Auth** | Register (name, email, username, phone, password + strength meter) → 6-box OTP verification (paste support, resend countdown) → auto-login. Login by email / username / phone. Forgot & reset password with OTP. |
| **Sessions** | Access + **rotating refresh tokens**, transparent refresh on 401 (single-flight, safe across tabs), automatic logout when the session is revoked, "log out from all devices". Socket reconnects with a refreshed token. |
| **Chats** | List with sections **All · Unread · Favourites · Groups · Muted · Requests** (live badges), server-side search, pagination, unread counters, last-message preview, typing indicator. |
| **Message-request rule** | Search any username and message them. Unknown users can send **one** message; the recipient gets a *Request* with **Accept / Decline / Block** (replying also accepts). The sender sees "waiting for acceptance"; declined/blocked states are handled. |
| **Messaging** | Optimistic sending with progress + retry/discard, emoji picker, multi-line, infinite scroll of history with scroll-position restore, day separators, delete for me / for everyone, realtime delivery (deduplicated). |
| **Files** | Attach (button, drag & drop, paste) up to 5 files, client-side type/size validation matching the backend, image thumbnails, lightbox, authenticated download (files are fetched as blobs because the API protects them). |
| **Chat actions** | Favourite, mute, clear chat, delete chat, block / unblock — all per-user, as in the backend. |
| **Groups** | Create, rename, add/remove members, leave, admin roles, member-only history for newcomers. |
| **Settings** | Edit name; change **username / email / phone with OTP** (email OTP goes to the new address); change password; blocked users; theme (light/dark/system); admin-only user list. |
| **UX** | Fully responsive (phone = list ⇄ chat screens), dark mode, toasts, loading/empty/error states, accessible labels & keyboard support. |

## Quick start

```bash
npm install
cp .env.example .env          # defaults work with the backend on http://localhost:5000
npm run dev                   # http://localhost:5173
```

Start the backend first (`npm run dev` in `chat-backend`). In development Vite proxies `/api` and `/socket.io` to the backend, so no CORS setup is needed.
While the backend has no SMTP configured, OTP codes are printed in the **backend console** (`[DEV MAIL] ... OTP=123456`).

### Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend origin. **Empty = same origin** (dev proxy / nginx). Set e.g. `https://api.example.com` for a separate API domain (then set the backend `CLIENT_ORIGIN` to this site). |
| `VITE_SOCKET_URL` | Socket.IO origin (defaults to `VITE_API_URL` or the current origin). |
| `VITE_DEV_PROXY_TARGET` | Dev proxy target (default `http://localhost:5000`). |
| `VITE_MAX_FILE_MB`, `VITE_MAX_FILES` | Must match the backend upload limits. |

## Scripts

| Command | |
|---|---|
| `npm run dev` | dev server with HMR |
| `npm run build` / `npm run preview` | production build in `dist/` and a local preview |
| `npm test` | 42 unit/component tests (Vitest + Testing Library) |
| `npm run test:integration` | 15 tests that run the real API modules/stores against a **running backend** (see below) |

## Production deployment

**Docker + nginx (recommended)** – serves the SPA and reverse-proxies the API and WebSockets on one origin:

```bash
docker build -t Chatify-frontend .
docker run -p 80:80 -e BACKEND_URL=http://your-backend:5000 Chatify-frontend
```

**Static hosting** – run `npm run build`, upload `dist/` and either proxy `/api` + `/socket.io` to the backend, or build with `VITE_API_URL=https://api.example.com`. Always configure an SPA fallback to `index.html`.

## Testing

* `npm test` – helpers/validators, the token-refresh interceptor (parallel 401s share one refresh), stores (optimistic send, dedupe, pagination, rollback), OTP input, composer rules, message bubbles, login/register forms.
* `npm run test:integration` – needs the backend running with: `OTP_RESEND_COOLDOWN_SECONDS=1 AUTH_RATE_LIMIT_MAX=1000` and no SMTP (it reads OTPs from the backend log: `BACKEND_LOG=/path/to/server.log`, default `/tmp/server.log`). Covers register/verify, refresh, requests, realtime socket, multipart upload/download, groups, blocking, OTP-verified settings changes, password reset.
* `e2e/browser_e2e.py` – real-browser (Selenium + Firefox) scenario with two users, one on a phone-sized viewport: signup → OTP → message request → accept → realtime chat → image upload → delete → favourites/mute → group → block → settings → dark mode → logout/login (41 checks).
* `e2e/browser_e2e_2.py` – second real-browser suite: forgot-password UI, Decline/Block of requests, loading older messages (41 messages, 30 per page), delete-for-me, clear/delete chat, group admin actions (rename/add/remove/leave/promotion), email/phone/password changes, logout-all, silent refresh of an expired access token, admin tab (44 checks).
* `e2e/browser_e2e_3.py` – OTP resend + cooldown, wrong OTP error, login with an unverified account, input limits matching the backend validators (9 checks).
* Both browser suites were also run against the production build behind **nginx** using the shipped `nginx/default.conf.template` (SPA fallback, `/api` proxy and WebSocket upgrade).
  Run them with `BASE_URL=http://127.0.0.1:4173 python3 e2e/browser_e2e.py` (needs `pip install selenium pymongo`, Firefox + geckodriver and the backend started with `OTP_RESEND_COOLDOWN_SECONDS=1 AUTH_RATE_LIMIT_MAX=1000`).

## Project structure

```
src/
  api/          axios client (auth header, refresh interceptor) + auth / users / chats modules
  store/        zustand stores: auth, chat (list, threads, realtime handlers), ui (theme)
  hooks/        useRealtime (socket → store), useBlobUrl (authenticated files), useDebounce, useCountdown
  lib/          config, token storage, socket, formatting, validators
  components/   ui/ (Button, Input, Modal, Menu, OtpInput …), chat/ (Sidebar, ChatWindow, Composer …), settings/
  pages/        Login, Register, VerifyOtp, ForgotPassword, ChatPage, ChatHome, Settings, NotFound
  test/         unit + integration tests
```

## Known behaviour & limits

* **"Log out from all devices"** revokes every refresh token immediately, but access tokens are stateless JWTs, so another device keeps working until its current access token expires (`JWT_ACCESS_EXPIRES`, 15 min by default).
* Unread/Requests badges are counts of *chats*, not of messages.
* Presence is "last seen" only (the backend does not expose online status).
* Not covered by automated tests: Safari/Chrome (Firefox only), real SMTP delivery, multi-tab refresh races (covered by a lock, unit-tested only for parallel requests), very large groups.

## Deployment checklist (backend side)

* **Rate limit behind NAT:** the backend's `authLimiter` (default 30 requests / 15 min / IP, `AUTH_RATE_LIMIT_MAX`) also covers `/auth/refresh`. If many users share one public IP (office, school, mobile carrier NAT) raise `AUTH_RATE_LIMIT_MAX` (e.g. 300) or exempt `/auth/refresh` from that limiter. The frontend does not log users out on a 429.
* Set `trust proxy` correctly (the backend uses `1`, which matches a single nginx in front) so limits apply per real client IP.
* Set `CLIENT_ORIGIN` to your site URL if the API is on a different domain than the frontend.
* `npm run test:integration` uses inline env vars (macOS/Linux/WSL/Git-Bash); on Windows CMD set `INTEGRATION=1` and `VITE_API_URL` manually first.

## Security notes

* Tokens live in `localStorage` (the backend returns refresh tokens in the JSON body). This is simple and works cross-origin, but any XSS could read them; the app renders all user content as text (no `dangerouslySetInnerHTML`). For stricter setups, move the refresh token to an httpOnly cookie on the backend.
* Uploaded files are never loaded via a public URL; they are downloaded with the user's token and shown from blob URLs.
