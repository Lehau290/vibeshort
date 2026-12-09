import { NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { emitToUser } from '../sockets';

interface CreateNotificationInput {
  userId: string;
  actorId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl?: string;
}

export async function createNotification(input: CreateNotificationInput) {
  if (input.actorId && input.actorId === input.userId) {
    return null;
  }

  // Respect user notification preferences
  const settings = await prisma.userSetting.findUnique({
    where: { userId: input.userId },
  });

  if (settings) {
    if (input.type === 'LIKE' && !settings.notifyLikes) return null;
    if ((input.type === 'COMMENT' || input.type === 'REPLY') && !settings.notifyComments)
      return null;
    if (input.type === 'FOLLOW' && !settings.notifyFollows) return null;
    if (input.type === 'MESSAGE' && !settings.notifyMessages) return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      actorId: input.actorId ?? null,
      type: input.type,
      title: input.title,
      body: input.body,
      linkUrl: input.linkUrl,
    },
    include: {
      actor: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  });

  emitToUser(input.userId, 'notification:new', notification);
  return notification;
}
