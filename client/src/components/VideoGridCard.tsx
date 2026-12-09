import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, Play } from 'lucide-react';
import { formatCompactNumber, formatDuration } from '../utils/format';
import type { Video } from '../types';

interface VideoGridCardProps {
  video: Video;
  showAuthor?: boolean;
  actions?: React.ReactNode;
}

export function VideoGridCard({ video, showAuthor = true, actions }: VideoGridCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleMouseEnter = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.play().catch(() => {});
  };

  const handleMouseLeave = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    vid.currentTime = 0;
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/8 bg-[#111118] transition hover:border-white/20"
    >
      <Link to={`/video/${video.id}`} className="block h-full w-full">
        <video
          ref={videoRef}
          src={video.videoUrl}
          poster={video.thumbnailUrl || undefined}
          muted
          loop
          playsInline
          preload="metadata"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />

        {video.durationSec > 0 && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-sm">
            {formatDuration(video.durationSec)}
          </span>
        )}

        <div className="absolute right-2.5 top-2.5 rounded-full bg-black/45 p-1.5 text-white opacity-90 backdrop-blur-sm transition group-hover:opacity-0">
          <Play className="h-3.5 w-3.5 fill-current" />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <p className="line-clamp-1 text-sm font-semibold text-white">{video.title}</p>
          <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-300">
            {showAuthor ? (
              <span className="truncate pr-2 text-zinc-400">@{video.author.username}</span>
            ) : (
              <span className="text-zinc-400">{video.category || 'Short'}</span>
            )}
            <div className="flex shrink-0 items-center gap-2">
              <span className="flex items-center gap-0.5">
                <Eye className="h-3 w-3" /> {formatCompactNumber(video.viewsCount)}
              </span>
              <span className="flex items-center gap-0.5">
                <Heart className="h-3 w-3" /> {formatCompactNumber(video.likesCount)}
              </span>
            </div>
          </div>
        </div>
      </Link>
      {actions}
    </div>
  );
}
