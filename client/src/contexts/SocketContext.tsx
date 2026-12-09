import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_BASE_URL, getAccessToken, apiFetch } from '../services/api';
import { useAuth } from './AuthContext';
import type { NotificationItem } from '../types';

interface SocketContextValue {
  socket: Socket | null;
  unreadNotifications: number;
  setUnreadNotifications: React.Dispatch<React.SetStateAction<number>>;
  onlineUsers: Set<string>;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  unreadNotifications: 0,
  setUnreadNotifications: () => {},
  onlineUsers: new Set(),
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      setUnreadNotifications(0);
      return;
    }

    const token = getAccessToken();
    if (!token) return;

    // Fetch initial unread notification count
    apiFetch<{ unreadCount: number }>('/api/notifications?limit=1')
      .then((res) => setUnreadNotifications(res.unreadCount))
      .catch(() => {});

    const s = io(API_BASE_URL || '/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('notification:new', (_notif: NotificationItem) => {
      setUnreadNotifications((c) => c + 1);
    });

    s.on('user:presence', ({ userId, online }: { userId: string; online: boolean }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        if (online) next.add(userId);
        else next.delete(userId);
        return next;
      });
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [user]);

  return (
    <SocketContext.Provider
      value={{ socket, unreadNotifications, setUnreadNotifications, onlineUsers }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
