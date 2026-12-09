import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { formatVideosResponse, getBlockedUserIds } from '../services/video.service';

export async function searchAll(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 10));
  const viewerId = req.user?.id;

  if (!q) {
    return res.json({
      success: true,
      data: { users: [], videos: [], hashtags: [], totalVideos: 0 },
    });
  }

  // Save search history for authenticated users
  if (viewerId && page === 1) {
    await prisma.searchHistory
      .create({ data: { userId: viewerId, query: q.slice(0, 120) } })
      .catch(() => {});
  }

  const blockedIds = await getBlockedUserIds(viewerId);
  const cleanTag = q.replace(/^#/, '').toLowerCase();

  const [users, videos, totalVideos, hashtags] = await Promise.all([
    prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        ...(blockedIds.length > 0 ? { id: { notIn: blockedIds } } : {}),
        OR: [{ username: { contains: q } }, { displayName: { contains: q } }],
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        _count: { select: { followers: true, videos: true } },
      },
      take: 10,
    }),
    prisma.video.findMany({
      where: {
        status: 'READY',
        privacy: 'PUBLIC',
        author: { status: 'ACTIVE' },
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
        OR: [
          { title: { contains: q } },
          { description: { contains: q } },
          { hashtags: { some: { hashtag: { name: { contains: cleanTag } } } } },
        ],
      },
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        hashtags: { include: { hashtag: { select: { id: true, name: true } } } },
        _count: { select: { likes: true, comments: true, views: true, savedBy: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.video.count({
      where: {
        status: 'READY',
        privacy: 'PUBLIC',
        author: { status: 'ACTIVE' },
        OR: [
          { title: { contains: q } },
          { description: { contains: q } },
          { hashtags: { some: { hashtag: { name: { contains: cleanTag } } } } },
        ],
      },
    }),
    prisma.hashtag.findMany({
      where: { name: { contains: cleanTag } },
      include: { _count: { select: { videos: true } } },
      orderBy: { videos: { _count: 'desc' } },
      take: 10,
    }),
  ]);

  const formattedVideos = await formatVideosResponse(videos, viewerId);

  res.json({
    success: true,
    data: {
      users: users.map((u) => ({
        ...u,
        followersCount: u._count.followers,
        videosCount: u._count.videos,
      })),
      videos: formattedVideos,
      totalVideos,
      hasMoreVideos: page * limit < totalVideos,
      hashtags: hashtags.map((h) => ({
        id: h.id,
        name: h.name,
        videosCount: h._count.videos,
      })),
    },
  });
}

export async function searchUsers(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));

  if (!q) {
    return res.json({ success: true, data: { items: [], total: 0, page, hasMore: false } });
  }

  const where = {
    status: 'ACTIVE' as const,
    OR: [{ username: { contains: q } }, { displayName: { contains: q } }],
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        _count: { select: { followers: true } },
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items: users.map((u) => ({ ...u, followersCount: u._count.followers })),
      total,
      page,
      hasMore: page * limit < total,
    },
  });
}

export async function searchVideos(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
  const viewerId = req.user?.id;

  if (!q) {
    return res.json({ success: true, data: { items: [], total: 0, page, hasMore: false } });
  }

  const cleanTag = q.replace(/^#/, '').toLowerCase();
  const where = {
    status: 'READY' as const,
    privacy: 'PUBLIC' as const,
    author: { status: 'ACTIVE' as const },
    OR: [
      { title: { contains: q } },
      { description: { contains: q } },
      { hashtags: { some: { hashtag: { name: { contains: cleanTag } } } } },
    ],
  };

  const [videos, total] = await Promise.all([
    prisma.video.findMany({
      where,
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        hashtags: { include: { hashtag: { select: { id: true, name: true } } } },
        _count: { select: { likes: true, comments: true, views: true, savedBy: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.video.count({ where }),
  ]);

  const items = await formatVideosResponse(videos, viewerId);
  res.json({
    success: true,
    data: { items, total, page, hasMore: page * limit < total },
  });
}

export async function searchHashtags(req: Request, res: Response) {
  const q = String(req.query.q || '').trim().replace(/^#/, '').toLowerCase();
  const hashtags = await prisma.hashtag.findMany({
    where: q ? { name: { contains: q } } : {},
    include: { _count: { select: { videos: true } } },
    orderBy: { videos: { _count: 'desc' } },
    take: 20,
  });

  res.json({
    success: true,
    data: hashtags.map((h) => ({
      id: h.id,
      name: h.name,
      videosCount: h._count.videos,
    })),
  });
}

export async function getSuggestions(req: Request, res: Response) {
  const q = String(req.query.q || '').trim();
  if (!q) {
    const trendingTags = await prisma.hashtag.findMany({
      take: 8,
      orderBy: { videos: { _count: 'desc' } },
      select: { name: true },
    });
    return res.json({
      success: true,
      data: trendingTags.map((t) => `#${t.name}`),
    });
  }

  const [users, tags, videos] = await Promise.all([
    prisma.user.findMany({
      where: { status: 'ACTIVE', OR: [{ username: { contains: q } }, { displayName: { contains: q } }] },
      select: { username: true },
      take: 4,
    }),
    prisma.hashtag.findMany({
      where: { name: { contains: q.replace(/^#/, '').toLowerCase() } },
      select: { name: true },
      take: 4,
    }),
    prisma.video.findMany({
      where: { status: 'READY', privacy: 'PUBLIC', title: { contains: q } },
      select: { title: true },
      take: 4,
    }),
  ]);

  const suggestions = Array.from(
    new Set([
      ...tags.map((t) => `#${t.name}`),
      ...users.map((u) => `@${u.username}`),
      ...videos.map((v) => v.title),
    ])
  ).slice(0, 8);

  res.json({ success: true, data: suggestions });
}

export async function getSearchHistory(req: Request, res: Response) {
  const items = await prisma.searchHistory.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 15,
  });
  res.json({ success: true, data: items });
}

export async function clearSearchHistory(req: Request, res: Response) {
  await prisma.searchHistory.deleteMany({
    where: { userId: req.user!.id },
  });
  res.json({ success: true, message: 'Search history cleared' });
}
