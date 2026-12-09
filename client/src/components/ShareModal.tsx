import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Send, Share2, X } from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { ConversationItem, Video } from '../types';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  video: Video;
  onShared?: (newCount: number) => void;
}

export function ShareModal({ open, onClose, video, onShared }: ShareModalProps) {
  const { user, openAuthModal } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());

  const shareUrl = `${window.location.origin}/#video/${video.id}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setCopied(false);
      setSentTo(new Set());
      dialog.showModal();
      if (user) {
        apiFetch<ConversationItem[]>('/api/conversations')
          .then(setConversations)
          .catch(() => {});
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, user]);

  const recordShare = async () => {
    try {
      const res = await apiFetch<{ shareCount: number }>(`/api/videos/${video.id}/share`, {
        method: 'POST',
      });
      onShared?.(res.shareCount);
    } catch {
      // Ignore share tracking error
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    await recordShare();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: video.title,
        text: `Check out @${video.author.username} on VibeShort!`,
        url: shareUrl,
      });
      await recordShare();
    } catch {
      // User cancelled share
    }
  };

  const handleSendToConversation = async (conversationId: string) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    await apiFetch(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content: `Shared a video: ${video.title}`,
        sharedVideoId: video.id,
      }),
    });
    setSentTo((prev) => new Set(prev).add(conversationId));
    await recordShare();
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

        <h3 className="mb-4 font-display text-lg font-bold text-white">Share video</h3>

        <div className="mb-4 flex items-center gap-2 rounded-xl border border-white/10 bg-[#1a1a24] p-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 bg-transparent px-2 text-xs text-zinc-300 outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg bg-[#ff2d55] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
          >
            <Share2 className="h-4 w-4 text-[#00e5ff]" />
            Share via device apps
          </button>
        )}

        <div>
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Send in VibeShort Messages
          </p>
          {!user ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                openAuthModal('login');
              }}
              className="w-full rounded-xl border border-white/10 py-3 text-xs text-zinc-300 hover:bg-white/5"
            >
              Sign in to share directly with friends
            </button>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-zinc-500">No active conversations yet.</p>
          ) : (
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {conversations.map((c) => {
                const p = c.participant;
                if (!p) return null;
                const isSent = sentTo.has(c.id);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-[#181822] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={
                          p.avatarUrl ||
                          `https://api.dicebear.com/9.x/avataaars/svg?seed=${p.username}`
                        }
                        alt={p.displayName}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                      <div>
                        <p className="text-sm font-medium text-white">{p.displayName}</p>
                        <p className="text-xs text-zinc-400">@{p.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSent}
                      onClick={() => handleSendToConversation(c.id)}
                      className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        isSent
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#00e5ff]/15 text-[#00e5ff] hover:bg-[#00e5ff]/25'
                      }`}
                    >
                      {isSent ? <Check className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                      {isSent ? 'Sent' : 'Send'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
