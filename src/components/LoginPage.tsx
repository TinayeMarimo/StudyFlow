import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  X,
} from 'lucide-react';
import { AuthUser } from '../types/planner';
import { loginAccount, requestPasswordReset } from '../utils/api';

interface LoginPageProps {
  onSuccess: (user: AuthUser, token: string, meta?: { isNewUser?: boolean }) => void;
  onGoToSignUp: () => void;
  onBackToWelcome: () => void;
  noticeMessage?: string | null;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onSuccess,
  onGoToSignUp,
  onBackToWelcome,
  noticeMessage,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (!forgotOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setForgotOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [forgotOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await loginAccount({
        email: trimmedEmail,
        password,
        rememberMe,
      });
      onSuccess(result.user, result.token, { isNewUser: false });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to log in. Please verify your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = resetEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setResetStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }

    setResetLoading(true);
    setResetStatus(null);
    try {
      const message = await requestPasswordReset(trimmed);
      setResetStatus({ type: 'success', text: message });
    } catch (err) {
      setResetStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send reset request.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B16] text-slate-100 flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBackToWelcome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-lg px-1"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to welcome page</span>
        </button>
      </div>

      <main className="mx-auto w-full max-w-md my-8">
        <div className="rounded-2xl border border-[#1E2A4D] bg-[#0D1326] p-7 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-md shadow-violet-600/25">
              <GraduationCap className="h-6 w-6" />
            </div>
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              StudyFlow
            </span>
          </div>

          <h1 className="mt-6 font-display text-2xl sm:text-3xl font-bold text-white">
            Welcome back!
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Log in to continue your learning journey.
          </p>

          {noticeMessage && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-200"
            >
              {noticeMessage}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="alex@university.edu"
                className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] pl-3.5 pr-11 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#16203E] hover:text-white transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#314273] bg-[#080D1B] text-violet-600 focus:ring-violet-500"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetStatus(null);
                  setForgotOpen(true);
                }}
                className="text-sm font-medium text-violet-300 hover:text-violet-200 transition-colors"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? 'Logging in...' : 'Log In'}</span>
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-[#1A2442] text-center text-sm text-slate-300">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={onGoToSignUp}
              className="font-semibold text-violet-300 hover:text-violet-200 transition-colors"
            >
              Sign up
            </button>
          </p>
        </div>
      </main>

      <div className="mx-auto w-full max-w-md text-center text-xs text-slate-500">
        StudyFlow · Student Academic Planner
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-password-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#24325B] bg-[#0D1326] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1A2442] pb-4">
              <h2
                id="forgot-password-title"
                className="font-display text-lg font-bold text-white"
              >
                Reset your password
              </h2>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close password reset dialog"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#172140] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-300">
              Enter the email address linked to your StudyFlow account.
            </p>

            <form onSubmit={handleResetSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="reset-email-input"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="reset-email-input"
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="alex@university.edu"
                  className="w-full min-h-[42px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              {resetStatus && (
                <p
                  className={`text-xs leading-relaxed font-medium ${
                    resetStatus.type === 'error'
                      ? 'text-red-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {resetStatus.text}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="min-h-[40px] rounded-xl border border-[#27355E] bg-[#121A33] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-[#1A2547]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {resetLoading ? 'Sending...' : 'Request Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
