import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Bookmark,
  Camera,
  Edit3,
  Flag,
  Heart,
  Lock,
  MessageSquare,
  Pencil,
  Play,
  Trash2,
  UserCheck,
  UserPlus,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCompactNumber } from '../../utils/format';
import { EditVideoModal } from '../../components/EditVideoModal';
import { ReportModal } from '../../components/ReportModal';
import type { User, Video } from '../../types';

type ProfileTab = 'posted' | 'liked' | 'saved' | 'private';

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user: currentUser, openAuthModal, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<User | null>(null);
  const [tab, setTab] = useState<ProfileTab>('posted');
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [reportUserOpen, setReportUserOpen] = useState(false);

  // Edit profile state
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const editDialogRef = useRef<HTMLDialogElement>(null);

  // Followers / Following modal
  const [listModal, setListModal] = useState<'followers' | 'following' | null>(null);
  const [listUsers, setListUsers] = useState<User[]>([]);
  const listDialogRef = useRef<HTMLDialogElement>(null);

  const loadProfile = async () => {
    if (!username) return;
    setLoading(true);
    try {
      const data = await apiFetch<User>(`/api/users/${username}`);
      setProfile(data);
      setDisplayName(data.displayName);
      setBio(data.bio || '');
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('posted');
    loadProfile();
  }, [username]);

  useEffect(() => {
    if (!username || !profile) return;
    apiFetch<{ items: Video[] }>(`/api/videos/user/${username}?tab=${tab}&limit=30`)
      .then((res) => setVideos(res.items))
      .catch(() => setVideos([]));
  }, [username, tab, profile?.id]);

  useEffect(() => {
    const d = editDialogRef.current;
    if (!d) return;
    if (editOpen && !d.open) d.showModal();
    else if (!editOpen && d.open) d.close();
  }, [editOpen]);

  useEffect(() => {
    const d = listDialogRef.current;
    if (!d) return;
    if (listModal && !d.open) d.showModal();
    else if (!listModal && d.open) d.close();
  }, [listModal]);

  const openFollowList = async (type: 'followers' | 'following') => {
    if (!profile) return;
    setListModal(type);
    const res = await apiFetch<{ items: User[] }>(`/api/users/${profile.id}/${type}`);
    setListUsers(res.items);
  };

  const handleFollow = async () => {
    if (!currentUser) return openAuthModal('login');
    if (!profile) return;
    const next = !profile.isFollowing;
    const res = await apiFetch<{ isFollowing: boolean; followersCount: number }>(
      `/api/users/${profile.id}/follow`,
      { method: next ? 'POST' : 'DELETE' }
    );
    setProfile({
      ...profile,
      isFollowing: res.isFollowing,
      followersCount: res.followersCount,
    });
  };

  const handleMessage = async () => {
    if (!currentUser) return openAuthModal('login');
    if (!profile) return;
    const conv = await apiFetch<{ id: string }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ targetUserId: profile.id }),
    });
    navigate(`/messages?c=${conv.id}`);
  };

  const handleBlock = async () => {
    if (!currentUser || !profile) return;
    const next = !profile.isBlocked;
    await apiFetch(`/api/users/${profile.id}/block`, {
      method: next ? 'POST' : 'DELETE',
    });
    setProfile({ ...profile, isBlocked: next, isFollowing: next ? false : profile.isFollowing });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await apiFetch<User>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio }),
      });
      setProfile((prev) => (prev ? { ...prev, ...updated } : prev));
      await refreshUser();
      setEditOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadImage = async (type: 'avatar' | 'cover', file: File) => {
    const fd = new FormData();
    fd.append(type, file);
    const res = await apiFetch<{ avatarUrl?: string; coverUrl?: string }>(
      `/api/users/me/${type}`,
      { method: 'POST', body: fd }
    );
    setProfile((prev) => (prev ? { ...prev, ...res } : prev));
    await refreshUser();
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!window.confirm('Delete this video permanently?')) return;
    await apiFetch(`/api/videos/${videoId}`, { method: 'DELETE' });
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
  };

  if (loading) {
    return <div className="py-20 text-center text-sm text-zinc-400">Loading profile...</div>;
  }

  if (!profile) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold text-white">User not found</h1>
      </div>
    );
  }

  const isOwn = currentUser?.id === profile.id;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      {/* Cover Banner */}
      <div className="relative h-40 overflow-hidden rounded-2xl border border-white/8 bg-gradient-to-r from-[#ff2d55]/25 via-[#8b5cf6]/20 to-[#00e5ff]/20 sm:h-52">
        {profile.coverUrl && (
          <img
            src={profile.coverUrl}
            alt="Cover"
            className="h-full w-full object-cover"
          />
        )}
        {isOwn && (
          <label className="absolute right-3 top-3 flex cursor-pointer items-center gap-1.5 rounded-xl bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-black/80">
            <Camera className="h-3.5 w-3.5" /> Change Cover
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadImage('cover', f);
              }}
            />
          </label>
        )}
      </div>

      {/* Profile Header */}
      <div className="-mt-12 mb-6 flex flex-col justify-between gap-4 px-2 sm:flex-row sm:items-end">
        <div className="flex items-end gap-4">
          <div className="relative">
            <img
              src={
                profile.avatarUrl ||
                `https://api.dicebear.com/9.x/avataaars/svg?seed=${profile.username}`
              }
              alt={profile.displayName}
              className="h-24 w-24 rounded-full border-4 border-[#08080c] bg-[#111118] object-cover shadow-xl sm:h-28 sm:w-28"
            />
            {isOwn && (
              <label className="absolute bottom-1 right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#ff2d55] text-white shadow-lg hover:brightness-110">
                <Camera className="h-4 w-4" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage('avatar', f);
                  }}
                />
              </label>
            )}
          </div>
          <div className="pb-1">
            <h1 className="font-display text-2xl font-bold text-white">{profile.displayName}</h1>
            <p className="text-sm text-zinc-400">@{profile.username}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isOwn ? (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#111118] px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
            >
              <Edit3 className="h-4 w-4" /> Edit Profile
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleFollow}
                className={`flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold transition ${
                  profile.isFollowing
                    ? 'border border-white/15 bg-white/10 text-white'
                    : 'bg-[#ff2d55] text-white hover:brightness-110'
                }`}
              >
                {profile.isFollowing ? (
                  <>
                    <UserCheck className="h-4 w-4" /> Following
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> Follow
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleMessage}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#111118] px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                <MessageSquare className="h-4 w-4" /> Message
              </button>
              {currentUser && (
                <>
                  <button
                    type="button"
                    onClick={handleBlock}
                    title={profile.isBlocked ? 'Unblock user' : 'Block user'}
                    className={`rounded-xl border p-2 ${
                      profile.isBlocked
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                        : 'border-white/10 bg-[#111118] text-zinc-400 hover:text-rose-400'
                    }`}
                  >
                    <Ban className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportUserOpen(true)}
                    title="Report user"
                    className="rounded-xl border border-white/10 bg-[#111118] p-2 text-zinc-400 hover:text-rose-400"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bio & Stats */}
      <div className="mb-6 space-y-3 px-2">
        {profile.bio && <p className="max-w-2xl text-sm text-zinc-300">{profile.bio}</p>}
        <div className="flex flex-wrap gap-6 text-sm">
          <button
            type="button"
            onClick={() => openFollowList('following')}
            className="hover:underline"
          >
            <strong className="text-white">
              {formatCompactNumber(profile.followingCount ?? 0)}
            </strong>{' '}
            <span className="text-zinc-400">Following</span>
          </button>
          <button
            type="button"
            onClick={() => openFollowList('followers')}
            className="hover:underline"
          >
            <strong className="text-white">
              {formatCompactNumber(profile.followersCount ?? 0)}
            </strong>{' '}
            <span className="text-zinc-400">Followers</span>
          </button>
          <div>
            <strong className="text-white">
              {formatCompactNumber(profile.totalLikesReceived ?? 0)}
            </strong>{' '}
            <span className="text-zinc-400">Likes</span>
          </div>
        </div>
      </div>

      {/* Video Tabs */}
      <div className="mb-5 flex gap-2 border-b border-white/10 pb-3">
        {[
          { id: 'posted', label: 'Videos', icon: VideoIcon, show: true },
          { id: 'liked', label: 'Liked', icon: Heart, show: true },
          { id: 'saved', label: 'Saved', icon: Bookmark, show: isOwn },
          { id: 'private', label: 'Private', icon: Lock, show: isOwn },
        ]
          .filter((t) => t.show)
          .map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as ProfileTab)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  tab === t.id
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
      </div>

      {/* Video Grid */}
      {videos.length === 0 ? (
        <div className="rounded-2xl border border-white/8 bg-[#111118] py-16 text-center text-sm text-zinc-500">
          No videos in this tab yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {videos.map((v) => (
            <div
              key={v.id}
              className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/8 bg-[#111118]"
            >
              <Link to={`/video/${v.id}`} className="block h-full w-full">
                <video
                  src={v.videoUrl}
                  poster={v.thumbnailUrl || undefined}
                  muted
                  preload="metadata"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3">
                  <p className="line-clamp-1 text-xs font-semibold text-white">{v.title}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-300">
                    <span className="flex items-center gap-1">
                      <Play className="h-3 w-3" /> {formatCompactNumber(v.viewsCount)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3" /> {formatCompactNumber(v.likesCount)}
                    </span>
                  </div>
                </div>
              </Link>
              {isOwn && (tab === 'posted' || tab === 'private') && (
                <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => setEditingVideo(v)}
                    aria-label="Edit video"
                    className="rounded-full bg-black/70 p-1.5 text-zinc-200 hover:bg-[#00e5ff] hover:text-black"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(v.id)}
                    aria-label="Delete video"
                    className="rounded-full bg-black/70 p-1.5 text-rose-400 hover:bg-rose-500 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Dialog */}
      <dialog
        ref={editDialogRef}
        onCancel={() => setEditOpen(false)}
        onClick={(e) => {
          if (e.target === editDialogRef.current) setEditOpen(false);
        }}
        className="w-full max-w-md p-4"
      >
        <div className="relative rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl">
          <button
            type="button"
            onClick={() => setEditOpen(false)}
            className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
          <h3 className="mb-4 font-display text-lg font-bold text-white">Edit Profile</h3>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Display Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Bio</label>
              <textarea
                rows={3}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] p-3 text-sm text-white outline-none focus:border-[#ff2d55]"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full rounded-xl bg-[#ff2d55] py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      </dialog>

      {/* Followers/Following Dialog */}
      <dialog
        ref={listDialogRef}
        onCancel={() => setListModal(null)}
        onClick={(e) => {
          if (e.target === listDialogRef.current) setListModal(null);
        }}
        className="w-full max-w-md p-4"
      >
        <div className="relative rounded-2xl border border-white/10 bg-[#12121a] p-5 shadow-2xl">
          <button
            type="button"
            onClick={() => setListModal(null)}
            className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
          <h3 className="mb-4 font-display text-lg font-bold capitalize text-white">
            {listModal}
          </h3>
          <div className="max-h-80 space-y-2.5 overflow-y-auto">
            {listUsers.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">No users yet.</p>
            ) : (
              listUsers.map((u) => (
                <Link
                  key={u.id}
                  to={`/profile/${u.username}`}
                  onClick={() => setListModal(null)}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#181822] p-2.5 hover:border-white/15"
                >
                  <img
                    src={
                      u.avatarUrl ||
                      `https://api.dicebear.com/9.x/avataaars/svg?seed=${u.username}`
                    }
                    alt={u.displayName}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-semibold text-white">{u.displayName}</p>
                    <p className="text-xs text-zinc-400">@{u.username}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </dialog>

      <EditVideoModal
        open={Boolean(editingVideo)}
        onClose={() => setEditingVideo(null)}
        video={editingVideo}
        onUpdated={(updated) =>
          setVideos((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
        }
      />

      <ReportModal
        open={reportUserOpen}
        onClose={() => setReportUserOpen(false)}
        targetType="USER"
        targetId={profile.id}
      />
    </div>
  );
}
