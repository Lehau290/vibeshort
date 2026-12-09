import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CheckCheck, MessageSquare, Play, Send } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { formatRelativeTime } from '../../utils/format';
import type { ConversationItem, MessageItem } from '../../types';

export function MessagesPage() {
  const { user, openAuthModal } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get('c');

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState('');
  const [typingUser, setTypingUser] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<ConversationItem[]>('/api/conversations').then((list) => {
      setConversations(list);
      if (!activeId && list.length > 0) {
        setSearchParams({ c: list[0].id }, { replace: true });
      }
    });
  }, [user]);

  useEffect(() => {
    if (!user || !activeId) return;
    setLoadingMsgs(true);
    apiFetch<{ items: MessageItem[] }>(`/api/conversations/${activeId}/messages?limit=50`)
      .then((res) => {
        setMessages(res.items);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
        );
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      })
      .finally(() => setLoadingMsgs(false));

    socket?.emit('conversation:join', activeId);
    return () => {
      socket?.emit('conversation:leave', activeId);
    };
  }, [user, activeId, socket]);

  useEffect(() => {
    if (!socket) return;
    const onNewMessage = (msg: MessageItem) => {
      if (msg.conversationId === activeId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === msg.conversationId
            ? {
                ...c,
                lastMessage: {
                  id: msg.id,
                  content: msg.content,
                  createdAt: msg.createdAt,
                  sender: { id: msg.sender.id, username: msg.sender.username },
                },
              }
            : c
        )
      );
    };

    const onTyping = (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (payload.conversationId === activeId && payload.userId !== user?.id) {
        setTypingUser(payload.isTyping);
      }
    };

    const onRead = (payload: { conversationId: string; readAt: string }) => {
      if (payload.conversationId === activeId) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === user?.id && !m.readAt ? { ...m, readAt: payload.readAt } : m))
        );
      }
    };

    socket.on('message:new', onNewMessage);
    socket.on('message:typing', onTyping);
    socket.on('message:read', onRead);
    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('message:typing', onTyping);
      socket.off('message:read', onRead);
    };
  }, [socket, activeId, user?.id]);

  if (!user) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 text-center">
        <MessageSquare className="h-12 w-12 text-[#00e5ff]" />
        <h1 className="font-display text-2xl font-bold text-white">Direct Messages</h1>
        <p className="text-sm text-zinc-400">Sign in to chat in real time with creators.</p>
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

  const activeConv = conversations.find((c) => c.id === activeId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !input.trim()) return;
    const text = input.trim();
    setInput('');
    socket?.emit('message:typing', { conversationId: activeId, isTyping: false });

    const created = await apiFetch<MessageItem>(`/api/conversations/${activeId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    });
    setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  return (
    <div className="mx-auto grid h-[calc(100dvh-4rem)] max-w-6xl grid-cols-1 overflow-hidden md:grid-cols-12 md:p-4 md:gap-4">
      {/* Conversations List */}
      <aside className="overflow-y-auto border-r border-white/8 bg-[#111118] md:col-span-4 md:rounded-2xl md:border">
        <div className="border-b border-white/8 p-4">
          <h1 className="font-display text-lg font-bold text-white">Messages</h1>
        </div>
        {conversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No conversations yet. Visit any creator&apos;s profile and click Message!
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {conversations.map((c) => {
              const p = c.participant;
              if (!p) return null;
              const isOnline = p.isOnline || onlineUsers.has(p.id);
              const isActive = c.id === activeId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSearchParams({ c: c.id })}
                  className={`flex w-full items-center gap-3 p-3.5 text-left transition ${
                    isActive ? 'bg-white/10' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={
                        p.avatarUrl ||
                        `https://api.dicebear.com/9.x/avataaars/svg?seed=${p.username}`
                      }
                      alt={p.displayName}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#111118] bg-emerald-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <p className="truncate text-sm font-semibold text-white">{p.displayName}</p>
                      {c.lastMessage && (
                        <span className="text-[10px] text-zinc-500">
                          {formatRelativeTime(c.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-400">
                      {c.lastMessage?.content || `@${p.username}`}
                    </p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="rounded-full bg-[#ff2d55] px-2 py-0.5 text-[10px] font-bold text-white">
                      {c.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Active Chat Area */}
      <section className="flex flex-col overflow-hidden bg-[#111118] md:col-span-8 md:rounded-2xl md:border md:border-white/8">
        {!activeConv?.participant ? (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
            Select a conversation to start chatting
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-white/8 px-5 py-3.5">
              <Link to={`/profile/${activeConv.participant.username}`}>
                <img
                  src={
                    activeConv.participant.avatarUrl ||
                    `https://api.dicebear.com/9.x/avataaars/svg?seed=${activeConv.participant.username}`
                  }
                  alt={activeConv.participant.displayName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              </Link>
              <div>
                <p className="text-sm font-semibold text-white">
                  {activeConv.participant.displayName}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {typingUser
                    ? 'Typing...'
                    : activeConv.participant.isOnline || onlineUsers.has(activeConv.participant.id)
                    ? 'Active now'
                    : `@${activeConv.participant.username}`}
                </p>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {loadingMsgs ? (
                <p className="py-8 text-center text-xs text-zinc-500">Loading messages...</p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === user.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-gradient-to-r from-[#ff2d55] to-[#e11d48] text-white'
                            : 'bg-[#1b1b26] text-zinc-100'
                        }`}
                      >
                        <p className="break-words">{m.content}</p>
                        {m.sharedVideo && (
                          <Link
                            to={`/video/${m.sharedVideo.id}`}
                            className="mt-2 flex items-center gap-2 rounded-xl bg-black/30 p-2 text-xs hover:bg-black/50"
                          >
                            <Play className="h-4 w-4 shrink-0 text-[#00e5ff]" />
                            <span className="line-clamp-1 font-medium">{m.sharedVideo.title}</span>
                          </Link>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-zinc-500">
                        <span>{formatRelativeTime(m.createdAt)}</span>
                        {mine &&
                          (m.readAt ? (
                            <CheckCheck className="h-3 w-3 text-[#00e5ff]" />
                          ) : (
                            <Check className="h-3 w-3" />
                          ))}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex gap-2 border-t border-white/8 p-3.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  socket?.emit('message:typing', {
                    conversationId: activeId,
                    isTyping: e.target.value.length > 0,
                  });
                }}
                placeholder="Write a message..."
                className="flex-1 rounded-xl border border-white/10 bg-[#1a1a24] px-4 py-2.5 text-sm text-white outline-none focus:border-[#00e5ff]"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex items-center justify-center rounded-xl bg-[#ff2d55] px-4 text-white transition hover:brightness-110 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
