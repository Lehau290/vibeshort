import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { formatRelativeTime } from '../../utils/format';
import type { NotificationItem } from '../../types';

export function NotificationsPage() {
  const { user, openAuthModal } = useAuth();
  const { socket, setUnreadNotifications } = useSocket();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications?limit=40')
      .then((res) => {
        setItems(res.items);
        setUnreadNotifications(res.unreadCount);
      })
      .finally(() => setLoading(false));
  }, [user, setUnreadNotifications]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (notif: NotificationItem) => {
      setItems((prev) => [notif, ...prev]);
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [socket]);

  if (!user) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 text-center">
        <Bell className="h-12 w-12 text-[#ff2d55]" />
        <h1 className="font-display text-2xl font-bold text-white">Notifications</h1>
        <p className="text-sm text-zinc-400">Sign in to view your real-time activity.</p>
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

  const handleMarkRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadNotifications((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotifications(0);
  };

  const handleDelete = async (id: string, wasUnread: boolean) => {
    await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) setUnreadNotifications((c) => Math.max(0, c - 1));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Notifications</h1>
          <p className="text-xs text-zinc-400">Likes, comments, new followers, and messages</p>
        </div>
        {items.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111118] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
          >
            <CheckCheck className="h-4 w-4 text-[#00e5ff]" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-zinc-400">Loading notifications...</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-white/8 bg-[#111118] py-16 text-center text-sm text-zinc-500">
          You&apos;re all caught up!
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                n.isRead
                  ? 'border-white/6 bg-[#111118]'
                  : 'border-[#ff2d55]/30 bg-[#ff2d55]/8'
              }`}
            >
              <Link
                to={n.linkUrl || '/'}
                onClick={() => !n.isRead && handleMarkRead(n.id)}
                className="flex min-w-0 flex-1 items-center gap-3.5"
              >
                <img
                  src={
                    n.actor?.avatarUrl ||
                    `https://api.dicebear.com/9.x/avataaars/svg?seed=${n.actor?.username || 'vibeshort'}`
                  }
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{n.title}</p>
                  <p className="truncate text-xs text-zinc-300">{n.body}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {formatRelativeTime(n.createdAt)}
                  </p>
                </div>
              </Link>

              <div className="flex shrink-0 items-center gap-1.5">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    title="Mark as read"
                    className="rounded-lg p-2 text-[#00e5ff] hover:bg-white/10"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n.id, !n.isRead)}
                  title="Delete notification"
                  className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
