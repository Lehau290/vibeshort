import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch, ApiError } from '../services/api';
import type { Video, VideoPrivacy } from '../types';

const CATEGORIES = [
  'Entertainment',
  'Music',
  'Gaming',
  'Tech',
  'Comedy',
  'Lifestyle',
  'Sports',
  'Education',
];

interface EditVideoModalProps {
  open: boolean;
  onClose: () => void;
  video: Video | null;
  onUpdated: (video: Video) => void;
}

export function EditVideoModal({ open, onClose, video, onUpdated }: EditVideoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [privacy, setPrivacy] = useState<VideoPrivacy>('PUBLIC');
  const [allowComments, setAllowComments] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (video) {
      setTitle(video.title);
      setDescription(video.description || '');
      setCategory(video.category || 'Entertainment');
      setPrivacy(video.privacy);
      setAllowComments(video.allowComments);
      setError(null);
    }
  }, [video]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && video && !dialog.open) dialog.showModal();
    else if ((!open || !video) && dialog.open) dialog.close();
  }, [open, video]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!video) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiFetch<Video>(`/api/videos/${video.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          privacy,
          allowComments,
        }),
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update video');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="w-full max-w-md p-4"
    >
      <div className="relative rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="mb-4 font-display text-lg font-bold text-white">Edit Video</h3>

        {error && (
          <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Title</label>
            <input
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Description</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] p-3 text-sm text-white outline-none focus:border-[#ff2d55]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Privacy</label>
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as VideoPrivacy)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
              >
                <option value="PUBLIC">Public</option>
                <option value="FOLLOWERS">Followers</option>
                <option value="PRIVATE">Private</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-sm text-zinc-200">
            <span>Allow comments</span>
            <input
              type="checkbox"
              checked={allowComments}
              onChange={(e) => setAllowComments(e.target.checked)}
              className="h-4 w-4"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#ff2d55] py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </dialog>
  );
}
