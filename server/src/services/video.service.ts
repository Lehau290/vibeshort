import { prisma } from '../config/prisma';

export function extractHashtags(rawHashtags: string, description: string): string[] {
  const tags = new Set<string>();

  const addTag = (t: string) => {
    const clean = t.replace(/^#+/, '').trim().toLowerCase();
    if (clean.length >= 1 && clean.length <= 50 && /^[a-z0-9_\u00C0-\u024F\u1E00-\u1EFF]+$/i.test(clean)) {
      tags.add(clean);
    }
  };

  if (rawHashtags) {
    rawHashtags
      .split(/[\s,]+/)
      .filter(Boolean)
      .forEach(addTag);
  }

  if (description) {
    const matches = description.match(/#([a-zA-Z0-9_\u00C0-\u024F\u1E00-\u1EFF]+)/g);
    if (matches) {
      matches.forEach(addTag);
    }
  }

  return Array.from(tags).slice(0, 15);
}

export async function getBlockedUserIds(userId?: string): Promise<string[]> {
  if (!userId) return [];
  const blocks = await prisma.block.findMany({
    where: {
      OR: [{ blockerId: userId }, { blockedId: userId }],
    },
    select: { blockerId: true, blockedId: true },
  });
  const ids = new Set<string>();
  for (const b of blocks) {
    if (b.blockerId !== userId) ids.add(b.blockerId);
    if (b.blockedId !== userId) ids.add(b.blockedId);
  }
  return Array.from(ids);
}

export async function formatVideosResponse(
  videos: Array<{
    id: string;
    authorId: string;
    title: string;
    description: string | null;
    videoUrl: string;
    thumbnailUrl: string | null;
    musicTitle: string | null;
    category: string | null;
    durationSec: number;
    fileSizeBytes: bigint;
    mimeType: string;
    privacy: string;
    allowComments: boolean;
    status: string;
    shareCount: number;
    createdAt: Date;
    author: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
    };
    hashtags: Array<{ hashtag: { id: string; name: string } }>;
    _count: { likes: number; comments: number; views: number; savedBy: number };
  }>,
  viewerId?: string
) {
  if (videos.length === 0) return [];

  const videoIds = videos.map((v) => v.id);
  const authorIds = Array.from(new Set(videos.map((v) => v.authorId)));

  let likedSet = new Set<string>();
  let savedSet = new Set<string>();
  let followingSet = new Set<string>();

  if (viewerId) {
    const [likes, saves, follows] = await Promise.all([
      prisma.like.findMany({
        where: { userId: viewerId, videoId: { in: videoIds } },
        select: { videoId: true },
      }),
      prisma.savedVideo.findMany({
        where: { userId: viewerId, videoId: { in: videoIds } },
        select: { videoId: true },
      }),
      prisma.follow.findMany({
        where: { followerId: viewerId, followingId: { in: authorIds } },
        select: { followingId: true },
      }),
    ]);
    likedSet = new Set(likes.map((l) => l.videoId));
    savedSet = new Set(saves.map((s) => s.videoId));
    followingSet = new Set(follows.map((f) => f.followingId));
  }

  return videos.map((v) => ({
    id: v.id,
    authorId: v.authorId,
    title: v.title,
    description: v.description,
    videoUrl: v.videoUrl,
    thumbnailUrl: v.thumbnailUrl,
    musicTitle: v.musicTitle,
    category: v.category,
    durationSec: v.durationSec,
    fileSizeBytes: Number(v.fileSizeBytes),
    mimeType: v.mimeType,
    privacy: v.privacy,
    allowComments: v.allowComments,
    status: v.status,
    shareCount: v.shareCount,
    createdAt: v.createdAt,
    author: {
      ...v.author,
      isFollowing: followingSet.has(v.authorId),
    },
    hashtags: v.hashtags.map((vh) => vh.hashtag),
    likesCount: v._count.likes,
    commentsCount: v._count.comments,
    viewsCount: v._count.views,
    savesCount: v._count.savedBy,
    isLiked: likedSet.has(v.id),
    isSaved: savedSet.has(v.id),
  }));
}

/**
 * Multi-signal recommendation scoring for the "For You" feed:
 * - Engagement score (likes, comments, views, shares)
 * - Freshness decay (newer videos get higher boost)
 * - Affinity boost (followed creators + user's preferred hashtags)
 * - Watched penalty (avoid repeating already-seen videos)
 */
export async function getRecommendedVideos(viewerId: string | undefined, page: number, limit: number) {
  const blockedIds = await getBlockedUserIds(viewerId);

  let followingIds = new Set<string>();
  let preferredHashtagIds = new Set<string>();
  let watchedVideoIds = new Set<string>();

  if (viewerId) {
    const [follows, recentLikes, recentViews] = await Promise.all([
      prisma.follow.findMany({
        where: { followerId: viewerId },
        select: { followingId: true },
      }),
      prisma.like.findMany({
        where: { userId: viewerId },
        take: 30,
        orderBy: { createdAt: 'desc' },
        select: {
          video: { select: { hashtags: { select: { hashtagId: true } } } },
        },
      }),
      prisma.view.findMany({
        where: { userId: viewerId },
        take: 100,
        orderBy: { createdAt: 'desc' },
        select: { videoId: true },
      }),
    ]);

    followingIds = new Set(follows.map((f) => f.followingId));
    for (const l of recentLikes) {
      for (const vh of l.video.hashtags) {
        preferredHashtagIds.add(vh.hashtagId);
      }
    }
    watchedVideoIds = new Set(recentViews.map((v) => v.videoId));
  }

  const candidates = await prisma.video.findMany({
    where: {
      status: 'READY',
      privacy: 'PUBLIC',
      author: { status: 'ACTIVE' },
      ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
    },
    include: {
      author: {
        select: { id: true, username: true, displayName: true, avatarUrl: true },
      },
      hashtags: {
        include: { hashtag: { select: { id: true, name: true } } },
      },
      _count: {
        select: { likes: true, comments: true, views: true, savedBy: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 120,
  });

  const now = Date.now();
  const scored = candidates.map((video) => {
    const ageHours = Math.max(1, (now - video.createdAt.getTime()) / (1000 * 60 * 60));
    const engagement =
      video._count.likes * 3 +
      video._count.comments * 4 +
      video._count.views * 0.4 +
      video.shareCount * 5;
    const freshness = 40 / Math.pow(ageHours + 2, 0.65);
    const followBoost = followingIds.has(video.authorId) ? 18 : 0;
    const hashtagMatches = video.hashtags.filter((vh) =>
      preferredHashtagIds.has(vh.hashtag.id)
    ).length;
    const interestBoost = hashtagMatches * 12;
    const watchedPenalty = watchedVideoIds.has(video.id) ? -35 : 0;

    const score = engagement * 0.25 + freshness + followBoost + interestBoost + watchedPenalty;
    return { video, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const start = (page - 1) * limit;
  const paged = scored.slice(start, start + limit).map((s) => s.video);
  const formatted = await formatVideosResponse(paged, viewerId);

  return {
    items: formatted,
    total: scored.length,
    page,
    hasMore: start + limit < scored.length,
  };
}
