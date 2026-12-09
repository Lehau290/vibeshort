import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, Film, ImagePlus, UploadCloud, X } from 'lucide-react';
import { apiFetch, ApiError, uploadWithProgress } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatBytes, formatDuration } from '../../utils/format';
import type { Video, VideoPrivacy } from '../../types';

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

export function UploadPage() {
  const { user, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [maxSizeMb, setMaxSizeMb] = useState(100);
  const [allowedTypes, setAllowedTypes] = useState<string[]>(['video/mp4', 'video/webm']);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [privacy, setPrivacy] = useState<VideoPrivacy>('PUBLIC');
  const [allowComments, setAllowComments] = useState(true);

  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    apiFetch<{ maxVideoSizeMb: number; allowedMimeTypes: string[] }>('/api/config/upload')
      .then((cfg) => {
        setMaxSizeMb(cfg.maxVideoSizeMb);
        setAllowedTypes(cfg.allowedMimeTypes);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    };
  }, [videoPreviewUrl, thumbnailPreview]);

  if (!user) {
    return (
      <div className="flex min-h-[75dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        <UploadCloud className="h-12 w-12 text-[#ff2d55]" />
        <h1 className="font-display text-2xl font-bold text-white">Sign in to upload videos</h1>
        <p className="max-w-sm text-sm text-zinc-400">
          Create an account or sign in to share short videos with the VibeShort community.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="rounded-xl bg-[#ff2d55] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSelectVideo = (file: File) => {
    setError(null);
    if (!allowedTypes.includes(file.type)) {
      setError('Unsupported format. Please select an MP4 or WebM video.');
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File is too large. Maximum allowed size is ${maxSizeMb} MB.`);
      return;
    }

    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 120));
    }
  };

  const handleSelectThumb = (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Thumbnail must be JPEG, PNG, or WebP.');
      return;
    }
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnailFile(file);
    setThumbnailPreview(URL.createObjectURL(file));
  };

  const handleCaptureFrame = () => {
    const vid = previewVideoRef.current;
    if (!vid || !vid.videoWidth || !vid.videoHeight) {
      showToast('Play or load the video first to capture a thumbnail', 'info');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `thumb-${Date.now()}.png`, { type: 'image/png' });
        handleSelectThumb(file);
        showToast('Captured thumbnail from current video frame', 'success');
      },
      'image/png',
      0.92
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) {
      setError('Please select a video file first.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a video title.');
      return;
    }

    setError(null);
    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      if (thumbnailFile) formData.append('thumbnail', thumbnailFile);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('hashtags', hashtags.trim());
      formData.append('musicTitle', musicTitle.trim() || `Original Sound - ${user.displayName}`);
      formData.append('category', category);
      formData.append('durationSec', String(Math.round(durationSec)));
      formData.append('privacy', privacy);
      formData.append('allowComments', String(allowComments));

      const created = await uploadWithProgress<Video>('/api/videos', formData, setProgress);
      showToast('Video published successfully!', 'success');
      navigate(`/video/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white">Upload Video</h1>
        <p className="text-sm text-zinc-400">
          Post MP4 or WebM short videos up to {maxSizeMb} MB
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Video Dropzone / Preview */}
        <div className="lg:col-span-5">
          {videoPreviewUrl && videoFile ? (
            <div className="space-y-3">
              <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/10 bg-black">
                <video
                  ref={previewVideoRef}
                  src={videoPreviewUrl}
                  controls
                  onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || 0)}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setVideoFile(null);
                    setVideoPreviewUrl(null);
                    setDurationSec(0);
                  }}
                  className="absolute right-3 top-3 rounded-full bg-black/70 p-2 text-white hover:bg-black"
                  aria-label="Remove video"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/8 bg-[#111118] px-3.5 py-2.5 text-xs text-zinc-300">
                <span className="truncate font-medium">{videoFile.name}</span>
                <span className="shrink-0 text-zinc-400">
                  {formatDuration(durationSec)} · {formatBytes(videoFile.size)}
                </span>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleSelectVideo(file);
              }}
              onClick={() => videoInputRef.current?.click()}
              className={`flex aspect-[9/16] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragOver
                  ? 'border-[#ff2d55] bg-[#ff2d55]/10'
                  : 'border-white/15 bg-[#111118] hover:border-white/30'
              }`}
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-[#ff2d55]">
                <Film className="h-8 w-8" />
              </div>
              <p className="font-display text-base font-semibold text-white">
                Drag and drop video to upload
              </p>
              <p className="mt-1.5 text-xs text-zinc-400">MP4 or WebM · Up to {maxSizeMb} MB</p>
              <button
                type="button"
                className="mt-5 rounded-xl bg-[#ff2d55] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110"
              >
                Select File
              </button>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSelectVideo(file);
                }}
              />
            </div>
          )}
        </div>

        {/* Right: Metadata Form */}
        <div className="space-y-4 rounded-2xl border border-white/8 bg-[#111118] p-6 lg:col-span-7">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Title *</label>
            <input
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your video a catchy title"
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Description</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell viewers about your video... You can include #hashtags here too"
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] p-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Hashtags (comma or space separated)
              </label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                placeholder="#vibeshort, #coding, #music"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Sound / Music</label>
              <input
                type="text"
                maxLength={150}
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Original Sound"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Who can watch this video
              </label>
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as VideoPrivacy)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              >
                <option value="PUBLIC">Public (Everyone)</option>
                <option value="FOLLOWERS">Followers only</option>
                <option value="PRIVATE">Private (Only me)</option>
              </select>
            </div>
          </div>

          {/* Custom Thumbnail */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Custom Thumbnail (optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => thumbInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#1a1a24] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-white/25"
              >
                <ImagePlus className="h-4 w-4 text-[#00e5ff]" />
                {thumbnailFile ? 'Change Thumbnail' : 'Upload Cover Image'}
              </button>
              {videoPreviewUrl && (
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="flex items-center gap-2 rounded-xl border border-[#ff2d55]/30 bg-[#ff2d55]/10 px-4 py-2 text-xs font-medium text-[#ff2d55] hover:bg-[#ff2d55]/20"
                >
                  <Camera className="h-4 w-4" />
                  Capture Current Frame
                </button>
              )}
              {thumbnailPreview && (
                <img
                  src={thumbnailPreview}
                  alt="Thumbnail preview"
                  className="h-12 w-9 rounded-lg object-cover ring-1 ring-white/15"
                />
              )}
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSelectThumb(file);
                }}
              />
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-white/8 bg-[#161620] px-4 py-3 text-sm">
            <span className="text-zinc-200">Allow comments</span>
            <input
              type="checkbox"
              checked={allowComments}
              onChange={(e) => setAllowComments(e.target.checked)}
              className="h-4 w-4"
            />
          </label>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Uploading video...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#ff2d55] to-[#00e5ff] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || !videoFile}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d55] to-[#e11d48] py-3 text-sm font-semibold text-white shadow-lg shadow-[#ff2d55]/25 transition hover:brightness-110 disabled:opacity-40"
          >
            <CheckCircle2 className="h-4 w-4" />
            {uploading ? `Publishing (${progress}%)...` : 'Publish Video'}
          </button>
        </div>
      </form>
    </div>
  );
}
