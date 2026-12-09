import React, { useEffect, useRef, useState } from 'react';
import { X, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch, ApiError } from '../services/api';

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, login, register } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(authModalMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Register fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    setMode(authModalMode);
    setError(null);
    setInfo(null);
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (authModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!authModalOpen && dialog.open) {
      dialog.close();
    }
  }, [authModalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password, rememberMe);
      } else if (mode === 'register') {
        await register({
          displayName,
          username,
          email,
          password,
          confirmPassword,
        });
      } else {
        const res = await apiFetch<{ message?: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfo(
          res?.message ||
            'If an account with that email exists, password reset instructions have been sent.'
        );
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={closeAuthModal}
      onClick={(e) => {
        if (e.target === dialogRef.current) closeAuthModal();
      }}
      aria-labelledby="auth-modal-title"
      className="w-full max-w-md p-4"
    >
      <div className="relative rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl shadow-black/70">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#ff2d55] to-[#00e5ff] text-white shadow-lg shadow-[#ff2d55]/25">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              {mode === 'login'
                ? 'Welcome back to VibeShort'
                : mode === 'register'
                ? 'Create your VibeShort account'
                : 'Reset your password'}
            </h2>
            <p className="text-xs text-zinc-400">
              {mode === 'login'
                ? 'Sign in to like, comment, upload, and message creators'
                : mode === 'register'
                ? 'Join the next-gen short video community'
                : 'Enter your email to receive recovery instructions'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2.5 text-sm text-cyan-200">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Linh Creative"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. linh.creative"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
                />
              </div>
            </>
          )}

          {mode === 'login' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Email or Username
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="username or email"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
          )}

          {mode === 'forgot' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 pr-10 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'register' && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  Min 8 chars, including uppercase, lowercase, and a number.
                </p>
              )}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
          )}

          {mode === 'login' && (
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-white/20"
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="text-zinc-400 hover:text-[#00e5ff]"
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-[#ff2d55] to-[#e11d48] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#ff2d55]/25 transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 border-t border-white/10 pt-4 text-center text-xs text-zinc-400">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="font-semibold text-[#ff2d55] hover:underline"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-semibold text-[#00e5ff] hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
