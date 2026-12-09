import http from 'http';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { logger } from './config/logger';
import { apiLimiter } from './middlewares/rateLimit.middleware';
import { errorHandler } from './middlewares/error.middleware';
import { ensureUploadDirs } from './middlewares/upload.middleware';
import { initSocketIO } from './sockets';

import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import videoRoutes from './routes/video.routes';
import commentRoutes from './routes/comment.routes';
import searchRoutes from './routes/search.routes';
import messageRoutes from './routes/message.routes';
import notificationRoutes from './routes/notification.routes';
import reportRoutes from './routes/report.routes';
import adminRoutes from './routes/admin.routes';

ensureUploadDirs();

const app = express();
const httpServer = http.createServer(app);

// Trust reverse proxy headers (Render, Railway, Nginx) for rate limiting & secure cookies
app.set('trust proxy', 1);

// Security & Core Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use('/api', apiLimiter);

// Static files for thumbnails, avatars, covers
app.use('/uploads', express.static(path.resolve(env.uploadDir)));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

// Public upload config endpoint (for frontend validation)
app.get('/api/config/upload', async (_req, res) => {
  const { prisma } = await import('./config/prisma');
  const cfg = await prisma.systemConfig.findUnique({ where: { id: 'default' } }).catch(() => null);
  res.json({
    success: true,
    data: {
      maxVideoSizeMb: cfg?.maxVideoSizeMb ?? env.maxVideoSizeMb,
      allowedMimeTypes: (cfg?.allowedMimeTypes ?? 'video/mp4,video/webm').split(','),
    },
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/conversations', messageRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// 404 fallback for API
app.use('/api/*', (_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'API endpoint not found' },
  });
});

// Serve built React frontend in production (single-service deployment)
const clientDistDir = path.resolve(process.cwd(), '../client/dist');
if (env.nodeEnv === 'production' && fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use(errorHandler);

// Initialize Socket.IO
initSocketIO(httpServer);

httpServer.listen(env.port, () => {
  logger.info(`VibeShort server running on http://localhost:${env.port}`);
});

export { app, httpServer };
