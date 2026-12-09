import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export const UPLOAD_SUBDIRS = {
  videos: path.join(env.uploadDir, 'videos'),
  thumbnails: path.join(env.uploadDir, 'thumbnails'),
  avatars: path.join(env.uploadDir, 'avatars'),
  covers: path.join(env.uploadDir, 'covers'),
};

export function ensureUploadDirs() {
  Object.values(UPLOAD_SUBDIRS).forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

ensureUploadDirs();

const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function createStorage(subdir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, subdir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.bin';
      const safeExt = ext.replace(/[^a-z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  });
}

export const uploadVideoMiddleware = multer({
  storage: createStorage(UPLOAD_SUBDIRS.videos),
  limits: {
    fileSize: env.maxVideoSizeMb * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
      return cb(new AppError('Only MP4 and WebM video files are supported', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

export const uploadVideoAndThumbMiddleware = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      ensureUploadDirs();
      if (file.fieldname === 'thumbnail') {
        cb(null, UPLOAD_SUBDIRS.thumbnails);
      } else {
        cb(null, UPLOAD_SUBDIRS.videos);
      }
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.bin';
      const safeExt = ext.replace(/[^a-z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: env.maxVideoSizeMb * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'video' && !ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
      return cb(new AppError('Only MP4 and WebM video files are supported', 400, 'INVALID_FILE_TYPE'));
    }
    if (file.fieldname === 'thumbnail' && !ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(new AppError('Thumbnail must be JPEG, PNG, or WebP', 400, 'INVALID_THUMBNAIL_TYPE'));
    }
    cb(null, true);
  },
});

export const uploadImageMiddleware = (type: 'avatars' | 'covers') =>
  multer({
    storage: createStorage(UPLOAD_SUBDIRS[type]),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
        return cb(new AppError('Image must be JPEG, PNG, or WebP', 400, 'INVALID_IMAGE_TYPE'));
      }
      cb(null, true);
    },
  });

/**
 * Inspects file magic bytes to verify it is genuinely an MP4 or WebM video.
 */
export async function verifyVideoMagicBytes(filePath: string): Promise<'video/mp4' | 'video/webm' | null> {
  const fd = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await fd.read(buffer, 0, 16, 0);
    if (bytesRead < 8) return null;

    // WebM / Matroska EBML header: 1A 45 DF A3
    if (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      return 'video/webm';
    }

    // MP4 / ISO Base Media File Format: bytes 4..7 == 'ftyp'
    if (
      buffer[4] === 0x66 &&
      buffer[5] === 0x74 &&
      buffer[6] === 0x79 &&
      buffer[7] === 0x70
    ) {
      return 'video/mp4';
    }

    return null;
  } finally {
    await fd.close();
  }
}

export async function safeUnlink(filePath: string | null | undefined) {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch {
    // Ignore if already deleted
  }
}
