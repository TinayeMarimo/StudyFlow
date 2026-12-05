import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  X,
} from 'lucide-react';
import {
  checkPasswordRules,
  GRADE_LEVEL_GROUPS,
} from '../constants/gradeLevels';
import { AuthUser } from '../types/planner';
import { signUpAccount } from '../utils/api';

interface SignUpPageProps {
  onSuccess: (user: AuthUser, token: string, meta?: { isNewUser?: boolean }) => void;
  onGoToLogin: () => void;
  onBackToWelcome: () => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({
  onSuccess,
  onGoToLogin,
  onBackToWelcome,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Grade 10 · High School');
  const [school, setSchool] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    acceptTerms?: string;
    general?: string;
  }>({});
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!termsModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTermsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [termsModalOpen]);

  const passwordRules = checkPasswordRules(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const emailLocal = trimmedEmail.split('@')[0] || '';
    const errors: typeof fieldErrors = {};

    if (trimmedName.length < 2 || trimmedName.length > 60 || !/[A-Za-z]/.test(trimmedName)) {
      errors.fullName = 'Please enter your full name (2–60 letters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!passwordRules.minLength) {
      errors.password = 'Password must be 8–128 characters long.';
    } else if (!passwordRules.noSpaces) {
      errors.password = 'Password cannot contain spaces.';
    } else if (!passwordRules.hasUpper || !passwordRules.hasLower || !passwordRules.hasDigit) {
      errors.password = 'Include uppercase, lowercase, and at least one number.';
    } else if (!passwordRules.notCommon) {
      errors.password = 'Please choose a stronger, less common password.';
    } else if (emailLocal.length >= 4 && password.toLowerCase().includes(emailLocal)) {
      errors.password = 'Password cannot contain your email username.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptTerms) {
      errors.acceptTerms = 'Please accept the Terms and Conditions to create your account.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const result = await signUpAccount({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        confirmPassword,
        acceptTerms,
        gradeLevel,
        school: school.trim() || undefined,
      });
      setSuccessMessage(
        result.message || 'Account created! Launching your StudyFlow welcome...'
      );
      redirectTimerRef.current = window.setTimeout(() => {
        redirectTimerRef.current = null;
        onSuccess(result.user, result.token, { isNewUser: true });
      }, 280);
    } catch (err) {
      setFieldErrors({
        general:
          err instanceof Error
            ? err.message
            : 'Unable to create your account right now.',
      });
      setLoading(false);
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

      <main className="mx-auto w-full max-w-md my-6">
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
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Start organising your academic life today.
          </p>

          {successMessage && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {fieldErrors.general && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300"
            >
              {fieldErrors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) {
                    setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }
                }}
                placeholder="Alex Rivera"
                className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              {fieldErrors.fullName && (
                <p className="mt-1.5 text-xs font-medium text-red-400">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((p) => ({ ...p, email: undefined }));
                  }
                }}
                placeholder="alex@university.edu"
                className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs font-medium text-red-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="signup-grade"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Grade / Education Level
                </label>
                <select
                  id="signup-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  {GRADE_LEVEL_GROUPS.map((group) => (
                    <optgroup key={group.groupLabel} label={group.groupLabel}>
                      {group.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="signup-school"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  School <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="signup-school"
                  type="text"
                  maxLength={120}
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="e.g., Oakwood High"
                  className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((p) => ({ ...p, password: undefined }));
                    }
                  }}
                  placeholder="Strong password (8+ chars)"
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
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {[
                  { ok: passwordRules.minLength, label: '8+ characters' },
                  { ok: passwordRules.hasUpper, label: 'Uppercase letter' },
                  { ok: passwordRules.hasLower, label: 'Lowercase letter' },
                  { ok: passwordRules.hasDigit, label: 'At least 1 number' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-1.5 ${
                      item.ok ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        item.ok ? 'opacity-100' : 'opacity-35'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs font-medium text-red-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Confirm password
              </label>
              <div className="relative">
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((p) => ({
                        ...p,
                        confirmPassword: undefined,
                      }));
                    }
                  }}
                  placeholder="Re-enter your password"
                  className="w-full min-h-[44px] rounded-xl border border-[#27355E] bg-[#080D1B] pl-3.5 pr-11 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#16203E] hover:text-white transition-colors"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs font-medium text-red-400">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <div>
              <label className="flex items-start gap-2.5 cursor-pointer text-sm text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => {
                    setAcceptTerms(e.target.checked);
                    if (fieldErrors.acceptTerms) {
                      setFieldErrors((p) => ({ ...p, acceptTerms: undefined }));
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[#314273] bg-[#080D1B] text-violet-600 focus:ring-violet-500"
                />
                <span>
                  I accept the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setTermsModalOpen(true);
                    }}
                    className="font-semibold text-violet-300 hover:text-violet-200 underline"
                  >
                    Terms and Conditions
                  </button>
                </span>
              </label>
              {fieldErrors.acceptTerms && (
                <p className="mt-1.5 text-xs font-medium text-red-400">
                  {fieldErrors.acceptTerms}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(successMessage)}
              className="mt-2 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {successMessage
                  ? 'Redirecting...'
                  : loading
                  ? 'Creating Account...'
                  : 'Create Account'}
              </span>
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-[#1A2442] text-center text-sm text-slate-300">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onGoToLogin}
              className="font-semibold text-violet-300 hover:text-violet-200 transition-colors"
            >
              Log in
            </button>
          </p>
        </div>
      </main>

      <div className="mx-auto w-full max-w-md text-center text-xs text-slate-500">
        StudyFlow · Student Academic Planner
      </div>

      {/* Terms Modal */}
      {termsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#24325B] bg-[#0D1326] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1A2442] pb-4">
              <h2 id="terms-title" className="font-display text-lg font-bold text-white">
                StudyFlow Terms &amp; Conditions
              </h2>
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                aria-label="Close terms dialog"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#172140] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed">
              <p>
                StudyFlow stores your student profile, subjects, and assignments
                privately for your personal academic planning.
              </p>
              <p>
                Your password is encrypted before storage, and only you can access
                your planner data when signed in. You can clear or reset your
                planner data at any time from Settings.
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setAcceptTerms(true);
                  setTermsModalOpen(false);
                }}
                className="min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
