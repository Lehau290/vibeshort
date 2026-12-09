import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { verifyAccessToken } from '../utils/jwt';

let ioInstance: Server | null = null;
const onlineUsers = new Map<string, Set<string>>();
const socketMessageRate = new Map<string, { count: number; resetAt: number }>();

export function getIO(): Server | null {
  return ioInstance;
}

export function isUserOnline(userId: string): boolean {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

export function emitToUser(userId: string, event: string, data: unknown) {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, data);
}

export function initSocketIO(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Unauthorized'));
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          username: true,
          status: true,
          settings: { select: { showOnlineStatus: true } },
        },
      });

      if (!user || user.status !== 'ACTIVE') {
        return next(new Error('Unauthorized'));
      }

      socket.data.userId = user.id;
      socket.data.username = user.username;
      socket.data.showOnlineStatus = user.settings?.showOnlineStatus ?? true;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const userId = socket.data.userId as string;
    const showOnline = socket.data.showOnlineStatus as boolean;

    socket.join(`user:${userId}`);

    if (showOnline) {
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId)!.add(socket.id);
      io.emit('user:presence', { userId, online: true });
    }

    socket.on('conversation:join', async (conversationId: string) => {
      if (typeof conversationId !== 'string' || !conversationId) return;
      const member = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
      });
      if (!member) return;
      socket.join(`conversation:${conversationId}`);
    });

    socket.on('conversation:leave', (conversationId: string) => {
      if (typeof conversationId !== 'string') return;
      socket.leave(`conversation:${conversationId}`);
    });

    socket.on(
      'message:typing',
      async (payload: { conversationId: string; isTyping: boolean }) => {
        if (!payload?.conversationId) return;
        const member = await prisma.conversationMember.findUnique({
          where: {
            conversationId_userId: { conversationId: payload.conversationId, userId },
          },
        });
        if (!member) return;
        socket.to(`conversation:${payload.conversationId}`).emit('message:typing', {
          conversationId: payload.conversationId,
          userId,
          isTyping: Boolean(payload.isTyping),
        });
      }
    );

    socket.on(
      'message:send',
      async (
        payload: { conversationId: string; content: string; sharedVideoId?: string | null },
        ack?: (res: { success: boolean; message?: unknown; error?: string }) => void
      ) => {
        try {
          // Rate limit: max 25 messages per 10 seconds per user
          const now = Date.now();
          const bucket = socketMessageRate.get(userId) || { count: 0, resetAt: now + 10_000 };
          if (now > bucket.resetAt) {
            bucket.count = 0;
            bucket.resetAt = now + 10_000;
          }
          bucket.count += 1;
          socketMessageRate.set(userId, bucket);
          if (bucket.count > 25) {
            return ack?.({ success: false, error: 'Sending too fast. Please wait.' });
          }

          if (!payload?.conversationId || typeof payload.content !== 'string') {
            return ack?.({ success: false, error: 'Invalid message payload' });
          }

          const content = payload.content.trim();
          if (!content || content.length > 2000) {
            return ack?.({ success: false, error: 'Message must be 1–2000 characters' });
          }

          const members = await prisma.conversationMember.findMany({
            where: { conversationId: payload.conversationId },
            select: { userId: true },
          });

          const isMember = members.some((m) => m.userId === userId);
          if (!isMember) {
            return ack?.({ success: false, error: 'Forbidden' });
          }

          const message = await prisma.message.create({
            data: {
              conversationId: payload.conversationId,
              senderId: userId,
              content,
              sharedVideoId: payload.sharedVideoId || null,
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
            where: { id: payload.conversationId },
            data: { updatedAt: new Date() },
          });

          io.to(`conversation:${payload.conversationId}`).emit('message:new', message);

          for (const m of members) {
            if (m.userId !== userId) {
              emitToUser(m.userId, 'conversation:updated', {
                conversationId: payload.conversationId,
                lastMessage: message,
              });
            }
          }

          ack?.({ success: true, message });
        } catch (err) {
          logger.error({ err }, 'Socket message:send error');
          ack?.({ success: false, error: 'Failed to send message' });
        }
      }
    );

    socket.on('disconnect', async () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          io.emit('user:presence', { userId, online: false });
          await prisma.user
            .update({ where: { id: userId }, data: { lastActiveAt: new Date() } })
            .catch(() => {});
        }
      }
    });
  });

  ioInstance = io;
  return io;
}
