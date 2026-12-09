# VibeShort System Architecture

## 1. High-Level Overview
VibeShort follows a modular monorepo full-stack architecture:
- **Client (`client/`)**: React 19 + TypeScript + Tailwind CSS v4 + Vite SPA.
- **Server (`server/`)**: Node.js + Express.js + TypeScript REST API & Socket.IO realtime server.
- **Database**: MySQL 8.0 managed with Prisma ORM (20 relational models + generated SQL migrations).

## 2. Database Design (MySQL)
Core tables defined in `server/prisma/schema.prisma` and `server/prisma/migrations/20261209000000_init/migration.sql`:
- **Identity & Security**: `users`, `refresh_tokens`, `user_settings`, `blocks`
- **Media & Discovery**: `videos`, `hashtags`, `video_hashtags`, `views`, `saved_videos`, `search_histories`
- **Social Graph & Engagement**: `follows`, `likes`, `comments`, `comment_likes`
- **Realtime Communication**: `conversations`, `conversation_members`, `messages`, `notifications`
- **Moderation & Admin**: `reports`, `system_configs`

## 3. Video Pipeline & Streaming
1. Client validates MIME type and size against `/api/config/upload` (configurable by Admin).
2. Server receives multipart upload via Multer into `server/uploads/videos` and `server/uploads/thumbnails`.
3. Server inspects actual file **magic bytes** (`ftyp` for MP4, `1A 45 DF A3` EBML header for WebM) and rejects spoofed files.
4. Videos are streamed via `GET /api/videos/stream/:filename` with **HTTP Range Requests (`206 Partial Content`)** for instant scrubbing and low memory overhead.
5. Frontend `VideoCard` uses `IntersectionObserver` (`threshold: 0.65`) to play only the active video in view and pause off-screen videos.

## 4. Recommendation Scoring Algorithm ("For You")
Implemented in `server/src/services/video.service.ts`:
- **Engagement**: `likes * 3 + comments * 4 + views * 0.4 + shares * 5`
- **Freshness decay**: `40 / (ageHours + 2)^0.65`
- **Creator affinity**: `+18` if viewer follows the author
- **Interest affinity**: `+12` per matching hashtag from the viewer's liked videos
- **Deduplication**: `-35` penalty for videos already watched by the user

## 5. Security Controls
- `bcryptjs` (12 salt rounds) password hashing; never returned in API responses
- Short-lived JWT access tokens + rotating HttpOnly refresh tokens stored hashed in MySQL
- Brute-force protection (temporary 15-minute lockout after 5 failed logins) + Express Rate Limiting
- Origin/Referer CSRF guard on cookie-authenticated endpoints (`/api/auth/refresh`, `/api/auth/logout`)
- Zod input validation on all mutations + Prisma parameterized queries
- Role-based access control (`USER`, `ADMIN`) enforced at backend middleware (`requireRole('ADMIN')`)
- Socket.IO JWT handshake authentication, conversation membership verification, and per-user message rate limiting
