import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  EyeOff,
  Flag,
  Lock,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  Video as VideoIcon,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCompactNumber, formatRelativeTime } from '../../utils/format';

type AdminTab = 'dashboard' | 'users' | 'videos' | 'comments' | 'reports' | 'config';

export function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('dashboard');

  const [stats, setStats] = useState<Record<string, number>>({});
  const [growth, setGrowth] = useState<Array<{ date: string; users: number; videos: number }>>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [videoStatusFilter, setVideoStatusFilter] = useState('ALL');
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');
  const [previewVideo, setPreviewVideo] = useState<any | null>(null);

  const [maxVideoSizeMb, setMaxVideoSizeMb] = useState(100);
  const [allowedMimeTypes, setAllowedMimeTypes] = useState('video/mp4,video/webm');
  const [configSaved, setConfigSaved] = useState(false);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    if (tab === 'dashboard') {
      apiFetch<{ stats: Record<string, number>; dailyGrowth: typeof growth }>(
        '/api/admin/dashboard'
      ).then((res) => {
        setStats(res.stats);
        setGrowth(res.dailyGrowth);
      });
    } else if (tab === 'users') {
      apiFetch<{ items: any[] }>(`/api/admin/users?q=${encodeURIComponent(searchQ)}`).then((r) =>
        setUsers(r.items)
      );
    } else if (tab === 'videos') {
      apiFetch<{ items: any[] }>(
        `/api/admin/videos?q=${encodeURIComponent(searchQ)}&status=${videoStatusFilter}`
      ).then((r) => setVideos(r.items));
    } else if (tab === 'comments') {
      apiFetch<{ items: any[] }>(`/api/admin/comments?q=${encodeURIComponent(searchQ)}`).then((r) =>
        setComments(r.items)
      );
    } else if (tab === 'reports') {
      apiFetch<{ items: any[] }>(`/api/admin/reports?status=${reportStatusFilter}`).then((r) =>
        setReports(r.items)
      );
    } else if (tab === 'config') {
      apiFetch<{ maxVideoSizeMb: number; allowedMimeTypes: string }>('/api/admin/config').then(
        (cfg) => {
          setMaxVideoSizeMb(cfg.maxVideoSizeMb);
          setAllowedMimeTypes(cfg.allowedMimeTypes);
        }
      );
    }
  }, [user?.role, tab, searchQ, videoStatusFilter, reportStatusFilter]);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="flex min-h-[75dvh] flex-col items-center justify-center gap-3 px-4 text-center">
        <ShieldAlert className="h-12 w-12 text-rose-500" />
        <h1 className="font-display text-2xl font-bold text-white">Access Denied</h1>
        <p className="text-sm text-zinc-400">
          Administrator privileges are required to access this page.
        </p>
        <Link to="/" className="rounded-xl bg-white/10 px-4 py-2 text-sm text-white">
          Return Home
        </Link>
      </div>
    );
  }

  const maxBar = Math.max(1, ...growth.map((g) => Math.max(g.users, g.videos)));

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/config', {
      method: 'PATCH',
      body: JSON.stringify({ maxVideoSizeMb, allowedMimeTypes }),
    });
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2500);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00e5ff]/15 text-[#00e5ff]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Admin Console</h1>
            <p className="text-xs text-zinc-400">Platform moderation, analytics & configuration</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#111118] p-1">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'videos', label: 'Videos', icon: VideoIcon },
            { id: 'comments', label: 'Comments', icon: MessageSquare },
            { id: 'reports', label: 'Reports', icon: Flag },
            { id: 'config', label: 'Upload Config', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSearchQ('');
                  setTab(t.id as AdminTab);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-[#00e5ff] text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dashboard */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total Users', val: stats.totalUsers ?? 0, sub: `+${stats.newUsers7d ?? 0} this week` },
              { label: 'Total Videos', val: stats.totalVideos ?? 0, sub: `+${stats.newVideos7d ?? 0} this week` },
              { label: 'Total Views', val: stats.totalViews ?? 0, sub: `${formatCompactNumber(stats.totalLikes ?? 0)} likes` },
              { label: 'Pending Reports', val: stats.pendingReports ?? 0, sub: `${stats.totalComments ?? 0} comments` },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-white/8 bg-[#111118] p-5"
              >
                <p className="text-xs font-medium text-zinc-400">{k.label}</p>
                <p className="mt-1 font-display text-3xl font-bold text-white">
                  {formatCompactNumber(k.val)}
                </p>
                <p className="mt-1 text-xs text-[#00e5ff]">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-white/8 bg-[#111118] p-6">
            <h2 className="mb-4 text-sm font-bold text-white">7-Day Platform Growth</h2>
            <div className="flex h-44 items-end gap-3">
              {growth.map((g) => (
                <div key={g.date} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-32 w-full items-end justify-center gap-1">
                    <div
                      className="w-3 rounded-t bg-[#00e5ff]"
                      style={{ height: `${Math.max(6, (g.users / maxBar) * 100)}%` }}
                      title={`Users: ${g.users}`}
                    />
                    <div
                      className="w-3 rounded-t bg-[#ff2d55]"
                      style={{ height: `${Math.max(6, (g.videos / maxBar) * 100)}%` }}
                      title={`Videos: ${g.videos}`}
                    />
                  </div>
                  <span className="text-[10px] text-zinc-500">{g.date.slice(5)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-center gap-6 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#00e5ff]" /> New Users
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#ff2d55]" /> New Videos
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Search bar for table tabs */}
      {(tab === 'users' || tab === 'videos' || tab === 'comments') && (
        <input
          type="search"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder={`Search ${tab}...`}
          className="w-full max-w-sm rounded-xl border border-white/10 bg-[#111118] px-4 py-2 text-sm text-white outline-none focus:border-[#00e5ff]"
        />
      )}

      {/* Users Table */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#111118]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/8 text-xs text-zinc-400">
              <tr>
                <th className="p-3.5">User</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5 font-medium text-white">@{u.username}</td>
                  <td className="p-3.5 text-zinc-400">{u.email}</td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const nextRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
                        await apiFetch(`/api/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ role: nextRole }),
                        });
                        setUsers((prev) =>
                          prev.map((x) => (x.id === u.id ? { ...x, role: nextRole } : x))
                        );
                      }}
                      title="Click to toggle USER/ADMIN role"
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        u.role === 'ADMIN'
                          ? 'bg-[#00e5ff]/20 text-[#00e5ff]'
                          : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                      }`}
                    >
                      {u.role}
                    </button>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs ${
                        u.status === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="flex gap-2 p-3.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
                        await apiFetch(`/api/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: next }),
                        });
                        setUsers((prev) =>
                          prev.map((x) => (x.id === u.id ? { ...x, status: next } : x))
                        );
                      }}
                      className="rounded-lg bg-white/8 p-1.5 text-zinc-300 hover:bg-white/15"
                      title={u.status === 'ACTIVE' ? 'Lock user' : 'Unlock user'}
                    >
                      {u.status === 'ACTIVE' ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <Unlock className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete @${u.username}?`)) return;
                        await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                        setUsers((prev) => prev.filter((x) => x.id !== u.id));
                      }}
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Videos Table */}
      {tab === 'videos' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            {['ALL', 'READY', 'HIDDEN', 'FAILED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setVideoStatusFilter(st)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  videoStatusFilter === st
                    ? 'bg-white text-black'
                    : 'bg-[#111118] text-zinc-400 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#111118]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/8 text-xs text-zinc-400">
              <tr>
                <th className="p-3.5">Title</th>
                <th className="p-3.5">Creator</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Stats</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {videos.map((v) => (
                <tr key={v.id}>
                  <td className="p-3.5">
                    <button
                      type="button"
                      onClick={() => setPreviewVideo(v)}
                      className="text-left font-medium text-white hover:text-[#00e5ff] hover:underline"
                    >
                      {v.title}
                    </button>
                  </td>
                  <td className="p-3.5 text-zinc-400">@{v.author.username}</td>
                  <td className="p-3.5">
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs">{v.status}</span>
                  </td>
                  <td className="p-3.5 text-xs text-zinc-400">
                    {v._count.views} views · {v._count.likes} likes
                  </td>
                  <td className="flex gap-2 p-3.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = v.status === 'READY' ? 'HIDDEN' : 'READY';
                        await apiFetch(`/api/admin/videos/${v.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: next }),
                        });
                        setVideos((prev) =>
                          prev.map((x) => (x.id === v.id ? { ...x, status: next } : x))
                        );
                      }}
                      className="rounded-lg bg-white/8 p-1.5 text-zinc-300 hover:bg-white/15"
                      title={v.status === 'READY' ? 'Hide video' : 'Restore video'}
                    >
                      <EyeOff className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm('Delete this video permanently?')) return;
                        await apiFetch(`/api/admin/videos/${v.id}`, { method: 'DELETE' });
                        setVideos((prev) => prev.filter((x) => x.id !== v.id));
                      }}
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {previewVideo && (
            <div className="rounded-2xl border border-white/10 bg-[#111118] p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold text-white">Preview: {previewVideo.title}</p>
                <button
                  type="button"
                  onClick={() => setPreviewVideo(null)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Close preview
                </button>
              </div>
              <video
                src={previewVideo.videoUrl}
                controls
                className="max-h-80 w-full rounded-xl bg-black object-contain"
              />
            </div>
          )}
        </div>
      )}

      {/* Comments Moderation */}
      {tab === 'comments' && (
        <div className="space-y-2.5">
          {comments.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#111118] p-4"
            >
              <div>
                <p className="text-xs text-zinc-400">
                  @{c.author.username} on <strong className="text-zinc-200">{c.video.title}</strong>
                </p>
                <p className="mt-1 text-sm text-white">{c.content}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/admin/comments/${c.id}`, { method: 'DELETE' });
                  setComments((prev) => prev.filter((x) => x.id !== c.id));
                }}
                className="rounded-lg bg-rose-500/15 p-2 text-rose-400 hover:bg-rose-500/25"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Reports Management */}
      {tab === 'reports' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            {['ALL', 'PENDING', 'RESOLVED', 'DISMISSED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReportStatusFilter(st)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  reportStatusFilter === st
                    ? 'bg-white text-black'
                    : 'bg-[#111118] text-zinc-400 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          {reports.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#111118] py-12 text-center text-sm text-zinc-500">
              No reports found.
            </div>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-white/8 bg-[#111118] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#ff2d55]/15 px-2 py-0.5 text-[11px] font-semibold text-[#ff2d55]">
                      {r.category}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {r.targetType} · Reported by @{r.reporter.username} ·{' '}
                      {formatRelativeTime(r.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-white">{r.reason}</p>
                  {r.resolutionNote && (
                    <p className="mt-1 text-xs text-emerald-400">Note: {r.resolutionNote}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200">
                    {r.status}
                  </span>
                  {r.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const note = window.prompt('Resolution note (optional):') || 'Reviewed';
                          await apiFetch(`/api/admin/reports/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'RESOLVED', resolutionNote: note }),
                          });
                          setReports((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, status: 'RESOLVED', resolutionNote: note } : x
                            )
                          );
                        }}
                        className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const note = window.prompt('Dismiss reason (optional):') || 'No violation found';
                          await apiFetch(`/api/admin/reports/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'DISMISSED', resolutionNote: note }),
                          });
                          setReports((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, status: 'DISMISSED', resolutionNote: note } : x
                            )
                          );
                        }}
                        className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/15"
                      >
                        Dismiss
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Upload System Config */}
      {tab === 'config' && (
        <form
          onSubmit={handleSaveConfig}
          className="max-w-lg space-y-4 rounded-2xl border border-white/8 bg-[#111118] p-6"
        >
          <h2 className="text-base font-bold text-white">Video Upload Configuration</h2>
          {configSaved && (
            <div className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
              Configuration saved.
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-zinc-300">Max Video Size (MB)</label>
            <input
              type="number"
              min={5}
              max={500}
              value={maxVideoSizeMb}
              onChange={(e) => setMaxVideoSizeMb(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#00e5ff]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-300">Allowed MIME Types</label>
            <input
              type="text"
              value={allowedMimeTypes}
              onChange={(e) => setAllowedMimeTypes(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#00e5ff]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#00e5ff] px-5 py-2 text-xs font-bold text-black hover:brightness-110"
          >
            Save Config
          </button>
        </form>
      )}
    </div>
  );
}
