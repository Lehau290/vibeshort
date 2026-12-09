import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Pencil, Send, Trash2, X } from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeTime } from '../utils/format';
import type { CommentItem } from '../types';

interface CommentDrawerProps {
  open: boolean;
  onClose: () => void;
  videoId: string;
  videoAuthorId: string;
  allowComments: boolean;
  onCountChange?: (delta: number) => void;
}

export function CommentDrawer({
  open,
  onClose,
  videoId,
  videoAuthorId,
  allowComments,
  onCountChange,
}: CommentDrawerProps) {
  const { user, openAuthModal } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchComments = async (targetPage = 1, append = false) => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        items: CommentItem[];
        hasMore: boolean;
      }>(`/api/videos/${videoId}/comments?page=${targetPage}&limit=20`);
      setComments((prev) => (append ? [...prev, ...res.items] : res.items));
      setHasMore(res.hasMore);
      setPage(targetPage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      fetchComments(1, false);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, videoId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!newContent.trim() || submitting) return;

    setSubmitting(true);
    try {
      const created = await apiFetch<CommentItem>(`/api/videos/${videoId}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: newContent.trim(),
          parentId: replyTo?.id || null,
        }),
      });

      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.id
              ? {
                  ...c,
                  repliesCount: (c.repliesCount || 0) + 1,
                  replies: [...(c.replies || []), created],
                }
              : c
          )
        );
      } else {
        setComments((prev) => [created, ...prev]);
      }

      setNewContent('');
      setReplyTo(null);
      onCountChange?.(1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
      `/api/comments/${commentId}/like`,
      { method: 'POST' }
    );
    setComments((prev) =>
      prev.map((c) => {
        if (c.id === commentId) {
          return { ...c, isLiked: res.isLiked, likesCount: res.likesCount };
        }
        return {
          ...c,
          replies: c.replies?.map((r) =>
            r.id === commentId ? { ...r, isLiked: res.isLiked, likesCount: res.likesCount } : r
          ),
        };
      })
    );
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editingContent.trim()) return;
    await apiFetch(`/api/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: editingContent.trim() }),
    });
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, content: editingContent.trim() }
          : {
              ...c,
              replies: c.replies?.map((r) =>
                r.id === commentId ? { ...r, content: editingContent.trim() } : r
              ),
            }
      )
    );
    setEditingId(null);
  };

  const handleDelete = async (commentId: string) => {
    await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
    setComments((prev) =>
      prev
        .filter((c) => c.id !== commentId)
        .map((c) => ({
          ...c,
          replies: c.replies?.filter((r) => r.id !== commentId),
        }))
    );
    onCountChange?.(-1);
  };

  const renderComment = (c: CommentItem, isReply = false) => {
    const canDelete =
      user && (user.id === c.author.id || user.id === videoAuthorId || user.role === 'ADMIN');
    const canEdit = user && user.id === c.author.id;

    return (
      <div key={c.id} className={`flex gap-3 ${isReply ? 'ml-10 mt-3' : ''}`}>
        <Link to={`/profile/${c.author.username}`} onClick={onClose} className="shrink-0">
          <img
            src={
              c.author.avatarUrl ||
              `https://api.dicebear.com/9.x/avataaars/svg?seed=${c.author.username}`
            }
            alt={c.author.displayName}
            className="h-8 w-8 rounded-full object-cover ring-1 ring-white/10"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={`/profile/${c.author.username}`}
              onClick={onClose}
              className="text-xs font-semibold text-zinc-200 hover:underline"
            >
              {c.author.displayName}
            </Link>
            <span className="text-[11px] text-zinc-500">{formatRelativeTime(c.createdAt)}</span>
          </div>

          {editingId === c.id ? (
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={editingContent}
                onChange={(e) => setEditingContent(e.target.value)}
                className="flex-1 rounded-lg border border-white/15 bg-[#1a1a24] px-2.5 py-1 text-xs text-white outline-none focus:border-[#00e5ff]"
              />
              <button
                type="button"
                onClick={() => handleSaveEdit(c.id)}
                className="rounded-lg bg-[#00e5ff]/20 px-2.5 py-1 text-xs font-medium text-[#00e5ff]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs text-zinc-400"
              >
                Cancel
              </button>
            </div>
          ) : (
            <p className="mt-0.5 break-words text-sm text-zinc-200">{c.content}</p>
          )}

          <div className="mt-1.5 flex items-center gap-4 text-[11px] text-zinc-400">
            <button
              type="button"
              onClick={() => handleLikeComment(c.id)}
              className={`flex items-center gap-1 transition ${
                c.isLiked ? 'text-[#ff2d55]' : 'hover:text-white'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${c.isLiked ? 'fill-current' : ''}`} />
              <span>{c.likesCount}</span>
            </button>
            {!isReply && allowComments && (
              <button
                type="button"
                onClick={() => setReplyTo(c)}
                className="hover:text-white"
              >
                Reply
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(c.id);
                  setEditingContent(c.content);
                }}
                className="flex items-center gap-1 hover:text-white"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => handleDelete(c.id)}
                className="flex items-center gap-1 text-rose-400/80 hover:text-rose-400"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="w-full max-w-lg p-3 sm:p-4"
    >
      <div className="flex h-[75dvh] flex-col rounded-2xl border border-white/10 bg-[#12121a] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[#00e5ff]" />
            <h3 className="font-display text-base font-semibold text-white">Comments</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {loading && comments.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">Loading comments...</div>
          ) : comments.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500">
              No comments yet. Start the conversation!
            </div>
          ) : (
            <>
              {comments.map((c) => (
                <div key={c.id}>
                  {renderComment(c, false)}
                  {c.replies?.map((r) => renderComment(r, true))}
                </div>
              ))}
              {hasMore && (
                <button
                  type="button"
                  onClick={() => fetchComments(page + 1, true)}
                  className="w-full rounded-xl border border-white/10 py-2 text-xs text-zinc-300 hover:bg-white/5"
                >
                  Load more comments
                </button>
              )}
            </>
          )}
        </div>

        <div className="border-t border-white/10 p-4">
          {!allowComments ? (
            <p className="text-center text-xs text-zinc-500">
              Comments are turned off for this video.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2">
              {replyTo && (
                <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1 text-xs text-zinc-300">
                  <span>Replying to @{replyTo.author.username}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder={user ? 'Add a comment...' : 'Sign in to comment...'}
                  className="flex-1 rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
                />
                <button
                  type="submit"
                  disabled={submitting || !newContent.trim()}
                  className="flex items-center justify-center rounded-xl bg-[#ff2d55] px-4 text-white transition hover:brightness-110 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
