import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const resolvedClientUrl =
  process.env.CLIENT_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : undefined) ||
  'http://localhost:5173';

const allowedOrigins = Array.from(
  new Set([
    ...resolvedClientUrl.split(',').map((s) => s.trim()).filter(Boolean),
    'https://vibeshort-pi.vercel.app',
    'https://lehau290.github.io',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
);

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: resolvedClientUrl,
  allowedOrigins,
  databaseUrl: process.env.DATABASE_URL || 'mysql://root:password@localhost:3306/vibeshort',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'vibeshort-dev-access-secret-key-change-in-prod-32c',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'vibeshort-dev-refresh-secret-key-change-in-prod-32c',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  maxVideoSizeMb: Number(process.env.MAX_VIDEO_SIZE_MB || 100),
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads'),
  adminEmail: process.env.ADMIN_EMAIL || 'admin@vibeshort.app',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@VibeShort2026!',
  adminDisplayName: process.env.ADMIN_DISPLAY_NAME || 'VibeShort Admin',
};
