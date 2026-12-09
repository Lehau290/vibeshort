import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Users } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { VideoCard } from '../../components/VideoCard';
import type { Video } from '../../types';

export function FollowingPage() {
  const { user, openAuthModal } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [muted, setMuted] = useState(true);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadFollowing = useCallback(async (targetPage: number, append: boolean) => {
    if (targetPage === 1) setLoading(true);
    try {
      const res = await apiFetch<{ items: Video[]; hasMore: boolean }>(
        `/api/videos/following?page=${targetPage}&limit=5`
      );
      setVideos((prev) => (append ? [...prev, ...res.items] : res.items));
      setHasMore(res.hasMore);
      setPage(targetPage);
    } catch {
      if (!append) setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadFollowing(1, false);
    } else {
      setLoading(false);
    }
  }, [user, loadFollowing]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore) {
          loadFollowing(page + 1, true);
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, page, loadFollowing]);

  if (!user) {
    return (
      <div className="flex min-h-[75dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ff2d55]/15 text-[#ff2d55]">
          <Users className="h-8 w-8" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Following Feed</h1>
        <p className="max-w-sm text-sm text-zinc-400">
          Sign in to watch the latest short videos from creators you follow.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="rounded-xl bg-[#ff2d55] px-6 py-2.5 text-sm font-semibold text-white hover:brightness-110"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="no-scrollbar flex h-[calc(100dvh-4rem)] w-full snap-y snap-mandatory flex-col items-center gap-6 overflow-y-auto px-3 py-4">
      {loading ? (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#ff2d55]" />
        </div>
      ) : videos.length === 0 ? (
        <div className="flex h-full max-w-sm flex-col items-center justify-center gap-4 text-center">
          <Users className="h-12 w-12 text-zinc-500" />
          <h2 className="font-display text-xl font-bold text-white">
            You&apos;re not following anyone yet
          </h2>
          <p className="text-sm text-zinc-400">
            Discover creators on Explore and follow them to see their latest uploads here.
          </p>
          <Link
            to="/explore"
            className="rounded-xl bg-[#ff2d55] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110"
          >
            Discover Creators
          </Link>
        </div>
      ) : (
        <>
          {videos.map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
            />
          ))}
          <div ref={sentinelRef} className="h-12 shrink-0" />
        </>
      )}
    </div>
  );
}
