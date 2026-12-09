import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ban,
  Bell,
  KeyRound,
  LogOut,
  Monitor,
  Settings as SettingsIcon,
  Shield,
  Trash2,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatRelativeTime } from '../../utils/format';
import type { User, UserSettings } from '../../types';

interface SessionItem {
  id: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  expiresAt: string;
}

export function SettingsPage() {
  const { user, logout, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<User[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiFetch<UserSettings>('/api/users/me/settings'),
      apiFetch<User[]>('/api/users/me/blocks'),
      apiFetch<SessionItem[]>('/api/auth/sessions'),
    ]).then(([s, b, sess]) => {
      setSettings(s);
      setBlockedUsers(b);
      setSessions(sess);
    });
  }, [user]);

  if (!user) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 text-center">
        <SettingsIcon className="h-12 w-12 text-zinc-400" />
        <h1 className="font-display text-2xl font-bold text-white">Account Settings</h1>
        <p className="text-sm text-zinc-400">Sign in to manage your account and privacy.</p>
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

  const updateSetting = async (patch: Partial<UserSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await apiFetch('/api/users/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setPwMsg({ type: 'ok', text: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwMsg({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to update password',
      });
    }
  };

  const handleUnblock = async (id: string) => {
    await apiFetch(`/api/users/${id}/block`, { method: 'DELETE' });
    setBlockedUsers((prev) => prev.filter((u) => u.id !== id));
  };

  const handleRevokeSession = async (id: string) => {
    await apiFetch(`/api/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleDeleteAccount = async () => {
    await apiFetch('/api/users/me', { method: 'DELETE' });
    setDeleteDialogOpen(false);
    showToast('Account permanently deleted', 'info');
    await logout();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Settings</h1>
        <p className="text-xs text-zinc-400">
          Manage your security, privacy, notifications, and active sessions
        </p>
      </div>

      {/* Account Info */}
      <section className="rounded-2xl border border-white/8 bg-[#111118] p-5">
        <h2 className="mb-3 text-sm font-bold text-white">Account Information</h2>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-zinc-500">Display Name</p>
            <p className="font-medium text-white">{user.displayName}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Username</p>
            <p className="font-medium text-white">@{user.username}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Email</p>
            <p className="font-medium text-white">{user.email}</p>
          </div>
        </div>
      </section>

      {/* Privacy & Notifications */}
      {settings && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-3 rounded-2xl border border-white/8 bg-[#111118] p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Shield className="h-4 w-4 text-[#00e5ff]" /> Privacy
            </h2>
            {[
              { key: 'privateAccount', label: 'Private account' },
              { key: 'allowMessagesFromAll', label: 'Allow messages from everyone' },
              { key: 'showOnlineStatus', label: 'Show active/online status' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between rounded-xl bg-white/4 px-3.5 py-2.5 text-sm text-zinc-200"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key as keyof UserSettings])}
                  onChange={(e) =>
                    updateSetting({ [item.key]: e.target.checked } as Partial<UserSettings>)
                  }
                  className="h-4 w-4"
                />
              </label>
            ))}
          </section>

          <section className="space-y-3 rounded-2xl border border-white/8 bg-[#111118] p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Bell className="h-4 w-4 text-[#ff2d55]" /> Notifications
            </h2>
            {[
              { key: 'notifyLikes', label: 'Video likes' },
              { key: 'notifyComments', label: 'Comments & replies' },
              { key: 'notifyFollows', label: 'New followers' },
              { key: 'notifyMessages', label: 'Direct messages' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between rounded-xl bg-white/4 px-3.5 py-2.5 text-sm text-zinc-200"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key as keyof UserSettings])}
                  onChange={(e) =>
                    updateSetting({ [item.key]: e.target.checked } as Partial<UserSettings>)
                  }
                  className="h-4 w-4"
                />
              </label>
            ))}
          </section>
        </div>
      )}

      {/* Change Password */}
      <section className="rounded-2xl border border-white/8 bg-[#111118] p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          <KeyRound className="h-4 w-4 text-[#00e5ff]" /> Change Password
        </h2>
        {pwMsg && (
          <div
            className={`mb-3 rounded-xl px-3.5 py-2 text-xs ${
              pwMsg.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {pwMsg.text}
          </div>
        )}
        <form onSubmit={handleChangePassword} className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
          />
          <input
            type="password"
            required
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
          />
          <input
            type="password"
            required
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2 text-sm text-white outline-none focus:border-[#ff2d55]"
          />
          <button
            type="submit"
            className="rounded-xl bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/15 sm:col-span-3 sm:w-44"
          >
            Update Password
          </button>
        </form>
      </section>

      {/* Blocked Accounts & Active Sessions */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-white/8 bg-[#111118] p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <Ban className="h-4 w-4 text-rose-400" /> Blocked Accounts
          </h2>
          {blockedUsers.length === 0 ? (
            <p className="text-xs text-zinc-500">You haven&apos;t blocked anyone.</p>
          ) : (
            <div className="space-y-2">
              {blockedUsers.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-white/4 px-3 py-2"
                >
                  <span className="text-sm text-zinc-200">@{b.username}</span>
                  <button
                    type="button"
                    onClick={() => handleUnblock(b.id)}
                    className="text-xs font-medium text-[#00e5ff] hover:underline"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/8 bg-[#111118] p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <Monitor className="h-4 w-4 text-[#00e5ff]" /> Active Sessions
          </h2>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-white/4 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-200">
                    {s.userAgent || 'Browser Session'}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {s.ipAddress || 'Unknown IP'} · {formatRelativeTime(s.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.id)}
                  className="shrink-0 text-xs text-rose-400 hover:underline"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Danger Zone */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#111118] px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>

        <button
          type="button"
          onClick={() => setDeleteDialogOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
        >
          <Trash2 className="h-4 w-4" /> Delete Account
        </button>
      </section>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete your account?"
        description="All your videos, comments, likes, followers, and messages will be permanently deleted. This action cannot be undone."
        confirmLabel="Delete Permanently"
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
