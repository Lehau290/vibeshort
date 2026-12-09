import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

/**
 * Verifies Origin / Referer on cookie-authenticated endpoints to mitigate CSRF.
 */
export function csrfOriginGuard(req: Request, _res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  const allowedOrigins = new Set([
    env.clientUrl,
    `http://localhost:${env.port}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);

  if (origin && !allowedOrigins.has(origin)) {
    return next(new AppError('Invalid request origin (CSRF protection)', 403, 'CSRF_BLOCKED'));
  }

  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowedOrigins.has(refOrigin)) {
        return next(new AppError('Invalid request referer (CSRF protection)', 403, 'CSRF_BLOCKED'));
      }
    } catch {
      return next(new AppError('Malformed referer header', 403, 'CSRF_BLOCKED'));
    }
  }

  next();
}
