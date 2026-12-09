import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export async function getNotifications(req: Request, res: Response) {
  const userId = req.user!.id;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      include: {
        actor: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  res.json({
    success: true,
    data: { items, total, unreadCount, page, hasMore: page * limit < total },
  });
}

export async function markAsRead(req: Request, res: Response) {
  const id = String(req.params.id);
  const result = await prisma.notification.updateMany({
    where: { id, userId: req.user!.id },
    data: { isRead: true },
  });

  if (result.count === 0) {
    throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }

  res.json({ success: true });
}

export async function markAllAsRead(req: Request, res: Response) {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true });
}

export async function deleteNotification(req: Request, res: Response) {
  const id = String(req.params.id);
  const result = await prisma.notification.deleteMany({
    where: { id, userId: req.user!.id },
  });
  if (result.count === 0) {
    throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }
  res.json({ success: true });
}
