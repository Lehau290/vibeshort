import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { createNotification } from '../services/notification.service';
import { emitToUser, getIO, isUserOnline } from '../sockets';
import { createMessageSchema } from '../validators/social.validator';

export async function getConversations(req: Request, res: Response) {
  const userId = req.user!.id;

  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatarUrl: true,
                  lastActiveAt: true,
                  settings: { select: { showOnlineStatus: true } },
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: {
              sender: { select: { id: true, username: true } },
            },
          },
        },
      },
    },
    orderBy: { conversation: { updatedAt: 'desc' } },
  });

  const data = await Promise.all(
    memberships.map(async (m) => {
      const otherMember = m.conversation.members.find((mem) => mem.userId !== userId)?.user;
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: m.conversationId,
          senderId: { not: userId },
          readAt: null,
        },
      });

      const showOnline = otherMember?.settings?.showOnlineStatus ?? true;

      return {
        id: m.conversation.id,
        updatedAt: m.conversation.updatedAt,
        unreadCount,
        lastMessage: m.conversation.messages[0] || null,
        participant: otherMember
          ? {
              id: otherMember.id,
              username: otherMember.username,
              displayName: otherMember.displayName,
              avatarUrl: otherMember.avatarUrl,
              isOnline: showOnline ? isUserOnline(otherMember.id) : false,
              lastActiveAt: showOnline ? otherMember.lastActiveAt : null,
            }
          : null,
      };
    })
  );

  res.json({ success: true, data });
}

export async function createOrGetConversation(req: Request, res: Response) {
  const userId = req.user!.id;
  const { targetUserId } = req.body as { targetUserId?: string };

  if (!targetUserId || targetUserId === userId) {
    throw new AppError('Valid targetUserId is required', 400, 'BAD_REQUEST');
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: { settings: true },
  });

  if (!targetUser || targetUser.status !== 'ACTIVE') {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  // Check if blocked either way
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userId, blockedId: targetUserId },
        { blockerId: targetUserId, blockedId: userId },
      ],
    },
  });
  if (block) {
    throw new AppError('Cannot message this user', 403, 'BLOCKED');
  }

  // Check privacy setting
  if (targetUser.settings && !targetUser.settings.allowMessagesFromAll) {
    const follows = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: targetUserId, followingId: userId } },
    });
    if (!follows) {
      throw new AppError('This user only accepts messages from people they follow', 403, 'DM_RESTRICTED');
    }
  }

  // Find existing 1-on-1 conversation
  const existing = await prisma.conversation.findFirst({
    where: {
      AND: [
        { members: { some: { userId } } },
        { members: { some: { userId: targetUserId } } },
      ],
    },
    include: {
      members: {
        include: {
          user: {
            select: { id: true, username: true, displayName: true, avatarUrl: true },
          },
        },
      },
    },
  });

  if (existing) {
    return res.json({ success: true, data: existing });
  }

  const created = await prisma.conversation.create({
    data: {
      members: {
        create: [{ userId }, { userId: targetUserId }],
      },
    },
    include: {
      members: {
        include: {
          user: {
            select: { id: true, username: true, displayName: true, avatarUrl: true },
          },
        },
      },
    },
  });

  res.status(201).json({ success: true, data: created });
}

export async function getMessages(req: Request, res: Response) {
  const conversationId = String(req.params.id);
  const userId = req.user!.id;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });

  if (!member) {
    throw new AppError('Access denied to this conversation', 403, 'FORBIDDEN');
  }

  // Mark incoming messages as read
  const now = new Date();
  await Promise.all([
    prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: now },
    }),
    prisma.conversationMember.update({
      where: { id: member.id },
      data: { lastReadAt: now },
    }),
  ]);

  getIO()?.to(`conversation:${conversationId}`).emit('message:read', {
    conversationId,
    readBy: userId,
    readAt: now.toISOString(),
  });

  const [messages, total] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId },
      include: {
        sender: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
        sharedVideo: {
          select: { id: true, title: true, thumbnailUrl: true, videoUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.message.count({ where: { conversationId } }),
  ]);

  res.json({
    success: true,
    data: {
      items: messages.reverse(),
      total,
      page,
      hasMore: page * limit < total,
    },
  });
}

export async function sendMessage(req: Request, res: Response) {
  const conversationId = String(req.params.id);
  const userId = req.user!.id;
  const data = createMessageSchema.parse(req.body);

  const members = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true },
  });

  if (!members.some((m) => m.userId === userId)) {
    throw new AppError('Access denied to this conversation', 403, 'FORBIDDEN');
  }

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId: userId,
      content: data.content,
      sharedVideoId: data.sharedVideoId || null,
    },
    include: {
      sender: {
        select: { id: true, username: true, displayName: true, avatarUrl: true },
      },
      sharedVideo: {
        select: { id: true, title: true, thumbnailUrl: true, videoUrl: true },
      },
    },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  getIO()?.to(`conversation:${conversationId}`).emit('message:new', message);

  for (const m of members) {
    if (m.userId !== userId) {
      emitToUser(m.userId, 'conversation:updated', {
        conversationId,
        lastMessage: message,
      });
      await createNotification({
        userId: m.userId,
        actorId: userId,
        type: 'MESSAGE',
        title: 'New message',
        body: `@${req.user!.username}: "${data.content.slice(0, 60)}"`,
        linkUrl: `/messages?c=${conversationId}`,
      });
    }
  }

  res.status(201).json({ success: true, data: message });
}
