import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { createNotification } from '../services/notification.service';
import { createCommentSchema, updateCommentSchema } from '../validators/social.validator';

export async function getVideoComments(req: Request, res: Response) {
  const videoId = String(req.params.id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const viewerId = req.user?.id;

  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where: { videoId, parentId: null },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
        _count: { select: { likes: true, replies: true } },
        replies: {
          include: {
            author: {
              select: { id: true, username: true, displayName: true, avatarUrl: true },
            },
            _count: { select: { likes: true } },
          },
          orderBy: { createdAt: 'asc' },
          take: 5,
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.comment.count({ where: { videoId, parentId: null } }),
  ]);

  let likedCommentIds = new Set<string>();
  if (viewerId && comments.length > 0) {
    const allIds = comments.flatMap((c) => [c.id, ...c.replies.map((r) => r.id)]);
    const likes = await prisma.commentLike.findMany({
      where: { userId: viewerId, commentId: { in: allIds } },
      select: { commentId: true },
    });
    likedCommentIds = new Set(likes.map((l) => l.commentId));
  }

  const items = comments.map((c) => ({
    id: c.id,
    videoId: c.videoId,
    content: c.content,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    author: c.author,
    likesCount: c._count.likes,
    repliesCount: c._count.replies,
    isLiked: likedCommentIds.has(c.id),
    replies: c.replies.map((r) => ({
      id: r.id,
      videoId: r.videoId,
      parentId: r.parentId,
      content: r.content,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      author: r.author,
      likesCount: r._count.likes,
      isLiked: likedCommentIds.has(r.id),
    })),
  }));

  res.json({
    success: true,
    data: { items, total, page, hasMore: page * limit < total },
  });
}

export async function createComment(req: Request, res: Response) {
  const videoId = String(req.params.id);
  const userId = req.user!.id;
  const data = createCommentSchema.parse(req.body);

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: { id: true, authorId: true, title: true, allowComments: true, status: true },
  });

  if (!video || video.status !== 'READY') {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  if (!video.allowComments) {
    throw new AppError('Comments are disabled for this video', 403, 'COMMENTS_DISABLED');
  }

  let parentCommentAuthorId: string | null = null;
  if (data.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: data.parentId },
      select: { id: true, videoId: true, authorId: true },
    });
    if (!parent || parent.videoId !== videoId) {
      throw new AppError('Parent comment not found', 404, 'PARENT_NOT_FOUND');
    }
    parentCommentAuthorId = parent.authorId;
  }

  const comment = await prisma.comment.create({
    data: {
      videoId,
      authorId: userId,
      parentId: data.parentId || null,
      content: data.content,
    },
    include: {
      author: {
        select: { id: true, username: true, displayName: true, avatarUrl: true },
      },
    },
  });

  // Notify video owner
  await createNotification({
    userId: video.authorId,
    actorId: userId,
    type: data.parentId ? 'REPLY' : 'COMMENT',
    title: data.parentId ? 'New reply' : 'New comment',
    body: `@${req.user!.username}: "${data.content.slice(0, 60)}"`,
    linkUrl: `/video/${video.id}`,
  });

  // Notify parent comment author if different
  if (parentCommentAuthorId && parentCommentAuthorId !== video.authorId) {
    await createNotification({
      userId: parentCommentAuthorId,
      actorId: userId,
      type: 'REPLY',
      title: 'Reply to your comment',
      body: `@${req.user!.username} replied: "${data.content.slice(0, 60)}"`,
      linkUrl: `/video/${video.id}`,
    });
  }

  // Detect @mentions and notify mentioned users
  const mentionMatches = data.content.match(/@([a-zA-Z0-9._]{3,32})/g);
  if (mentionMatches) {
    const usernames = Array.from(
      new Set(mentionMatches.map((m) => m.slice(1).toLowerCase()))
    ).slice(0, 5);
    const mentionedUsers = await prisma.user.findMany({
      where: { username: { in: usernames }, status: 'ACTIVE' },
      select: { id: true },
    });
    for (const mu of mentionedUsers) {
      if (mu.id !== userId) {
        await createNotification({
          userId: mu.id,
          actorId: userId,
          type: 'MENTION',
          title: 'You were mentioned',
          body: `@${req.user!.username} mentioned you in a comment`,
          linkUrl: `/video/${video.id}`,
        });
      }
    }
  }

  res.status(201).json({
    success: true,
    data: {
      ...comment,
      likesCount: 0,
      repliesCount: 0,
      isLiked: false,
      replies: [],
    },
  });
}

export async function updateComment(req: Request, res: Response) {
  const id = String(req.params.id);
  const data = updateCommentSchema.parse(req.body);

  const existing = await prisma.comment.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }
  if (existing.authorId !== req.user!.id) {
    throw new AppError('You can only edit your own comments', 403, 'FORBIDDEN');
  }

  const updated = await prisma.comment.update({
    where: { id },
    data: { content: data.content },
    include: {
      author: {
        select: { id: true, username: true, displayName: true, avatarUrl: true },
      },
    },
  });

  res.json({ success: true, data: updated });
}

export async function deleteComment(req: Request, res: Response) {
  const id = String(req.params.id);
  const existing = await prisma.comment.findUnique({
    where: { id },
    include: { video: { select: { authorId: true } } },
  });

  if (!existing) {
    throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
  }

  const canDelete =
    existing.authorId === req.user!.id ||
    existing.video.authorId === req.user!.id ||
    req.user!.role === 'ADMIN';

  if (!canDelete) {
    throw new AppError('You do not have permission to delete this comment', 403, 'FORBIDDEN');
  }

  await prisma.comment.delete({ where: { id } });
  res.json({ success: true, message: 'Comment deleted' });
}

export async function toggleCommentLike(req: Request, res: Response) {
  const commentId = String(req.params.id);
  const userId = req.user!.id;

  const existing = await prisma.commentLike.findUnique({
    where: { userId_commentId: { userId, commentId } },
  });

  let isLiked = false;
  if (existing) {
    await prisma.commentLike.delete({ where: { id: existing.id } });
    isLiked = false;
  } else {
    await prisma.commentLike.create({ data: { userId, commentId } });
    isLiked = true;
  }

  const likesCount = await prisma.commentLike.count({ where: { commentId } });
  res.json({ success: true, data: { isLiked, likesCount } });
}
