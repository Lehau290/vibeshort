import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Loader2, Sparkles, TrendingUp, Users, Clock } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { VideoCard } from '../../components/VideoCard';
import type { Video } from '../../types';

type FeedTab = 'for-you' | 'following' | 'trending' | 'latest';

const TABS: Array<{ id: FeedTab; label: string; icon: typeof Sparkles }> = [
  { id: 'for-you', label: 'For You', icon: Sparkles },
  { id: 'following', label: 'Following', icon: Users },
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'latest', label: 'Latest', icon: Clock },
];

export function HomePage() {
  const { user, openAuthModal } = useAuth();
  const [tab, setTab] = useState<FeedTab>('for-you');
  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [muted, setMuted] = useState(true);

  const feedRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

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

  // Keyboard navigation on desktop (ArrowDown / ArrowUp / M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      } else if (e.key === 'ArrowDown' && feedRef.current) {
        e.preventDefault();
        feedRef.current.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' });
      } else if (e.key === 'ArrowUp' && feedRef.current) {
        e.preventDefault();
        feedRef.current.scrollBy({ top: -window.innerHeight * 0.85, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex flex-col items-center">
      {/* Top Feed Tabs */}
      <div className="sticky top-14 z-20 flex w-full items-center justify-center gap-1.5 border-b border-white/8 bg-[#08080c]/85 px-4 py-2.5 backdrop-blur-xl md:top-0">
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

      {/* Snap-Scroll Vertical Video Feed */}
      <div
        ref={feedRef}
        className="no-scrollbar flex h-[calc(100dvh-7.5rem)] w-full snap-y snap-mandatory flex-col items-center gap-6 overflow-y-auto px-3 py-4 sm:h-[calc(100dvh-3.5rem)]"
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
    </div>
  );
}
