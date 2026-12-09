# VibeShort REST API & Socket.IO Reference

All JSON responses follow a unified envelope:
```json
{ "success": true, "data": { ... } }
{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }
```

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Create account (`displayName`, `username`, `email`, `password`, `confirmPassword`)
- `POST /api/auth/login` — Login via email or username (`identifier`, `password`, `rememberMe`)
- `POST /api/auth/refresh` — Rotate HttpOnly refresh cookie & issue new access token
- `POST /api/auth/logout` — Revoke refresh token & clear cookie
- `POST /api/auth/forgot-password` — Request password reset (non-enumerating response)
- `POST /api/auth/reset-password` — Reset password using token
- `POST /api/auth/change-password` — Change password (authenticated)
- `GET /api/auth/me` — Get current user profile & settings
- `GET /api/auth/sessions` — List active login sessions
- `DELETE /api/auth/sessions/:id` — Revoke a specific session

## Users (`/api/users`)
- `GET /api/users/:username` — Public user profile + counts + follow/block status
- `PATCH /api/users/me` — Update `displayName` & `bio`
- `POST /api/users/me/avatar` — Upload avatar image (`multipart/form-data`)
- `POST /api/users/me/cover` — Upload cover image (`multipart/form-data`)
- `GET /api/users/me/settings` / `PATCH /api/users/me/settings` — Privacy & notification settings
- `GET /api/users/me/blocks` — List blocked users
- `DELETE /api/users/me` — Permanently delete own account & media
- `GET /api/users/:id/followers` / `GET /api/users/:id/following` — Paginated lists
- `POST /api/users/:id/follow` / `DELETE /api/users/:id/follow` — Follow / Unfollow
- `POST /api/users/:id/block` / `DELETE /api/users/:id/block` — Block / Unblock

## Videos & Comments (`/api/videos`, `/api/comments`)
- `GET /api/videos/feed?tab=for-you|following|trending|latest&page=1&limit=5`
- `GET /api/videos/following` / `GET /api/videos/trending` / `GET /api/videos/explore`
- `GET /api/videos/user/:username?tab=posted|liked|saved|private`
- `GET /api/videos/stream/:filename` — HTTP Range video stream (`206 Partial Content`)
- `POST /api/videos` — Upload video + optional thumbnail (`multipart/form-data`)
- `GET /api/videos/:id` — Video detail + related videos
- `PATCH /api/videos/:id` / `DELETE /api/videos/:id` — Edit / Delete (owner or admin)
- `POST /api/videos/:id/view` — Record view + watchSeconds
- `POST /api/videos/:id/like` / `DELETE /api/videos/:id/like`
- `POST /api/videos/:id/save` / `DELETE /api/videos/:id/save`
- `POST /api/videos/:id/share` — Increment share counter
- `GET /api/videos/:id/comments` / `POST /api/videos/:id/comments`
- `PATCH /api/comments/:id` / `DELETE /api/comments/:id` / `POST /api/comments/:id/like`

## Search, Messages, Notifications & Reports
- `GET /api/search?q=...&page=1` — Unified search (users, videos, hashtags)
- `GET /api/search/users`, `/videos`, `/hashtags`, `/suggestions`, `/history`, `DELETE /api/search/history`
- `GET /api/conversations`, `POST /api/conversations`
- `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`
- `POST /api/reports` — Report `VIDEO`, `COMMENT`, or `USER`

## Admin (`/api/admin` — `ADMIN` role required)
- `GET /api/admin/dashboard` — Platform KPIs & 7-day growth chart
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `DELETE /api/admin/users/:id`
- `GET /api/admin/videos`, `PATCH /api/admin/videos/:id/status`, `DELETE /api/admin/videos/:id`
- `GET /api/admin/comments`, `DELETE /api/admin/comments/:id`
- `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`
- `GET /api/admin/config`, `PATCH /api/admin/config`

## Socket.IO Events
- Handshake: `{ auth: { token: "<JWT>" } }`
- Client → Server: `conversation:join`, `conversation:leave`, `message:typing`, `message:send`
- Server → Client: `message:new`, `message:typing`, `message:read`, `conversation:updated`, `notification:new`, `user:presence`
