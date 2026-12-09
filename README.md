# VibeShort — Full-Stack Short Video Social Platform

VibeShort is a full-stack short-video social network inspired by TikTok, built with **React + TypeScript + Tailwind CSS**, **Node.js + Express.js + Socket.IO**, and **MySQL + Prisma ORM**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express.js, TypeScript, Prisma ORM, Socket.IO, Zod, Multer, Helmet, CORS, Express Rate Limit, Pino
- **Database:** MySQL (17+ relational tables managed via Prisma)
- **Auth & Security:** JWT Access Tokens, HttpOnly Refresh Token rotation, bcryptjs password hashing, account lockout protection, magic-byte file validation (MP4/WebM)

---

## Project Structure

```
VibeShort/
├── client/                 # React + TypeScript + Vite Frontend
│   ├── index.html
│   └── src/
│       ├── components/     # VideoCard, AuthModal, CommentDrawer, ShareModal, ReportModal
│       ├── contexts/       # AuthContext, SocketContext
│       ├── layouts/        # Responsive 3-tier AppLayout (Desktop / Tablet / Mobile)
│       ├── pages/          # Home, Explore, Following, Upload, VideoDetail, Search, Profile, Notifications, Messages, Settings, Admin
│       ├── services/       # API client with auto-refresh & XHR upload progress
│       ├── types/          # Shared TypeScript interfaces
│       └── utils/          # Formatting helpers
├── server/                 # Node.js + Express + Socket.IO Backend
│   ├── prisma/
│   │   ├── schema.prisma   # MySQL database schema
│   │   └── seed.ts         # Admin & sample data seeder
│   └── src/
│       ├── config/         # env, prisma, logger
│       ├── controllers/    # auth, user, video, comment, search, message, notification, report, admin
│       ├── middlewares/    # auth, error, rateLimit, upload (magic-byte check)
│       ├── routes/         # RESTful API route definitions
│       ├── services/       # recommendation scoring, notification dispatcher
│       ├── sockets/        # Socket.IO realtime chat & notifications
│       ├── utils/          # JWT & AppError helpers
│       └── validators/     # Zod request validation schemas
├── .env.example
├── .gitignore
└── package.json
```

---

## Installation & Setup Guide

### 1. Prerequisites
- **Node.js** >= 20.x
- **MySQL** >= 8.0

### 2. Create MySQL Database
Log in to your MySQL server and create the database:
```sql
CREATE DATABASE vibeshort CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in the root directory (or `server/.env`):
```bash
cp .env.example .env
```
Update `DATABASE_URL` and JWT secrets in `.env`:
```env
DATABASE_URL="mysql://root:your_password@localhost:3306/vibeshort"
JWT_ACCESS_SECRET="your-strong-random-access-secret-32chars"
JWT_REFRESH_SECRET="your-strong-random-refresh-secret-32chars"
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Run Prisma Migration & Seed Database
Generate Prisma Client, apply migrations to MySQL, and seed the Admin account + sample creators/videos:
```bash
npm run prisma:generate
npx --workspace=server prisma migrate dev --name init
npm run prisma:seed
```

Default seeded Admin account (configured via `.env`):
- **Email:** `admin@vibeshort.app`
- **Username:** `admin`
- **Password:** `Admin@VibeShort2026!` *(change in production)*

### 6. Start Development Servers
Run both Backend (`http://localhost:5000`) and Frontend (`http://localhost:5173`) concurrently:
```bash
npm run dev
```
Or run them separately:
```bash
npm run dev:server
npm run dev:client
```

### 7. Open the Website
- Frontend: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/health`
- Admin Console: `http://localhost:5173/admin` (sign in with Admin account)

---

## API Verification Quick Check
- `GET /api/health` — Verify server status
- `POST /api/auth/register` & `POST /api/auth/login` — Account auth & HttpOnly refresh cookie
- `GET /api/videos/feed?tab=for-you` — Personalized recommendation feed
- `POST /api/videos` — Multipart MP4/WebM upload with magic-byte validation
- `GET /api/videos/stream/:filename` — HTTP Range (`206 Partial Content`) video streaming
- `GET /api/admin/dashboard` — Admin-only analytics (returns `403` for non-admin users)

---

## Production Build & Deployment
1. Build both server and client:
   ```bash
   npm run build
   ```
2. Set `NODE_ENV=production` and configure HTTPS, secure cookies, and a reverse proxy (Nginx / Caddy) forwarding `/api`, `/uploads`, and `/socket.io` to the Node.js server (`server/dist/app.js`).
3. For scalable media storage in production, mount or sync `server/uploads` to S3-compatible object storage + CDN.
