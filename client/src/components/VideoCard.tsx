import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Flag,
  Heart,
  Loader2,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatCompactNumber, formatDuration } from '../utils/format';
import { CommentDrawer } from './CommentDrawer';
import { ShareModal } from './ShareModal';
import { ReportModal } from './ReportModal';
import type { Video } from '../types';

interface VideoCardProps {
  video: Video;
  muted: boolean;
  onToggleMute: () => void;
  onVideoUpdated?: (video: Video) => void;
}

export function VideoCard({ video: initialVideo, muted, onToggleMute, onVideoUpdated }: VideoCardProps) {
  const { user, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const [video, setVideo] = useState<Video>(initialVideo);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialVideo.durationSec || 0);
  const [showHeartPop, setShowHeartPop] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const viewRecordedRef = useRef(false);
  const clickTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setVideo(initialVideo);
  }, [initialVideo]);

  const updateState = (next: Video) => {
    setVideo(next);
    onVideoUpdated?.(next);
  };

  // IntersectionObserver for auto-play/pause
  useEffect(() => {
    const el = containerRef.current;
    const vid = videoRef.current;
    if (!el || !vid) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            vid
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          } else {
            vid.pause();
            setIsPlaying(false);
          }
        }
      },
      { threshold: [0.65] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Record view after 2 seconds of playback
  useEffect(() => {
    if (!isPlaying || viewRecordedRef.current) return;
    const timer = window.setTimeout(() => {
      viewRecordedRef.current = true;
      apiFetch(`/api/videos/${video.id}/view`, {
        method: 'POST',
        body: JSON.stringify({ watchSeconds: 3 }),
      }).catch(() => {});
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [isPlaying, video.id]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleLike = async (forceLike = false) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (forceLike && video.isLiked) {
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 750);
      return;
    }

    const nextLiked = !video.isLiked;
    const optimistic: Video = {
      ...video,
      isLiked: nextLiked,
      likesCount: Math.max(0, video.likesCount + (nextLiked ? 1 : -1)),
    };
    updateState(optimistic);

    if (nextLiked) {
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 750);
    }

    try {
      const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
        `/api/videos/${video.id}/like`,
        { method: nextLiked ? 'POST' : 'DELETE' }
      );
      updateState({ ...optimistic, isLiked: res.isLiked, likesCount: res.likesCount });
    } catch {
      updateState(video);
    }
  };

  const handleVideoSurfaceClick = () => {
    if (clickTimeoutRef.current) {
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      handleLike(true);
    } else {
      clickTimeoutRef.current = window.setTimeout(() => {
        clickTimeoutRef.current = null;
        togglePlay();
      }, 220);
    }
  };

  const handleSave = async () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const nextSaved = !video.isSaved;
    const optimistic: Video = {
      ...video,
      isSaved: nextSaved,
      savesCount: Math.max(0, video.savesCount + (nextSaved ? 1 : -1)),
    };
    updateState(optimistic);
    try {
      const res = await apiFetch<{ isSaved: boolean; savesCount: number }>(
        `/api/videos/${video.id}/save`,
        { method: nextSaved ? 'POST' : 'DELETE' }
      );
      updateState({ ...optimistic, isSaved: res.isSaved, savesCount: res.savesCount });
      showToast(nextSaved ? 'Saved to bookmarks' : 'Removed from bookmarks', 'success');
    } catch {
      updateState(video);
    }
  };

  const handleFollow = async () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const nextFollowing = !video.author.isFollowing;
    updateState({
      ...video,
      author: { ...video.author, isFollowing: nextFollowing },
    });
    try {
      await apiFetch(`/api/users/${video.author.id}/follow`, {
        method: nextFollowing ? 'POST' : 'DELETE',
      });
      showToast(
        nextFollowing ? `Following @${video.author.username}` : `Unfollowed @${video.author.username}`,
        'success'
      );
    } catch {
      updateState(video);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    const pct = Number(e.target.value);
    vid.currentTime = (pct / 100) * vid.duration;
    setProgress(pct);
  };

  return (
    <article
      ref={containerRef}
      className="relative flex h-[calc(100dvh-11.5rem)] w-full max-w-[420px] snap-start items-center justify-center md:h-[calc(100dvh-8.5rem)]"
    >
      {/* 9:16 Video Frame */}
      <div className="relative aspect-[9/16] h-full max-h-full w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d14] shadow-2xl shadow-black/70">
        {hasError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-400" />
            <p className="text-sm font-medium text-zinc-200">Unable to play this video</p>
            <button
              type="button"
              onClick={() => {
                setHasError(false);
                videoRef.current?.load();
              }}
              className="rounded-xl bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/15"
            >
              Retry
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={video.videoUrl}
            poster={video.thumbnailUrl || undefined}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            onClick={handleVideoSurfaceClick}
            onWaiting={() => setIsBuffering(true)}
            onCanPlay={() => setIsBuffering(false)}
            onPlaying={() => {
              setIsBuffering(false);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onError={() => {
              setIsBuffering(false);
              setHasError(true);
            }}
            onTimeUpdate={() => {
              const vid = videoRef.current;
              if (vid && vid.duration) {
                setCurrentTime(vid.currentTime);
                setDuration(vid.duration);
                setProgress((vid.currentTime / vid.duration) * 100);
              }
            }}
            className="h-full w-full cursor-pointer object-cover"
          />
        )}

        {/* Top gradient & Mute button */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 via-black/20 to-transparent p-3.5">
          <Link
            to={`/video/${video.id}`}
            className="pointer-events-auto rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur-md hover:bg-black/60"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="pointer-events-auto rounded-full bg-black/45 p-2 text-white backdrop-blur-md transition hover:bg-black/65"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>

        {/* Center Play/Pause & Buffering & Heart Pop */}
        {isBuffering && !hasError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-white/80" />
          </div>
        )}

        {!isPlaying && !isBuffering && !hasError && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play video"
            className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:scale-105"
          >
            <Play className="ml-1 h-7 w-7 fill-current" />
          </button>
        )}

        {showHeartPop && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart className="animate-heart-pop h-24 w-24 fill-[#ff2d55] text-[#ff2d55] drop-shadow-2xl" />
          </div>
        )}

        {/* Bottom gradient + Metadata */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pb-5 pt-16 pr-16">
          <Link
            to={`/profile/${video.author.username}`}
            className="pointer-events-auto inline-flex items-center gap-1.5 text-sm font-bold text-white hover:underline"
          >
            @{video.author.username}
          </Link>
          <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-zinc-100">{video.title}</h3>
          {video.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-zinc-300">{video.description}</p>
          )}
          {video.hashtags.length > 0 && (
            <div className="pointer-events-auto mt-1.5 flex flex-wrap gap-1.5">
              {video.hashtags.slice(0, 4).map((tag) => (
                <Link
                  key={tag.id}
                  to={`/explore?hashtag=${tag.name}`}
                  className="text-xs font-semibold text-[#00e5ff] hover:underline"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-200">
            <Music2 className="h-3.5 w-3.5 shrink-0 text-[#ff2d55]" />
            <span className="truncate">{video.musicTitle || 'Original Sound'}</span>
          </div>
        </div>

        {/* Right-side Action Stack */}
        <div className="absolute bottom-6 right-2.5 flex flex-col items-center gap-4">
          <div className="relative mb-1">
            <Link to={`/profile/${video.author.username}`}>
              <img
                src={
                  video.author.avatarUrl ||
                  `https://api.dicebear.com/9.x/avataaars/svg?seed=${video.author.username}`
                }
                alt={video.author.displayName}
                className="h-11 w-11 rounded-full border-2 border-white/80 object-cover shadow-lg"
              />
            </Link>
            {user?.id !== video.author.id && (
              <button
                type="button"
                onClick={handleFollow}
                aria-label={video.author.isFollowing ? 'Following' : 'Follow creator'}
                className={`absolute -bottom-2 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full text-white shadow transition ${
                  video.author.isFollowing ? 'bg-emerald-500' : 'bg-[#ff2d55] hover:scale-110'
                }`}
              >
                {video.author.isFollowing ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleLike(false)}
            className="flex flex-col items-center gap-1 text-white transition active:scale-90"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-md ${
                video.isLiked ? 'text-[#ff2d55]' : 'text-white hover:bg-black/65'
              }`}
            >
              <Heart className={`h-5 w-5 ${video.isLiked ? 'fill-current' : ''}`} />
            </span>
            <span className="text-[11px] font-semibold drop-shadow">
              {formatCompactNumber(video.likesCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="flex flex-col items-center gap-1 text-white transition active:scale-90"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold drop-shadow">
              {formatCompactNumber(video.commentsCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex flex-col items-center gap-1 text-white transition active:scale-90"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-md ${
                video.isSaved ? 'text-[#00e5ff]' : 'text-white hover:bg-black/65'
              }`}
            >
              <Bookmark className={`h-5 w-5 ${video.isSaved ? 'fill-current' : ''}`} />
            </span>
            <span className="text-[11px] font-semibold drop-shadow">
              {formatCompactNumber(video.savesCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="flex flex-col items-center gap-1 text-white transition active:scale-90"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65">
              <Share2 className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold drop-shadow">
              {formatCompactNumber(video.shareCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user) return openAuthModal('login');
              setReportOpen(true);
            }}
            aria-label="Report video"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-zinc-300 backdrop-blur-md hover:text-rose-400"
          >
            <Flag className="h-3.5 w-3.5" />
          </button>

          {/* Spinning Music Vinyl Disc */}
          <div
            className={`mt-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-zinc-700 bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 shadow-lg ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            title={video.musicTitle || 'Original Sound'}
          >
            <img
              src={
                video.author.avatarUrl ||
                `https://api.dicebear.com/9.x/avataaars/svg?seed=${video.author.username}`
              }
              alt=""
              className="h-5 w-5 rounded-full object-cover"
            />
          </div>
        </div>

        {/* Playback Timer */}
        {duration > 0 && (
          <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-zinc-200 backdrop-blur-sm">
            {formatDuration(currentTime)} / {formatDuration(duration)}
          </div>
        )}

        {/* Interactive Progress Bar */}
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={progress}
          onChange={handleSeek}
          aria-label="Video progress"
          className="absolute inset-x-0 bottom-0 z-20 h-1.5 w-full cursor-pointer accent-[#ff2d55] opacity-80 transition-opacity hover:opacity-100"
        />
      </div>

      <CommentDrawer
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        videoId={video.id}
        videoAuthorId={video.authorId}
        allowComments={video.allowComments}
        onCountChange={(delta) =>
          updateState({ ...video, commentsCount: Math.max(0, video.commentsCount + delta) })
        }
      />

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        video={video}
        onShared={(newCount) => updateState({ ...video, shareCount: newCount })}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="VIDEO"
        targetId={video.id}
      />
    </article>
  );
}
