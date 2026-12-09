import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Hash, Search as SearchIcon, Trash2, Users, Video as VideoIcon } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCompactNumber } from '../../utils/format';
import type { Hashtag, User, Video } from '../../types';

export function SearchPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; query: string }>>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'videos' | 'users' | 'hashtags'>('all');

  const [users, setUsers] = useState<User[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [hashtags, setHashtags] = useState<Hashtag[]>([]);
  const [page, setPage] = useState(1);
  const [hasMoreVideos, setHasMoreVideos] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (user) {
      apiFetch<Array<{ id: string; query: string }>>('/api/search/history')
        .then(setHistory)
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      apiFetch<string[]>(`/api/search/suggestions?q=${encodeURIComponent(query)}`)
        .then(setSuggestions)
        .catch(() => {});
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  const executeSearch = async (q: string, targetPage = 1, append = false) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (!append) setSearchParams({ q: trimmed });
    setLoading(true);
    setSearched(true);
    try {
      const res = await apiFetch<{
        users: User[];
        videos: Video[];
        hashtags: Hashtag[];
        hasMoreVideos: boolean;
      }>(`/api/search?q=${encodeURIComponent(trimmed)}&page=${targetPage}&limit=12`);
      if (append) {
        setVideos((prev) => [...prev, ...res.videos]);
      } else {
        setUsers(res.users);
        setVideos(res.videos);
        setHashtags(res.hashtags);
      }
      setPage(targetPage);
      setHasMoreVideos(Boolean(res.hasMoreVideos));
      if (user && !append) {
        apiFetch<Array<{ id: string; query: string }>>('/api/search/history')
          .then(setHistory)
          .catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      executeSearch(initialQuery);
    }
  }, []);

  const handleClearHistory = async () => {
    await apiFetch('/api/search/history', { method: 'DELETE' });
    setHistory([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(query);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="flex gap-2.5">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-4 top-3.5 h-5 w-5 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search creators, @usernames, videos, or #hashtags..."
            className="w-full rounded-2xl border border-white/10 bg-[#111118] py-3 pl-12 pr-4 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
          />
        </div>
        <button
          type="submit"
          className="rounded-2xl bg-[#ff2d55] px-6 text-sm font-semibold text-white hover:brightness-110"
        >
          Search
        </button>
      </form>

      {/* Suggestions & History */}
      {!searched && (
        <div className="grid gap-6 md:grid-cols-2">
          {history.length > 0 && (
            <div className="rounded-2xl border border-white/8 bg-[#111118] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Clock className="h-4 w-4 text-zinc-400" /> Recent Searches
                </h2>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setQuery(h.query);
                      executeSearch(h.query);
                    }}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    {h.query}
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="rounded-2xl border border-white/8 bg-[#111118] p-5">
              <h2 className="mb-3 text-sm font-semibold text-white">Suggested Searches</h2>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setQuery(s);
                      executeSearch(s);
                    }}
                    className="rounded-xl border border-[#00e5ff]/20 bg-[#00e5ff]/10 px-3 py-1.5 text-xs font-medium text-[#00e5ff] hover:bg-[#00e5ff]/20"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {searched && (
        <div className="space-y-6">
          <div className="flex gap-2 border-b border-white/10 pb-3">
            {[
              { id: 'all', label: 'Top Results' },
              { id: 'videos', label: `Videos (${videos.length})` },
              { id: 'users', label: `Accounts (${users.length})` },
              { id: 'hashtags', label: `Hashtags (${hashtags.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-zinc-400">Searching...</div>
          ) : users.length === 0 && videos.length === 0 && hashtags.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#111118] py-16 text-center">
              <p className="text-base font-semibold text-white">No results found</p>
              <p className="mt-1 text-xs text-zinc-400">
                Try another keyword, username, or hashtag.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {(activeTab === 'all' || activeTab === 'users') && users.length > 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Users className="h-4 w-4 text-[#00e5ff]" /> Accounts
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {users.map((u) => (
                      <Link
                        key={u.id}
                        to={`/profile/${u.username}`}
                        className="flex items-center gap-3.5 rounded-2xl border border-white/8 bg-[#111118] p-3.5 transition hover:border-white/20"
                      >
                        <img
                          src={
                            u.avatarUrl ||
                            `https://api.dicebear.com/9.x/avataaars/svg?seed=${u.username}`
                          }
                          alt={u.displayName}
                          className="h-12 w-12 rounded-full object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-white">{u.displayName}</p>
                          <p className="text-xs text-zinc-400">
                            @{u.username} · {formatCompactNumber(u.followersCount ?? 0)} followers
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {(activeTab === 'all' || activeTab === 'hashtags') && hashtags.length > 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Hash className="h-4 w-4 text-[#ff2d55]" /> Hashtags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {hashtags.map((h) => (
                      <Link
                        key={h.id}
                        to={`/explore?hashtag=${h.name}`}
                        className="rounded-xl border border-white/10 bg-[#111118] px-4 py-2 text-sm font-medium text-[#00e5ff] hover:border-[#00e5ff]/40"
                      >
                        #{h.name}{' '}
                        <span className="ml-1 text-xs text-zinc-500">
                          ({h.videosCount ?? 0} videos)
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {(activeTab === 'all' || activeTab === 'videos') && videos.length > 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <VideoIcon className="h-4 w-4 text-[#ff2d55]" /> Videos
                  </h3>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {videos.map((v) => (
                      <Link
                        key={v.id}
                        to={`/video/${v.id}`}
                        className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/8 bg-[#111118]"
                      >
                        <video
                          src={v.videoUrl}
                          muted
                          preload="metadata"
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3">
                          <p className="line-clamp-1 text-sm font-semibold text-white">{v.title}</p>
                          <p className="text-xs text-zinc-400">@{v.author.username}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                  {hasMoreVideos && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => executeSearch(query, page + 1, true)}
                        className="rounded-xl border border-white/10 bg-[#111118] px-5 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
                      >
                        {loading ? 'Loading...' : 'Load more videos'}
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
