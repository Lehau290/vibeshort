import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch, ApiError } from '../../services/api';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot' | 'reset';
}

export function AuthPage({ mode }: AuthPageProps) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(initialToken);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password, rememberMe);
        navigate('/');
      } else if (mode === 'register') {
        await register({ displayName, username, email, password, confirmPassword });
        navigate('/');
      } else if (mode === 'forgot') {
        const res = await apiFetch<{ message?: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfo(
          res?.message ||
            'If an account with that email exists, password reset instructions have been sent.'
        );
      } else if (mode === 'reset') {
        await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, password, confirmPassword }),
        });
        setInfo('Password reset successfully! You can now sign in with your new password.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[82dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl shadow-black/60 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#ff2d55] to-[#00e5ff] text-white shadow-lg shadow-[#ff2d55]/25">
            {mode === 'reset' || mode === 'forgot' ? (
              <KeyRound className="h-5 w-5" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              {mode === 'login'
                ? 'Sign in to VibeShort'
                : mode === 'register'
                ? 'Create your account'
                : mode === 'forgot'
                ? 'Forgot password'
                : 'Set a new password'}
            </h1>
            <p className="text-xs text-zinc-400">
              {mode === 'login'
                ? 'Welcome back! Enter your credentials below.'
                : mode === 'register'
                ? 'Join creators and viewers on VibeShort.'
                : mode === 'forgot'
                ? 'Enter your email to request a password reset.'
                : 'Enter your reset token and choose a strong password.'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Linh Creative"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="linh.creative"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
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
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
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
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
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
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              />
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Reset Token</label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-[#ff2d55]"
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
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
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
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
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
                />
                Remember me
              </label>
              <Link to="/forgot-password" className="text-zinc-400 hover:text-[#00e5ff]">
                Forgot password?
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-[#ff2d55] to-[#e11d48] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#ff2d55]/25 hover:brightness-110 disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Send Reset Link'
              : 'Reset Password'}
          </button>
        </form>

        <div className="mt-5 flex justify-between border-t border-white/10 pt-4 text-xs text-zinc-400">
          {mode !== 'login' ? (
            <Link to="/login" className="font-semibold text-[#00e5ff] hover:underline">
              Back to Sign In
            </Link>
          ) : (
            <Link to="/register" className="font-semibold text-[#ff2d55] hover:underline">
              Create an account
            </Link>
          )}
          <Link to="/" className="hover:text-white">
            Explore as guest
          </Link>
        </div>
      </div>
    </div>
  );
}
