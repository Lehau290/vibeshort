import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Eye, Flame, Hash, Heart, Play, UserPlus } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { formatCompactNumber } from '../../utils/format';
import type { Hashtag, Video } from '../../types';

interface ExploreCreator {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  followersCount: number;
  videosCount: number;
}

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sort, setSort] = useState<'popular' | 'likes' | 'latest'>('popular');
  const [category, setCategory] = useState<string>('All');
  const activeHashtag = searchParams.get('hashtag') || '';

  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [hashtags, setHashtags] = useState<Hashtag[]>([]);
  const [creators, setCreators] = useState<ExploreCreator[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadExplore = (targetPage = 1, append = false) => {
    setLoading(true);
    const params = new URLSearchParams({ sort, page: String(targetPage), limit: '12' });
    if (category !== 'All') params.set('category', category);
    if (activeHashtag) params.set('hashtag', activeHashtag);

    apiFetch<{
      videos: { items: Video[]; hasMore: boolean };
      hashtags: Hashtag[];
      creators: ExploreCreator[];
      categories: string[];
    }>(`/api/videos/explore?${params.toString()}`)
      .then((res) => {
        setVideos((prev) => (append ? [...prev, ...res.videos.items] : res.videos.items));
        setHasMore(res.videos.hasMore);
        setPage(targetPage);
        if (!append) {
          setHashtags(res.hashtags);
          setCreators(res.creators);
          setCategories(res.categories);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadExplore(1, false);
  }, [sort, category, activeHashtag]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#ff2d55] to-[#8b5cf6] text-white">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Explore VibeShort</h1>
            <p className="text-xs text-zinc-400">
              Trending videos, rising creators, and top hashtags
            </p>
          </div>
        </div>

        {/* Sort Filter */}
        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111118] p-1">
          {[
            { id: 'popular', label: 'Most Viewed' },
            { id: 'likes', label: 'Most Liked' },
            { id: 'latest', label: 'Latest' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSort(opt.id as 'popular' | 'likes' | 'latest')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                sort === opt.id
                  ? 'bg-[#ff2d55] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              category === cat
                ? 'border-white bg-white text-black'
                : 'border-white/10 bg-[#111118] text-zinc-300 hover:border-white/25'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Trending Hashtags */}
      {hashtags.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Hash className="h-4 w-4 text-[#00e5ff]" /> Trending Hashtags
            </h2>
            {activeHashtag && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="text-xs text-[#ff2d55] hover:underline"
              >
                Clear #{activeHashtag}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {hashtags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => setSearchParams({ hashtag: tag.name })}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  activeHashtag === tag.name
                    ? 'border-[#00e5ff] bg-[#00e5ff]/15 text-[#00e5ff]'
                    : 'border-white/10 bg-[#111118] text-zinc-300 hover:border-white/25'
                }`}
              >
                <span>#{tag.name}</span>
                <span className="text-zinc-500">{tag.videosCount ?? 0}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Suggested Creators */}
      {creators.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <UserPlus className="h-4 w-4 text-[#ff2d55]" /> Suggested Creators
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {creators.map((c) => (
              <Link
                key={c.id}
                to={`/profile/${c.username}`}
                className="flex flex-col items-center rounded-2xl border border-white/8 bg-[#111118] p-4 text-center transition hover:border-white/20 hover:bg-[#161620]"
              >
                <img
                  src={
                    c.avatarUrl ||
                    `https://api.dicebear.com/9.x/avataaars/svg?seed=${c.username}`
                  }
                  alt={c.displayName}
                  className="h-14 w-14 rounded-full object-cover ring-2 ring-white/10"
                />
                <p className="mt-2.5 truncate text-sm font-semibold text-white">{c.displayName}</p>
                <p className="text-xs text-zinc-400">@{c.username}</p>
                <p className="mt-2 text-[11px] text-zinc-500">
                  {formatCompactNumber(c.followersCount)} followers
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Video Grid */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
          <Flame className="h-4 w-4 text-[#ff2d55]" />
          {activeHashtag ? `Videos tagged #${activeHashtag}` : 'Discover Videos'}
        </h2>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[9/16] animate-pulse rounded-2xl bg-[#111118]"
              />
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#111118] py-16 text-center text-sm text-zinc-400">
            No videos found matching this filter.
          </div>
        ) : (
          <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {videos.map((v) => (
              <Link
                key={v.id}
                to={`/video/${v.id}`}
                className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/8 bg-[#111118]"
              >
                <video
                  src={v.videoUrl}
                  poster={v.thumbnailUrl || undefined}
                  muted
                  preload="metadata"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                <div className="absolute right-2.5 top-2.5 rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="line-clamp-1 text-sm font-semibold text-white">{v.title}</p>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-300">
                    <span>@{v.author.username}</span>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-0.5">
                        <Eye className="h-3 w-3" /> {formatCompactNumber(v.viewsCount)}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Heart className="h-3 w-3" /> {formatCompactNumber(v.likesCount)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {hasMore && (
            <div className="pt-4 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => loadExplore(page + 1, true)}
                className="rounded-xl border border-white/10 bg-[#111118] px-6 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Load More Videos'}
              </button>
            </div>
          )}
          </>
        )}
      </section>
    </div>
  );
}
