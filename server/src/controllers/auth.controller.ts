import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validator';

const REFRESH_COOKIE_NAME = 'vibeshort_rt';

function setRefreshCookie(res: Response, token: string, rememberMe = true) {
  const isProd = env.nodeEnv === 'production';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
    ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  });
}

function clearRefreshCookie(res: Response) {
  const isProd = env.nodeEnv === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
  });
}

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  email: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  coverUrl: true,
  role: true,
  status: true,
  createdAt: true,
};

export async function register(req: Request, res: Response) {
  const data = registerSchema.parse(req.body);

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: data.email }, { username: data.username }],
    },
    select: { email: true, username: true },
  });

  if (existing) {
    if (existing.email === data.email) {
      throw new AppError('Email is already registered', 409, 'EMAIL_EXISTS');
    }
    throw new AppError('Username is already taken', 409, 'USERNAME_EXISTS');
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  const user = await prisma.user.create({
    data: {
      username: data.username,
      email: data.email,
      displayName: data.displayName,
      passwordHash,
      settings: { create: {} },
    },
    select: SAFE_USER_SELECT,
  });

  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    username: user.username,
  });

  const { token: refreshToken, expiresAt } = signRefreshToken(user.id);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      userAgent: req.headers['user-agent']?.slice(0, 255) || null,
      ipAddress: req.ip || null,
      expiresAt,
    },
  });

  setRefreshCookie(res, refreshToken, true);

  res.status(201).json({
    success: true,
    data: { user, accessToken },
  });
}

export async function login(req: Request, res: Response) {
  const data = loginSchema.parse(req.body);
  const identifier = data.identifier.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { username: identifier }],
    },
  });

  if (!user) {
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new AppError(
      `Account temporarily locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).`,
      423,
      'ACCOUNT_TEMPORARILY_LOCKED'
    );
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError('Your account has been locked or suspended by an administrator', 403, 'ACCOUNT_RESTRICTED');
  }

  const passwordValid = await bcrypt.compare(data.password, user.passwordHash);
  if (!passwordValid) {
    const attempts = user.failedLoginAttempts + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: lockUntil ? 0 : attempts,
        lockedUntil: lockUntil,
      },
    });
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastActiveAt: new Date(),
    },
  });

  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    username: user.username,
  });

  const { token: refreshToken, expiresAt } = signRefreshToken(user.id);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      userAgent: req.headers['user-agent']?.slice(0, 255) || null,
      ipAddress: req.ip || null,
      expiresAt,
    },
  });

  setRefreshCookie(res, refreshToken, data.rememberMe);

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        coverUrl: user.coverUrl,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
      },
      accessToken,
    },
  });
}

export async function refresh(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (!token) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH');
  }

  const tokenHash = hashToken(token);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { select: SAFE_USER_SELECT } },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    clearRefreshCookie(res);
    throw new AppError('Refresh token revoked or expired', 401, 'REFRESH_REVOKED');
  }

  if (stored.user.status !== 'ACTIVE') {
    clearRefreshCookie(res);
    throw new AppError('Account restricted', 403, 'ACCOUNT_RESTRICTED');
  }

  // Rotate refresh token
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const nextRefresh = signRefreshToken(stored.user.id);
  await prisma.refreshToken.create({
    data: {
      userId: stored.user.id,
      tokenHash: hashToken(nextRefresh.token),
      userAgent: req.headers['user-agent']?.slice(0, 255) || null,
      ipAddress: req.ip || null,
      expiresAt: nextRefresh.expiresAt,
    },
  });

  const accessToken = signAccessToken({
    sub: stored.user.id,
    role: stored.user.role,
    username: stored.user.username,
  });

  setRefreshCookie(res, nextRefresh.token, true);

  res.json({
    success: true,
    data: {
      user: stored.user,
      accessToken,
    },
  });
}

export async function logout(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (token) {
    await prisma.refreshToken
      .updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out successfully' });
}

export async function forgotPassword(req: Request, res: Response) {
  const data = forgotPasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email } });

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash: hashToken(rawToken),
        resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    // In production, send rawToken via email provider. Never disclose account existence in response.
  }

  res.json({
    success: true,
    message: 'If an account with that email exists, password reset instructions have been sent.',
  });
}

export async function resetPassword(req: Request, res: Response) {
  const data = resetPasswordSchema.parse(req.body);
  const tokenHash = hashToken(data.token);

  const user = await prisma.user.findFirst({
    where: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { gt: new Date() },
    },
  });

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400, 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  clearRefreshCookie(res);
  res.json({ success: true, message: 'Password has been reset successfully' });
}

export async function changePassword(req: Request, res: Response) {
  const data = changePasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(data.newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  res.json({ success: true, message: 'Password updated successfully' });
}

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      ...SAFE_USER_SELECT,
      settings: true,
      _count: {
        select: {
          followers: true,
          following: true,
          videos: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  res.json({ success: true, data: user });
}

export async function getSessions(req: Request, res: Response) {
  const sessions = await prisma.refreshToken.findMany({
    where: {
      userId: req.user!.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: sessions });
}

export async function revokeSession(req: Request, res: Response) {
  const sessionId = String(req.params.id);
  const result = await prisma.refreshToken.updateMany({
    where: { id: sessionId, userId: req.user!.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  if (result.count === 0) {
    throw new AppError('Session not found', 404, 'NOT_FOUND');
  }

  res.json({ success: true, message: 'Session revoked' });
}
