import path from 'path';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import { safeUnlink } from '../middlewares/upload.middleware';
import {
  adminResolveReportSchema,
  adminSystemConfigSchema,
  adminUpdateUserStatusSchema,
  adminUpdateVideoStatusSchema,
} from '../validators/admin.validator';

export async function getDashboard(req: Request, res: Response) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalVideos,
    totalViews,
    totalLikes,
    totalComments,
    newUsers7d,
    newVideos7d,
    pendingReports,
    recentUsers,
    recentVideos,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.video.count(),
    prisma.view.count(),
    prisma.like.count(),
    prisma.comment.count(),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.video.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.report.count({ where: { status: 'PENDING' } }),
    prisma.user.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
    prisma.video.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
  ]);

  // Build 7-day growth series
  const dailyGrowth: Array<{ date: string; users: number; videos: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyGrowth.push({
      date: key,
      users: recentUsers.filter((u) => u.createdAt.toISOString().slice(0, 10) === key).length,
      videos: recentVideos.filter((v) => v.createdAt.toISOString().slice(0, 10) === key).length,
    });
  }

  res.json({
    success: true,
    data: {
      stats: {
        totalUsers,
        totalVideos,
        totalViews,
        totalLikes,
        totalComments,
        newUsers7d,
        newVideos7d,
        pendingReports,
      },
      dailyGrowth,
    },
  });
}

export async function listUsers(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const where = q
    ? {
        OR: [
          { username: { contains: q } },
          { email: { contains: q } },
          { displayName: { contains: q } },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        avatarUrl: true,
        role: true,
        status: true,
        createdAt: true,
        _count: { select: { videos: true, followers: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: { items, total, page, totalPages: Math.ceil(total / limit) },
  });
}

export async function updateUserStatus(req: Request, res: Response) {
  const id = String(req.params.id);
  const data = adminUpdateUserStatusSchema.parse(req.body);

  if (id === req.user!.id && (data.status === 'LOCKED' || data.status === 'SUSPENDED')) {
    throw new AppError('You cannot lock or suspend your own admin account', 400, 'BAD_REQUEST');
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(data.status ? { status: data.status } : {}),
      ...(data.role ? { role: data.role } : {}),
    },
    select: {
      id: true,
      username: true,
      email: true,
      displayName: true,
      role: true,
      status: true,
    },
  });

  res.json({ success: true, data: updated });
}

export async function deleteUser(req: Request, res: Response) {
  const id = String(req.params.id);
  if (id === req.user!.id) {
    throw new AppError('Cannot delete your own admin account', 400, 'BAD_REQUEST');
  }

  await prisma.user.delete({ where: { id } });
  res.json({ success: true, message: 'User deleted safely' });
}

export async function listVideos(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const status = req.query.status ? String(req.query.status) : undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const where: Record<string, unknown> = {
    ...(status && status !== 'ALL' ? { status } : {}),
    ...(q
      ? {
          OR: [{ title: { contains: q } }, { author: { username: { contains: q } } }],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.video.findMany({
      where,
      include: {
        author: { select: { id: true, username: true, displayName: true } },
        _count: { select: { likes: true, comments: true, views: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.video.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map((v) => ({ ...v, fileSizeBytes: Number(v.fileSizeBytes) })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function updateVideoStatus(req: Request, res: Response) {
  const id = String(req.params.id);
  const data = adminUpdateVideoStatusSchema.parse(req.body);

  const updated = await prisma.video.update({
    where: { id },
    data: { status: data.status },
    select: { id: true, title: true, status: true },
  });

  res.json({ success: true, data: updated });
}

export async function deleteVideo(req: Request, res: Response) {
  const id = String(req.params.id);
  const video = await prisma.video.findUnique({ where: { id } });
  if (!video) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  if (video.videoUrl.startsWith('/api/videos/stream/')) {
    const filename = video.videoUrl.replace('/api/videos/stream/', '');
    await safeUnlink(path.join(env.uploadDir, 'videos', filename));
  }
  if (video.thumbnailUrl?.startsWith('/uploads/thumbnails/')) {
    const thumb = video.thumbnailUrl.replace('/uploads/thumbnails/', '');
    await safeUnlink(path.join(env.uploadDir, 'thumbnails', thumb));
  }

  await prisma.video.delete({ where: { id } });
  res.json({ success: true, message: 'Video removed by admin' });
}

export async function listComments(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const where = q ? { content: { contains: q } } : {};

  const [items, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        author: { select: { id: true, username: true, displayName: true } },
        video: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.comment.count({ where }),
  ]);

  res.json({
    success: true,
    data: { items, total, page, totalPages: Math.ceil(total / limit) },
  });
}

export async function deleteComment(req: Request, res: Response) {
  const id = String(req.params.id);
  await prisma.comment.delete({ where: { id } });
  res.json({ success: true, message: 'Comment deleted by admin' });
}

export async function listReports(req: Request, res: Response) {
  const status = req.query.status ? String(req.query.status) : undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const where = status && status !== 'ALL' ? { status: status as never } : {};

  const [items, total] = await Promise.all([
    prisma.report.findMany({
      where,
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        resolvedBy: { select: { id: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.report.count({ where }),
  ]);

  res.json({
    success: true,
    data: { items, total, page, totalPages: Math.ceil(total / limit) },
  });
}

export async function resolveReport(req: Request, res: Response) {
  const id = String(req.params.id);
  const data = adminResolveReportSchema.parse(req.body);

  const updated = await prisma.report.update({
    where: { id },
    data: {
      status: data.status,
      resolutionNote: data.resolutionNote || null,
      resolvedById: req.user!.id,
      resolvedAt: new Date(),
    },
  });

  res.json({ success: true, data: updated });
}

export async function getSystemConfig(_req: Request, res: Response) {
  const config = await prisma.systemConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      maxVideoSizeMb: env.maxVideoSizeMb,
      allowedMimeTypes: 'video/mp4,video/webm',
    },
    update: {},
  });
  res.json({ success: true, data: config });
}

export async function updateSystemConfig(req: Request, res: Response) {
  const data = adminSystemConfigSchema.parse(req.body);
  const config = await prisma.systemConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      maxVideoSizeMb: data.maxVideoSizeMb,
      allowedMimeTypes: data.allowedMimeTypes,
    },
    update: {
      maxVideoSizeMb: data.maxVideoSizeMb,
      allowedMimeTypes: data.allowedMimeTypes,
    },
  });
  res.json({ success: true, data: config });
}
