import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import { createNotification } from '../services/notification.service';
import { updateProfileSchema, updateSettingsSchema } from '../validators/social.validator';

export async function getUserByUsername(req: Request, res: Response) {
  const username = String(req.params.username).toLowerCase();
  const viewerId = req.user?.id;

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      coverUrl: true,
      role: true,
      status: true,
      createdAt: true,
      settings: {
        select: { privateAccount: true, allowMessagesFromAll: true },
      },
      _count: {
        select: {
          followers: true,
          following: true,
          videos: { where: { status: 'READY', privacy: 'PUBLIC' } },
        },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const totalLikesReceived = await prisma.like.count({
    where: { video: { authorId: user.id } },
  });

  let isFollowing = false;
  let isBlocked = false;
  if (viewerId && viewerId !== user.id) {
    const [follow, block] = await Promise.all([
      prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
      }),
      prisma.block.findUnique({
        where: { blockerId_blockedId: { blockerId: viewerId, blockedId: user.id } },
      }),
    ]);
    isFollowing = Boolean(follow);
    isBlocked = Boolean(block);
  }

  res.json({
    success: true,
    data: {
      ...user,
      followersCount: user._count.followers,
      followingCount: user._count.following,
      videosCount: user._count.videos,
      totalLikesReceived,
      isFollowing,
      isBlocked,
      isOwnProfile: viewerId === user.id,
    },
  });
}

export async function updateProfile(req: Request, res: Response) {
  const userId = req.user!.id;
  const data = updateProfileSchema.parse(req.body);

  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  const updateData: Record<string, unknown> = {};

  if (data.displayName !== undefined) updateData.displayName = data.displayName;
  if (data.bio !== undefined) updateData.bio = data.bio;

  if (files?.avatar?.[0]) {
    updateData.avatarUrl = `/uploads/avatars/${files.avatar[0].filename}`;
  }
  if (files?.cover?.[0]) {
    updateData.coverUrl = `/uploads/covers/${files.cover[0].filename}`;
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: {
      id: true,
      username: true,
      email: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      coverUrl: true,
      role: true,
    },
  });

  res.json({ success: true, data: updated });
}

export async function updateAvatar(req: Request, res: Response) {
  if (!req.file) {
    throw new AppError('Avatar image file is required', 400, 'FILE_REQUIRED');
  }
  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: { avatarUrl },
    select: { id: true, avatarUrl: true },
  });
  res.json({ success: true, data: updated });
}

export async function updateCover(req: Request, res: Response) {
  if (!req.file) {
    throw new AppError('Cover image file is required', 400, 'FILE_REQUIRED');
  }
  const coverUrl = `/uploads/covers/${req.file.filename}`;
  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: { coverUrl },
    select: { id: true, coverUrl: true },
  });
  res.json({ success: true, data: updated });
}

export async function getFollowers(req: Request, res: Response) {
  const userId = String(req.params.id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const viewerId = req.user?.id;

  const [items, total] = await Promise.all([
    prisma.follow.findMany({
      where: { followingId: userId },
      include: {
        follower: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, bio: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.follow.count({ where: { followingId: userId } }),
  ]);

  let followingIds = new Set<string>();
  if (viewerId && items.length > 0) {
    const viewerFollows = await prisma.follow.findMany({
      where: {
        followerId: viewerId,
        followingId: { in: items.map((i) => i.follower.id) },
      },
      select: { followingId: true },
    });
    followingIds = new Set(viewerFollows.map((f) => f.followingId));
  }

  res.json({
    success: true,
    data: {
      items: items.map((i) => ({
        ...i.follower,
        isFollowing: followingIds.has(i.follower.id),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function getFollowing(req: Request, res: Response) {
  const userId = String(req.params.id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const viewerId = req.user?.id;

  const [items, total] = await Promise.all([
    prisma.follow.findMany({
      where: { followerId: userId },
      include: {
        following: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, bio: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.follow.count({ where: { followerId: userId } }),
  ]);

  let followingIds = new Set<string>();
  if (viewerId && items.length > 0) {
    const viewerFollows = await prisma.follow.findMany({
      where: {
        followerId: viewerId,
        followingId: { in: items.map((i) => i.following.id) },
      },
      select: { followingId: true },
    });
    followingIds = new Set(viewerFollows.map((f) => f.followingId));
  }

  res.json({
    success: true,
    data: {
      items: items.map((i) => ({
        ...i.following,
        isFollowing: followingIds.has(i.following.id),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function followUser(req: Request, res: Response) {
  const targetId = String(req.params.id);
  const followerId = req.user!.id;

  if (targetId === followerId) {
    throw new AppError('You cannot follow yourself', 400, 'CANNOT_FOLLOW_SELF');
  }

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target || target.status !== 'ACTIVE') {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  await prisma.follow.upsert({
    where: { followerId_followingId: { followerId, followingId: targetId } },
    create: { followerId, followingId: targetId },
    update: {},
  });

  await createNotification({
    userId: targetId,
    actorId: followerId,
    type: 'FOLLOW',
    title: 'New follower',
    body: `@${req.user!.username} started following you`,
    linkUrl: `/profile/${req.user!.username}`,
  });

  const followersCount = await prisma.follow.count({ where: { followingId: targetId } });
  res.json({ success: true, data: { isFollowing: true, followersCount } });
}

export async function unfollowUser(req: Request, res: Response) {
  const targetId = String(req.params.id);
  const followerId = req.user!.id;

  await prisma.follow.deleteMany({
    where: { followerId, followingId: targetId },
  });

  const followersCount = await prisma.follow.count({ where: { followingId: targetId } });
  res.json({ success: true, data: { isFollowing: false, followersCount } });
}

export async function blockUser(req: Request, res: Response) {
  const targetId = String(req.params.id);
  const blockerId = req.user!.id;

  if (targetId === blockerId) {
    throw new AppError('Cannot block yourself', 400, 'BAD_REQUEST');
  }

  await prisma.$transaction([
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId: targetId } },
      create: { blockerId, blockedId: targetId },
      update: {},
    }),
    prisma.follow.deleteMany({
      where: {
        OR: [
          { followerId: blockerId, followingId: targetId },
          { followerId: targetId, followingId: blockerId },
        ],
      },
    }),
  ]);

  res.json({ success: true, message: 'User blocked' });
}

export async function unblockUser(req: Request, res: Response) {
  const targetId = String(req.params.id);
  await prisma.block.deleteMany({
    where: { blockerId: req.user!.id, blockedId: targetId },
  });
  res.json({ success: true, message: 'User unblocked' });
}

export async function getBlockedUsers(req: Request, res: Response) {
  const blocks = await prisma.block.findMany({
    where: { blockerId: req.user!.id },
    include: {
      blocked: {
        select: { id: true, username: true, displayName: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: blocks.map((b) => b.blocked) });
}

export async function getSettings(req: Request, res: Response) {
  const settings = await prisma.userSetting.upsert({
    where: { userId: req.user!.id },
    create: { userId: req.user!.id },
    update: {},
  });
  res.json({ success: true, data: settings });
}

export async function updateSettings(req: Request, res: Response) {
  const data = updateSettingsSchema.parse(req.body);
  const settings = await prisma.userSetting.upsert({
    where: { userId: req.user!.id },
    create: { userId: req.user!.id, ...data },
    update: data,
  });
  res.json({ success: true, data: settings });
}

export async function deleteAccount(req: Request, res: Response) {
  const userId = req.user!.id;
  // Clean up local uploaded videos
  const videos = await prisma.video.findMany({
    where: { authorId: userId },
    select: { videoUrl: true, thumbnailUrl: true },
  });

  for (const v of videos) {
    if (v.videoUrl.startsWith('/uploads/')) {
      const p = path.join(env.uploadDir, v.videoUrl.replace('/uploads/', ''));
      fs.promises.unlink(p).catch(() => {});
    }
    if (v.thumbnailUrl?.startsWith('/uploads/')) {
      const p = path.join(env.uploadDir, v.thumbnailUrl.replace('/uploads/', ''));
      fs.promises.unlink(p).catch(() => {});
    }
  }

  await prisma.user.delete({ where: { id: userId } });
  res.clearCookie('vibeshort_rt', { path: '/api/auth' });
  res.json({ success: true, message: 'Account permanently deleted' });
}
