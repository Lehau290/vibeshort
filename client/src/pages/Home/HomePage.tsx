import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Hash,
  Keyboard,
  Loader2,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { VideoCard } from '../../components/VideoCard';
import { formatCompactNumber } from '../../utils/format';
import type { Hashtag, Video } from '../../types';

type FeedTab = 'for-you' | 'following' | 'trending' | 'latest';

const TABS: Array<{ id: FeedTab; label: string; icon: typeof Sparkles }> = [
  { id: 'for-you', label: 'For You', icon: Sparkles },
  { id: 'following', label: 'Following', icon: Users },
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'latest', label: 'Latest', icon: Clock },
];

interface SuggestedCreator {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  followersCount: number;
  isFollowing?: boolean;
}

export function HomePage() {
  const { user, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<FeedTab>('for-you');
  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [muted, setMuted] = useState(true);

  const [trendingTags, setTrendingTags] = useState<Hashtag[]>([]);
  const [creators, setCreators] = useState<SuggestedCreator[]>([]);

  const feedRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ hashtags: Hashtag[]; creators: SuggestedCreator[] }>('/api/videos/explore?limit=1')
      .then((res) => {
        setTrendingTags(res.hashtags.slice(0, 8));
        setCreators(res.creators.slice(0, 5));
      })
      .catch(() => {});
  }, []);

  const loadFeed = useCallback(
    async (targetTab: FeedTab, targetPage: number, append: boolean) => {
      if (targetPage === 1) setLoading(true);
      else setLoadingMore(true);

      try {
        const res = await apiFetch<{
          items: Video[];
          hasMore: boolean;
        }>(`/api/videos/feed?tab=${targetTab}&page=${targetPage}&limit=5`);

        setVideos((prev) => (append ? [...prev, ...res.items] : res.items));
        setHasMore(res.hasMore);
        setPage(targetPage);
      } catch {
        if (!append) setVideos([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    loadFeed(tab, 1, false);
  }, [tab, loadFeed]);

  // Infinite scroll sentinel
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loadingMore || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loadingMore) {
          loadFeed(tab, page + 1, true);
        }
      },
      { rootMargin: '300px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, page, tab, loadFeed]);

  const scrollFeedBy = (direction: 'up' | 'down') => {
    if (!feedRef.current) return;
    const offset = direction === 'down' ? window.innerHeight * 0.85 : -window.innerHeight * 0.85;
    feedRef.current.scrollBy({ top: offset, behavior: 'smooth' });
  };

  // Keyboard navigation on desktop (ArrowDown / ArrowUp / M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollFeedBy('down');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollFeedBy('up');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleQuickFollow = async (creator: SuggestedCreator) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const next = !creator.isFollowing;
    setCreators((prev) =>
      prev.map((c) => (c.id === creator.id ? { ...c, isFollowing: next } : c))
    );
    try {
      await apiFetch(`/api/users/${creator.id}/follow`, {
        method: next ? 'POST' : 'DELETE',
      });
      showToast(next ? `Following @${creator.username}` : `Unfollowed @${creator.username}`, 'success');
    } catch {
      setCreators((prev) =>
        prev.map((c) => (c.id === creator.id ? { ...c, isFollowing: !next } : c))
      );
      showToast('Could not update follow status', 'error');
    }
  };

  return (
    <div className="flex flex-col">
      {/* Top Feed Tabs */}
      <div className="sticky top-14 z-10 flex w-full items-center justify-center gap-1.5 border-b border-white/8 bg-[#08080c]/85 px-4 py-2.5 backdrop-blur-xl md:top-15">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === 'following' && !user) {
                  openAuthModal('login');
                  return;
                }
                setTab(t.id);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-white text-black shadow-sm'
                  : 'text-zinc-400 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Feed + Desktop Right Rail */}
      <div className="mx-auto flex w-full max-w-[1160px] justify-center gap-6 px-3">
        {/* Center Snap-Scroll Feed */}
        <div className="relative flex flex-1 justify-center">
          <div
            ref={feedRef}
            className="no-scrollbar flex h-[calc(100dvh-10.5rem)] w-full snap-y snap-mandatory flex-col items-center gap-6 overflow-y-auto py-4 md:h-[calc(100dvh-7.5rem)]"
          >
            {loading ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-zinc-400">
                <Loader2 className="h-8 w-8 animate-spin text-[#ff2d55]" />
                <p className="text-sm">Loading your feed...</p>
              </div>
            ) : videos.length === 0 ? (
              <div className="flex h-full max-w-sm flex-col items-center justify-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5">
                  <TrendingUp className="h-8 w-8 text-[#00e5ff]" />
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  {tab === 'following'
                    ? 'Follow creators to see their videos here'
                    : 'No videos available yet'}
                </h2>
                <p className="text-sm text-zinc-400">
                  {tab === 'following'
                    ? 'Explore trending creators and tap Follow to customize your feed.'
                    : 'Be the first to upload a short video on VibeShort!'}
                </p>
                <div className="flex gap-3">
                  <Link
                    to="/explore"
                    className="rounded-xl bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
                  >
                    Explore Creators
                  </Link>
                  {user && (
                    <Link
                      to="/upload"
                      className="rounded-xl bg-[#ff2d55] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
                    >
                      Upload Video
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <>
                {videos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    muted={muted}
                    onToggleMute={() => setMuted((m) => !m)}
                    onVideoUpdated={(updated) =>
                      setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))
                    }
                  />
                ))}
                <div ref={sentinelRef} className="flex h-16 shrink-0 items-center justify-center">
                  {loadingMore && <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />}
                </div>
              </>
            )}
          </div>

          {/* Desktop Floating Up/Down Video Controls */}
          {videos.length > 1 && (
            <div className="hidden flex-col gap-2 self-center pl-2 lg:flex">
              <button
                type="button"
                onClick={() => scrollFeedBy('up')}
                aria-label="Previous video"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#12121a] text-zinc-300 shadow-lg transition hover:border-white/25 hover:bg-white/10 hover:text-white"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollFeedBy('down')}
                aria-label="Next video"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#12121a] text-zinc-300 shadow-lg transition hover:border-white/25 hover:bg-white/10 hover:text-white"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>

        {/* Desktop Right Discovery Rail */}
        <aside className="hidden w-[300px] shrink-0 flex-col gap-5 py-4 xl:flex">
          {creators.length > 0 && (
            <div className="rounded-2xl border border-white/8 bg-[#111118] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-white">Suggested Creators</h3>
                <Link to="/explore" className="text-[11px] font-medium text-[#00e5ff] hover:underline">
                  See all
                </Link>
              </div>
              <div className="space-y-3">
                {creators.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2">
                    <Link to={`/profile/${c.username}`} className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={
                          c.avatarUrl ||
                          `https://api.dicebear.com/9.x/avataaars/svg?seed=${c.username}`
                        }
                        alt={c.displayName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white hover:underline">
                          {c.displayName}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {formatCompactNumber(c.followersCount)} followers
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleQuickFollow(c)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        c.isFollowing
                          ? 'border border-white/15 bg-white/5 text-zinc-300'
                          : 'bg-[#ff2d55]/15 text-[#ff2d55] hover:bg-[#ff2d55] hover:text-white'
                      }`}
                    >
                      {c.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {trendingTags.length > 0 && (
            <div className="rounded-2xl border border-white/8 bg-[#111118] p-4">
              <h3 className="mb-3 flex items-center gap-1.5 font-display text-sm font-bold text-white">
                <Hash className="h-4 w-4 text-[#00e5ff]" /> Trending Hashtags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {trendingTags.map((tag) => (
                  <Link
                    key={tag.id}
                    to={`/explore?hashtag=${tag.name}`}
                    className="rounded-lg border border-white/8 bg-white/4 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-[#00e5ff]/40 hover:text-[#00e5ff]"
                  >
                    #{tag.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-white/8 bg-[#111118] p-4 text-xs text-zinc-400">
            <h3 className="mb-2.5 flex items-center gap-1.5 font-display text-sm font-bold text-white">
              <Keyboard className="h-4 w-4 text-[#ff2d55]" /> Shortcuts
            </h3>
            <ul className="space-y-1.5">
              <li className="flex justify-between">
                <span>Next / Prev video</span>
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200">
                  ↑ / ↓
                </kbd>
              </li>
              <li className="flex justify-between">
                <span>Mute / Unmute</span>
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200">
                  M
                </kbd>
              </li>
              <li className="flex justify-between">
                <span>Quick Like</span>
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200">
                  Double click
                </kbd>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
