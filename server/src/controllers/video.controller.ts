import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import { safeUnlink, verifyVideoMagicBytes } from '../middlewares/upload.middleware';
import { createNotification } from '../services/notification.service';
import {
  extractHashtags,
  formatVideosResponse,
  getBlockedUserIds,
  getRecommendedVideos,
} from '../services/video.service';
import {
  createVideoSchema,
  recordViewSchema,
  updateVideoSchema,
} from '../validators/video.validator';

const VIDEO_INCLUDE = {
  author: {
    select: { id: true, username: true, displayName: true, avatarUrl: true },
  },
  hashtags: {
    include: { hashtag: { select: { id: true, name: true } } },
  },
  _count: {
    select: { likes: true, comments: true, views: true, savedBy: true },
  },
};

export async function uploadVideo(req: Request, res: Response) {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  const videoFile = files?.video?.[0];
  const thumbFile = files?.thumbnail?.[0];

  if (!videoFile) {
    throw new AppError('Video file is required', 400, 'VIDEO_REQUIRED');
  }

  try {
    // Check dynamic system config limits
    const sysConfig = await prisma.systemConfig.findUnique({ where: { id: 'default' } });
    const maxBytes = (sysConfig?.maxVideoSizeMb ?? env.maxVideoSizeMb) * 1024 * 1024;
    if (videoFile.size > maxBytes) {
      throw new AppError(
        `Video exceeds maximum size of ${sysConfig?.maxVideoSizeMb ?? env.maxVideoSizeMb}MB`,
        400,
        'FILE_TOO_LARGE'
      );
    }

    // Verify actual file magic bytes
    const detectedMime = await verifyVideoMagicBytes(videoFile.path);
    const allowedMimes = (sysConfig?.allowedMimeTypes || 'video/mp4,video/webm')
      .split(',')
      .map((s) => s.trim());

    if (!detectedMime || !allowedMimes.includes(detectedMime)) {
      throw new AppError(
        'Invalid video file format. Only valid MP4 and WebM files are allowed.',
        400,
        'INVALID_VIDEO_FORMAT'
      );
    }

    const parsed = createVideoSchema.parse(req.body);
    const tagNames = extractHashtags(parsed.hashtags, parsed.description);

    const video = await prisma.$transaction(async (tx) => {
      const created = await tx.video.create({
        data: {
          authorId: req.user!.id,
          title: parsed.title,
          description: parsed.description || null,
          videoUrl: `/api/videos/stream/${videoFile.filename}`,
          thumbnailUrl: thumbFile ? `/uploads/thumbnails/${thumbFile.filename}` : null,
          musicTitle: parsed.musicTitle || 'Original Sound - VibeShort',
          category: parsed.category || 'Entertainment',
          durationSec: parsed.durationSec,
          fileSizeBytes: BigInt(videoFile.size),
          mimeType: detectedMime,
          privacy: parsed.privacy,
          allowComments: parsed.allowComments,
          status: 'READY',
        },
      });

      for (const name of tagNames) {
        const tag = await tx.hashtag.upsert({
          where: { name },
          create: { name },
          update: {},
        });
        await tx.videoHashtag.create({
          data: { videoId: created.id, hashtagId: tag.id },
        });
      }

      return tx.video.findUniqueOrThrow({
        where: { id: created.id },
        include: VIDEO_INCLUDE,
      });
    });

    const [formatted] = await formatVideosResponse([video], req.user!.id);
    res.status(201).json({ success: true, data: formatted });
  } catch (err) {
    await safeUnlink(videoFile.path);
    if (thumbFile) await safeUnlink(thumbFile.path);
    throw err;
  }
}

export async function streamVideo(req: Request, res: Response) {
  const filename = path.basename(String(req.params.filename));
  const filePath = path.join(env.uploadDir, 'videos', filename);

  if (!fs.existsSync(filePath)) {
    throw new AppError('Video file not found', 404, 'VIDEO_FILE_NOT_FOUND');
  }

  const stat = await fs.promises.stat(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const contentType = filename.endsWith('.webm') ? 'video/webm' : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;

    if (isNaN(start) || isNaN(end) || start > end || start >= fileSize) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  }
}

export async function getFeed(req: Request, res: Response) {
  const tab = String(req.query.tab || 'for-you');
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));
  const category = req.query.category ? String(req.query.category) : undefined;
  const hashtag = req.query.hashtag ? String(req.query.hashtag).toLowerCase().replace(/^#/, '') : undefined;
  const viewerId = req.user?.id;

  if (tab === 'for-you' && !category && !hashtag) {
    const recommended = await getRecommendedVideos(viewerId, page, limit);
    return res.json({ success: true, data: recommended });
  }

  const blockedIds = await getBlockedUserIds(viewerId);
  const where: Record<string, unknown> = {
    status: 'READY',
    privacy: 'PUBLIC',
    author: { status: 'ACTIVE' },
    ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
    ...(category ? { category } : {}),
    ...(hashtag ? { hashtags: { some: { hashtag: { name: hashtag } } } } : {}),
  };

  if (tab === 'following') {
    if (!viewerId) {
      return res.json({
        success: true,
        data: { items: [], total: 0, page, hasMore: false },
      });
    }
    const following = await prisma.follow.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    });
    const followingIds = following.map((f) => f.followingId);
    if (followingIds.length === 0) {
      return res.json({
        success: true,
        data: { items: [], total: 0, page, hasMore: false },
      });
    }
    where.authorId = { in: followingIds.filter((id) => !blockedIds.includes(id)) };
    where.privacy = { in: ['PUBLIC', 'FOLLOWERS'] };
  }

  const orderBy =
    tab === 'trending'
      ? [{ likes: { _count: 'desc' as const } }, { views: { _count: 'desc' as const } }]
      : [{ createdAt: 'desc' as const }];

  const [videos, total] = await Promise.all([
    prisma.video.findMany({
      where,
      include: VIDEO_INCLUDE,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.video.count({ where }),
  ]);

  const items = await formatVideosResponse(videos, viewerId);
  res.json({
    success: true,
    data: {
      items,
      total,
      page,
      hasMore: page * limit < total,
    },
  });
}

export async function getFollowingFeed(req: Request, res: Response) {
  req.query.tab = 'following';
  return getFeed(req, res);
}

export async function getTrendingFeed(req: Request, res: Response) {
  req.query.tab = 'trending';
  return getFeed(req, res);
}

export async function getExploreData(req: Request, res: Response) {
  const viewerId = req.user?.id;
  const sort = String(req.query.sort || 'popular');
  const category = req.query.category ? String(req.query.category) : undefined;
  const hashtag = req.query.hashtag ? String(req.query.hashtag).toLowerCase().replace(/^#/, '') : undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));

  const blockedIds = await getBlockedUserIds(viewerId);

  const where: Record<string, unknown> = {
    status: 'READY',
    privacy: 'PUBLIC',
    author: { status: 'ACTIVE' },
    ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
    ...(category && category !== 'All' ? { category } : {}),
    ...(hashtag ? { hashtags: { some: { hashtag: { name: hashtag } } } } : {}),
  };

  let orderBy: Array<Record<string, unknown>> = [{ createdAt: 'desc' }];
  if (sort === 'popular' || sort === 'views') {
    orderBy = [{ views: { _count: 'desc' } }, { createdAt: 'desc' }];
  } else if (sort === 'likes') {
    orderBy = [{ likes: { _count: 'desc' } }, { createdAt: 'desc' }];
  }

  const [videos, total, topHashtags, suggestedCreators] = await Promise.all([
    prisma.video.findMany({
      where,
      include: VIDEO_INCLUDE,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.video.count({ where }),
    prisma.hashtag.findMany({
      take: 15,
      orderBy: { videos: { _count: 'desc' } },
      include: { _count: { select: { videos: true } } },
    }),
    prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        ...(viewerId ? { id: { not: viewerId } } : {}),
      },
      take: 8,
      orderBy: { followers: { _count: 'desc' } },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        _count: { select: { followers: true, videos: true } },
      },
    }),
  ]);

  const items = await formatVideosResponse(videos, viewerId);

  res.json({
    success: true,
    data: {
      videos: {
        items,
        total,
        page,
        hasMore: page * limit < total,
      },
      hashtags: topHashtags.map((h) => ({
        id: h.id,
        name: h.name,
        videosCount: h._count.videos,
      })),
      creators: suggestedCreators.map((c) => ({
        id: c.id,
        username: c.username,
        displayName: c.displayName,
        avatarUrl: c.avatarUrl,
        bio: c.bio,
        followersCount: c._count.followers,
        videosCount: c._count.videos,
      })),
      categories: ['All', 'Entertainment', 'Music', 'Gaming', 'Tech', 'Comedy', 'Lifestyle', 'Sports', 'Education'],
    },
  });
}

export async function getUserVideos(req: Request, res: Response) {
  const username = String(req.params.username).toLowerCase();
  const tab = String(req.query.tab || 'posted');
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
  const viewerId = req.user?.id;

  const targetUser = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });

  if (!targetUser) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const isOwner = viewerId === targetUser.id;
  let videos = [];
  let total = 0;

  if (tab === 'liked') {
    const [likes, count] = await Promise.all([
      prisma.like.findMany({
        where: {
          userId: targetUser.id,
          video: { status: 'READY', ...(isOwner ? {} : { privacy: 'PUBLIC' }) },
        },
        include: { video: { include: VIDEO_INCLUDE } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.like.count({
        where: {
          userId: targetUser.id,
          video: { status: 'READY', ...(isOwner ? {} : { privacy: 'PUBLIC' }) },
        },
      }),
    ]);
    videos = likes.map((l) => l.video);
    total = count;
  } else if (tab === 'saved') {
    if (!isOwner) {
      throw new AppError('Saved videos are private', 403, 'FORBIDDEN');
    }
    const [saves, count] = await Promise.all([
      prisma.savedVideo.findMany({
        where: { userId: targetUser.id, video: { status: 'READY' } },
        include: { video: { include: VIDEO_INCLUDE } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.savedVideo.count({ where: { userId: targetUser.id, video: { status: 'READY' } } }),
    ]);
    videos = saves.map((s) => s.video);
    total = count;
  } else if (tab === 'private') {
    if (!isOwner) {
      throw new AppError('Private videos can only be viewed by the owner', 403, 'FORBIDDEN');
    }
    const where = { authorId: targetUser.id, privacy: 'PRIVATE' as const, status: 'READY' as const };
    [videos, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: VIDEO_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.video.count({ where }),
    ]);
  } else {
    const where = {
      authorId: targetUser.id,
      status: 'READY' as const,
      ...(isOwner ? {} : { privacy: 'PUBLIC' as const }),
    };
    [videos, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: VIDEO_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.video.count({ where }),
    ]);
  }

  const items = await formatVideosResponse(videos, viewerId);
  res.json({
    success: true,
    data: { items, total, page, hasMore: page * limit < total },
  });
}

export async function getVideoById(req: Request, res: Response) {
  const id = String(req.params.id);
  const viewerId = req.user?.id;

  const video = await prisma.video.findUnique({
    where: { id },
    include: VIDEO_INCLUDE,
  });

  if (!video || video.status === 'HIDDEN') {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  if (video.privacy === 'PRIVATE' && video.authorId !== viewerId && req.user?.role !== 'ADMIN') {
    throw new AppError('This video is private', 403, 'FORBIDDEN');
  }

  if (video.privacy === 'FOLLOWERS' && video.authorId !== viewerId) {
    if (!viewerId) {
      throw new AppError('Follow this creator to view this video', 403, 'FORBIDDEN');
    }
    const isFollower = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: viewerId, followingId: video.authorId } },
    });
    if (!isFollower) {
      throw new AppError('Follow this creator to view this video', 403, 'FORBIDDEN');
    }
  }

  const [formatted] = await formatVideosResponse([video], viewerId);

  const hashtagIds = video.hashtags.map((vh) => vh.hashtag.id);
  const relatedRaw = await prisma.video.findMany({
    where: {
      id: { not: video.id },
      status: 'READY',
      privacy: 'PUBLIC',
      ...(hashtagIds.length > 0
        ? { hashtags: { some: { hashtagId: { in: hashtagIds } } } }
        : {}),
    },
    include: VIDEO_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 6,
  });

  const related = await formatVideosResponse(relatedRaw, viewerId);
  res.json({ success: true, data: { video: formatted, related } });
}

export async function updateVideo(req: Request, res: Response) {
  const id = String(req.params.id);
  const video = await prisma.video.findUnique({ where: { id } });

  if (!video) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }
  if (video.authorId !== req.user!.id && req.user!.role !== 'ADMIN') {
    throw new AppError('You do not have permission to edit this video', 403, 'FORBIDDEN');
  }

  const data = updateVideoSchema.parse(req.body);
  const updated = await prisma.video.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.privacy !== undefined ? { privacy: data.privacy } : {}),
      ...(data.allowComments !== undefined ? { allowComments: data.allowComments } : {}),
    },
    include: VIDEO_INCLUDE,
  });

  const [formatted] = await formatVideosResponse([updated], req.user!.id);
  res.json({ success: true, data: formatted });
}

export async function deleteVideo(req: Request, res: Response) {
  const id = String(req.params.id);
  const video = await prisma.video.findUnique({ where: { id } });

  if (!video) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }
  if (video.authorId !== req.user!.id && req.user!.role !== 'ADMIN') {
    throw new AppError('You do not have permission to delete this video', 403, 'FORBIDDEN');
  }

  if (video.videoUrl.startsWith('/api/videos/stream/')) {
    const filename = video.videoUrl.replace('/api/videos/stream/', '');
    await safeUnlink(path.join(env.uploadDir, 'videos', filename));
  }
  if (video.thumbnailUrl?.startsWith('/uploads/thumbnails/')) {
    const thumbName = video.thumbnailUrl.replace('/uploads/thumbnails/', '');
    await safeUnlink(path.join(env.uploadDir, 'thumbnails', thumbName));
  }

  await prisma.video.delete({ where: { id } });
  res.json({ success: true, message: 'Video deleted successfully' });
}

export async function recordView(req: Request, res: Response) {
  const videoId = String(req.params.id);
  const data = recordViewSchema.parse(req.body || {});

  const video = await prisma.video.findUnique({ where: { id: videoId }, select: { id: true } });
  if (!video) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  await prisma.view.create({
    data: {
      videoId,
      userId: req.user?.id || null,
      sessionKey: data.sessionKey || null,
      watchSeconds: data.watchSeconds,
    },
  });

  const viewsCount = await prisma.view.count({ where: { videoId } });
  res.json({ success: true, data: { viewsCount } });
}

export async function likeVideo(req: Request, res: Response) {
  const videoId = String(req.params.id);
  const userId = req.user!.id;

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: { id: true, authorId: true, title: true },
  });
  if (!video) {
    throw new AppError('Video not found', 404, 'VIDEO_NOT_FOUND');
  }

  await prisma.like.upsert({
    where: { userId_videoId: { userId, videoId } },
    create: { userId, videoId },
    update: {},
  });

  await createNotification({
    userId: video.authorId,
    actorId: userId,
    type: 'LIKE',
    title: 'New like',
    body: `@${req.user!.username} liked your video "${video.title}"`,
    linkUrl: `/video/${video.id}`,
  });

  const likesCount = await prisma.like.count({ where: { videoId } });
  res.json({ success: true, data: { isLiked: true, likesCount } });
}

export async function unlikeVideo(req: Request, res: Response) {
  const videoId = String(req.params.id);
  await prisma.like.deleteMany({
    where: { userId: req.user!.id, videoId },
  });
  const likesCount = await prisma.like.count({ where: { videoId } });
  res.json({ success: true, data: { isLiked: false, likesCount } });
}

export async function saveVideo(req: Request, res: Response) {
  const videoId = String(req.params.id);
  await prisma.savedVideo.upsert({
    where: { userId_videoId: { userId: req.user!.id, videoId } },
    create: { userId: req.user!.id, videoId },
    update: {},
  });
  const savesCount = await prisma.savedVideo.count({ where: { videoId } });
  res.json({ success: true, data: { isSaved: true, savesCount } });
}

export async function unsaveVideo(req: Request, res: Response) {
  const videoId = String(req.params.id);
  await prisma.savedVideo.deleteMany({
    where: { userId: req.user!.id, videoId },
  });
  const savesCount = await prisma.savedVideo.count({ where: { videoId } });
  res.json({ success: true, data: { isSaved: false, savesCount } });
}

export async function shareVideo(req: Request, res: Response) {
  const videoId = String(req.params.id);
  const updated = await prisma.video.update({
    where: { id: videoId },
    data: { shareCount: { increment: 1 } },
    select: { shareCount: true },
  });
  res.json({ success: true, data: { shareCount: updated.shareCount } });
}
