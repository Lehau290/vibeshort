import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Compass,
  Home,
  LogIn,
  MessageSquare,
  PlusSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { AuthModal } from '../components/AuthModal';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, openAuthModal } = useAuth();
  const { unreadNotifications } = useSocket();
  const navigate = useNavigate();
  const [quickSearch, setQuickSearch] = useState('');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const navItems = [
    { to: '/trang-chu', label: 'For You', icon: Home },
    { to: '/dang-theo-doi', label: 'Following', icon: Users },
    { to: '/kham-pha', label: 'Explore', icon: Compass },
    { to: '/tim-kiem', label: 'Search', icon: Search },
    { to: '/dang-video', label: 'Upload', icon: PlusSquare, auth: true },
    { to: '/tin-nhan', label: 'Messages', icon: MessageSquare, auth: true },
    {
      to: '/thong-bao',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications,
      auth: true,
    },
    {
      to: user ? `/profile/${user.username}` : '/cai-dat',
      label: 'Profile',
      icon: UserIcon,
      auth: true,
    },
    { to: '/cai-dat', label: 'Settings', icon: Settings, auth: true },
  ];

  return (
    <div className="min-h-dvh bg-[#08080c] text-[#f5f5f7]">
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/8 bg-[#08080c]/90 px-4 backdrop-blur-xl md:hidden">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-[#ff2d55] to-[#00e5ff] text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">VibeShort</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="rounded-full p-2 text-zinc-300 hover:bg-white/10"
            aria-label="Search"
          >
            <Search className="h-5 w-5" />
          </button>
          {user ? (
            <Link
              to="/notifications"
              className="relative rounded-full p-2 text-zinc-300 hover:bg-white/10"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#ff2d55]" />
              )}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rounded-xl bg-[#ff2d55] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop & Tablet Sidebar */}
        <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r border-white/8 bg-[#08080c] px-3 py-5 md:flex md:w-[76px] lg:w-[240px]">
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-3 px-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#ff2d55] to-[#00e5ff] text-white shadow-lg shadow-[#ff2d55]/25">
                <Sparkles className="h-5 w-5" />
              </div>
              <span className="hidden font-display text-xl font-extrabold tracking-tight lg:inline">
                Vibe<span className="text-[#ff2d55]">Short</span>
              </span>
            </Link>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                if (item.auth && !user) {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition hover:bg-white/6 hover:text-white"
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="hidden lg:inline">{item.label}</span>
                    </button>
                  );
                }
                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-white/10 text-white shadow-sm'
                          : 'text-zinc-400 hover:bg-white/6 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="hidden lg:inline">{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span className="ml-auto hidden rounded-full bg-[#ff2d55] px-1.5 py-0.5 text-[10px] font-bold text-white lg:inline">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}

              {user?.role === 'ADMIN' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `flex items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                        : 'text-cyan-400/80 hover:bg-[#00e5ff]/10 hover:text-[#00e5ff]'
                    }`
                  }
                >
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  <span className="hidden lg:inline">Admin Panel</span>
                </NavLink>
              )}
            </nav>
          </div>

          <div className="px-1">
            {user ? (
              <Link
                to={`/profile/${user.username}`}
                className="flex items-center gap-3 rounded-xl border border-white/8 bg-[#111118] p-2.5 transition hover:border-white/15"
              >
                <img
                  src={
                    user.avatarUrl ||
                    `https://api.dicebear.com/9.x/avataaars/svg?seed=${user.username}`
                  }
                  alt={user.displayName}
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
                <div className="hidden min-w-0 lg:block">
                  <p className="truncate text-sm font-semibold text-white">{user.displayName}</p>
                  <p className="truncate text-xs text-zinc-400">@{user.username}</p>
                </div>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d55] to-[#e11d48] px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#ff2d55]/20 transition hover:brightness-110"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Sign In</span>
              </button>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Desktop / Tablet Top Bar */}
          <header className="sticky top-0 z-20 hidden h-15 items-center justify-between gap-4 border-b border-white/8 bg-[#08080c]/85 px-6 backdrop-blur-xl md:flex">
            <form onSubmit={handleQuickSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search creators, videos, or #hashtags..."
                className="w-full rounded-full border border-white/10 bg-[#12121a] py-2 pl-10 pr-4 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-[#ff2d55]/60 focus:bg-[#161622]"
              />
            </form>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => (user ? navigate('/upload') : openAuthModal('login'))}
                className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#14141e] px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#ff2d55]/50 hover:bg-[#1a1a28]"
              >
                <PlusSquare className="h-4 w-4 text-[#ff2d55]" />
                <span>Upload</span>
              </button>

              {user ? (
                <>
                  <Link
                    to="/notifications"
                    aria-label="Notifications"
                    className="relative rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Bell className="h-5 w-5" />
                    {unreadNotifications > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff2d55] px-1 text-[9px] font-bold text-white">
                        {unreadNotifications > 9 ? '9+' : unreadNotifications}
                      </span>
                    )}
                  </Link>
                  <Link to={`/profile/${user.username}`} className="shrink-0">
                    <img
                      src={
                        user.avatarUrl ||
                        `https://api.dicebear.com/9.x/avataaars/svg?seed=${user.username}`
                      }
                      alt={user.displayName}
                      className="h-8 w-8 rounded-full object-cover ring-2 ring-white/15 transition hover:ring-[#ff2d55]"
                    />
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="rounded-xl bg-gradient-to-r from-[#ff2d55] to-[#e11d48] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#ff2d55]/20 hover:brightness-110"
                >
                  Sign In
                </button>
              )}
            </div>
          </header>

          <main className="min-w-0 flex-1 pb-20 md:pb-6">{children}</main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-white/10 bg-[#08080c]/95 px-2 backdrop-blur-xl md:hidden">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[11px] ${
              isActive ? 'text-white' : 'text-zinc-500'
            }`
          }
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/explore"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[11px] ${
              isActive ? 'text-white' : 'text-zinc-500'
            }`
          }
        >
          <Compass className="h-5 w-5" />
          <span>Explore</span>
        </NavLink>
        <button
          type="button"
          onClick={() => (user ? navigate('/upload') : openAuthModal('login'))}
          className="flex h-10 w-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#00e5ff] via-white to-[#ff2d55] text-black shadow-lg"
          aria-label="Upload"
        >
          <PlusSquare className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => (user ? navigate('/messages') : openAuthModal('login'))}
          className="flex flex-col items-center gap-1 text-[11px] text-zinc-400"
        >
          <MessageSquare className="h-5 w-5" />
          <span>Inbox</span>
        </button>
        <button
          type="button"
          onClick={() =>
            user ? navigate(`/profile/${user.username}`) : openAuthModal('login')
          }
          className="flex flex-col items-center gap-1 text-[11px] text-zinc-400"
        >
          <UserIcon className="h-5 w-5" />
          <span>Profile</span>
        </button>
      </nav>

      <AuthModal />
    </div>
  );
}
