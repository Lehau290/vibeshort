import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Eye,
  Flag,
  Heart,
  Loader2,
  MessageCircle,
  Music2,
  Pencil,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCompactNumber, formatRelativeTime } from '../../utils/format';
import { ShareModal } from '../../components/ShareModal';
import { ReportModal } from '../../components/ReportModal';
import { EditVideoModal } from '../../components/EditVideoModal';
import type { CommentItem, Video } from '../../types';

export function VideoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();

  const [video, setVideo] = useState<Video | null>(null);
  const [related, setRelated] = useState<Video[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      apiFetch<{ video: Video; related: Video[] }>(`/api/videos/${id}`),
      apiFetch<{ items: CommentItem[] }>(`/api/videos/${id}/comments?limit=30`),
    ])
      .then(([vRes, cRes]) => {
        setVideo(vRes.video);
        setRelated(vRes.related);
        setComments(cRes.items);
        apiFetch(`/api/videos/${id}/view`, {
          method: 'POST',
          body: JSON.stringify({ watchSeconds: 1 }),
        }).catch(() => {});
      })
      .catch((err) => setError(err.message || 'Video not found'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#ff2d55]" />
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-lg font-semibold text-white">{error || 'Video not found'}</p>
        <Link
          to="/"
          className="rounded-xl bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/15"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const handleLike = async () => {
    if (!user) return openAuthModal('login');
    const next = !video.isLiked;
    const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
      `/api/videos/${video.id}/like`,
      { method: next ? 'POST' : 'DELETE' }
    );
    setVideo({ ...video, isLiked: res.isLiked, likesCount: res.likesCount });
  };

  const handleSave = async () => {
    if (!user) return openAuthModal('login');
    const next = !video.isSaved;
    const res = await apiFetch<{ isSaved: boolean; savesCount: number }>(
      `/api/videos/${video.id}/save`,
      { method: next ? 'POST' : 'DELETE' }
    );
    setVideo({ ...video, isSaved: res.isSaved, savesCount: res.savesCount });
  };

  const handleFollow = async () => {
    if (!user) return openAuthModal('login');
    const next = !video.author.isFollowing;
    await apiFetch(`/api/users/${video.author.id}/follow`, {
      method: next ? 'POST' : 'DELETE',
    });
    setVideo({ ...video, author: { ...video.author, isFollowing: next } });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuthModal('login');
    if (!newComment.trim()) return;
    const created = await apiFetch<CommentItem>(`/api/videos/${video.id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: newComment.trim(), parentId: replyTo?.id || null }),
    });
    if (replyTo) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === replyTo.id ? { ...c, replies: [...(c.replies || []), created] } : c
        )
      );
    } else {
      setComments((prev) => [created, ...prev]);
    }
    setVideo({ ...video, commentsCount: video.commentsCount + 1 });
    setNewComment('');
    setReplyTo(null);
  };

  const handleLikeComment = async (commentId: string) => {
    if (!user) return openAuthModal('login');
    const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
      `/api/comments/${commentId}/like`,
      { method: 'POST' }
    );
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, isLiked: res.isLiked, likesCount: res.likesCount }
          : {
              ...c,
              replies: c.replies?.map((r) =>
                r.id === commentId ? { ...r, isLiked: res.isLiked, likesCount: res.likesCount } : r
              ),
            }
      )
    );
  };

  const handleDeleteComment = async (commentId: string) => {
    await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
    setComments((prev) =>
      prev
        .filter((c) => c.id !== commentId)
        .map((c) => ({ ...c, replies: c.replies?.filter((r) => r.id !== commentId) }))
    );
    setVideo({ ...video, commentsCount: Math.max(0, video.commentsCount - 1) });
  };

  const handleDeleteVideo = async () => {
    if (!window.confirm('Delete this video permanently?')) return;
    await apiFetch(`/api/videos/${video.id}`, { method: 'DELETE' });
    navigate(`/profile/${user?.username}`);
  };

  const canDelete = user && (user.id === video.authorId || user.role === 'ADMIN');

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Video Player */}
        <div className="flex justify-center rounded-2xl border border-white/10 bg-black p-2 lg:col-span-6">
          <video
            src={video.videoUrl}
            poster={video.thumbnailUrl || undefined}
            controls
            autoPlay
            playsInline
            className="aspect-[9/16] max-h-[78dvh] w-full max-w-[420px] rounded-xl object-contain"
          />
        </div>

        {/* Info & Comments */}
        <div className="flex flex-col rounded-2xl border border-white/8 bg-[#111118] p-5 lg:col-span-6">
          {/* Author Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
            <Link to={`/profile/${video.author.username}`} className="flex items-center gap-3">
              <img
                src={
                  video.author.avatarUrl ||
                  `https://api.dicebear.com/9.x/avataaars/svg?seed=${video.author.username}`
                }
                alt={video.author.displayName}
                className="h-11 w-11 rounded-full object-cover"
              />
              <div>
                <p className="font-semibold text-white hover:underline">
                  {video.author.displayName}
                </p>
                <p className="text-xs text-zinc-400">
                  @{video.author.username} · {formatRelativeTime(video.createdAt)}
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              {user?.id !== video.authorId && (
                <button
                  type="button"
                  onClick={handleFollow}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    video.author.isFollowing
                      ? 'border border-white/15 bg-white/5 text-white'
                      : 'bg-[#ff2d55] text-white hover:brightness-110'
                  }`}
                >
                  {video.author.isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
              {canDelete && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/10 hover:text-white"
                    title="Edit video"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteVideo}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-400 hover:bg-rose-500/20"
                    title="Delete video"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Caption & Stats */}
          <div className="space-y-3 border-b border-white/10 py-4">
            <h1 className="font-display text-lg font-bold text-white">{video.title}</h1>
            {video.description && <p className="text-sm text-zinc-300">{video.description}</p>}
            {video.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {video.hashtags.map((t) => (
                  <Link
                    key={t.id}
                    to={`/explore?hashtag=${t.name}`}
                    className="text-xs font-semibold text-[#00e5ff] hover:underline"
                  >
                    #{t.name}
                  </Link>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Music2 className="h-3.5 w-3.5 text-[#ff2d55]" />
              <span>{video.musicTitle || 'Original Sound'}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleLike}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  video.isLiked
                    ? 'border-[#ff2d55]/50 bg-[#ff2d55]/15 text-[#ff2d55]'
                    : 'border-white/10 bg-white/5 text-zinc-200'
                }`}
              >
                <Heart className={`h-4 w-4 ${video.isLiked ? 'fill-current' : ''}`} />
                {formatCompactNumber(video.likesCount)}
              </button>
              <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-300">
                <MessageCircle className="h-4 w-4" />
                {formatCompactNumber(video.commentsCount)}
              </span>
              <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-300">
                <Eye className="h-4 w-4" />
                {formatCompactNumber(video.viewsCount)}
              </span>
              <button
                type="button"
                onClick={handleSave}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  video.isSaved
                    ? 'border-[#00e5ff]/50 bg-[#00e5ff]/15 text-[#00e5ff]'
                    : 'border-white/10 bg-white/5 text-zinc-200'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${video.isSaved ? 'fill-current' : ''}`} />
                Save
              </button>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-200"
              >
                <Share2 className="h-4 w-4" /> Share
              </button>
              <button
                type="button"
                onClick={() => (user ? setReportOpen(true) : openAuthModal('login'))}
                className="ml-auto text-xs text-zinc-400 hover:text-rose-400"
              >
                <Flag className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Inline Comments */}
          <div className="flex-1 space-y-3 overflow-y-auto py-4 max-h-72">
            {comments.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">No comments yet.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="space-y-2">
                  <div className="flex gap-2.5">
                    <img
                      src={
                        c.author.avatarUrl ||
                        `https://api.dicebear.com/9.x/avataaars/svg?seed=${c.author.username}`
                      }
                      alt={c.author.displayName}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-200">
                        @{c.author.username}{' '}
                        <span className="font-normal text-zinc-500">
                          {formatRelativeTime(c.createdAt)}
                        </span>
                      </p>
                      <p className="text-sm text-zinc-300">{c.content}</p>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
                        <button
                          type="button"
                          onClick={() => handleLikeComment(c.id)}
                          className={`flex items-center gap-1 ${c.isLiked ? 'text-[#ff2d55]' : 'hover:text-white'}`}
                        >
                          <Heart className={`h-3 w-3 ${c.isLiked ? 'fill-current' : ''}`} />
                          {c.likesCount}
                        </button>
                        {video.allowComments && (
                          <button
                            type="button"
                            onClick={() => setReplyTo(c)}
                            className="hover:text-white"
                          >
                            Reply
                          </button>
                        )}
                        {user &&
                          (user.id === c.author.id ||
                            user.id === video.authorId ||
                            user.role === 'ADMIN') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-rose-400/80 hover:text-rose-400"
                            >
                              Delete
                            </button>
                          )}
                      </div>
                    </div>
                  </div>
                  {c.replies?.map((r) => (
                    <div key={r.id} className="ml-9 flex gap-2">
                      <img
                        src={
                          r.author.avatarUrl ||
                          `https://api.dicebear.com/9.x/avataaars/svg?seed=${r.author.username}`
                        }
                        alt={r.author.displayName}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-zinc-200">
                          @{r.author.username}{' '}
                          <span className="font-normal text-zinc-500">
                            {formatRelativeTime(r.createdAt)}
                          </span>
                        </p>
                        <p className="text-xs text-zinc-300">{r.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>

          {video.allowComments && (
            <form onSubmit={handleAddComment} className="mt-2 space-y-1.5 border-t border-white/10 pt-3">
              {replyTo && (
                <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
                  <span>Replying to @{replyTo.author.username}</span>
                  <button type="button" onClick={() => setReplyTo(null)} className="text-zinc-400 hover:text-white">
                    Cancel
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder={user ? 'Write a comment...' : 'Sign in to comment...'}
                  className="flex-1 rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
                />
                <button
                  type="submit"
                  disabled={!newComment.trim()}
                  className="rounded-xl bg-[#ff2d55] px-4 text-white disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Related Videos */}
      {related.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="font-display text-lg font-bold text-white">Related Videos</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {related.map((rv) => (
              <Link
                key={rv.id}
                to={`/video/${rv.id}`}
                className="group relative aspect-[9/16] overflow-hidden rounded-xl border border-white/8 bg-[#111118]"
              >
                <video
                  src={rv.videoUrl}
                  muted
                  preload="metadata"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2.5">
                  <p className="line-clamp-1 text-xs font-semibold text-white">{rv.title}</p>
                  <p className="text-[11px] text-zinc-400">@{rv.author.username}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        video={video}
        onShared={(shareCount) => setVideo({ ...video, shareCount })}
      />
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="VIDEO"
        targetId={video.id}
      />
      <EditVideoModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        video={video}
        onUpdated={(updated) => setVideo(updated)}
      />
    </div>
  );
}
