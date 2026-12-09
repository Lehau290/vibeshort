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
    ...env.allowedOrigins,
    `http://localhost:${env.port}`,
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
