'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext.js';
import BackButton from '../../../components/common/BackButton.js';
import VibeMeetLogo from '../../../components/common/VibeMeetLogo.js';
import LoadingState from '../../../components/common/LoadingState.js';
import { AlertCircle, Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';

function LoginForm() {
  const { user, login, verifyAdminTwoFactor, isAuthenticated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitRedirect = searchParams.get('redirect');
  const isDeactivatedRedirect = searchParams.get('deactivated') === 'true';
  const isDeletedRedirect = searchParams.get('deleted') === 'true';
  const isSessionExpiredRedirect = searchParams.get('sessionExpired') === 'true';
  const getDefaultDestination = (loggedUser) => {
    if (loggedUser?.role === 'admin') return '/admin';
    if (loggedUser?.onboardingCompleted === false) return '/onboarding';
    return '/events';
  };

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [twoFactorChallenge, setTwoFactorChallenge] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      router.replace(explicitRedirect || getDefaultDestination(user));
    }
  }, [isAuthenticated, user, explicitRedirect, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setErrorMessage('');
    const trimmedEmail = email.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    const pwOk = password.length > 0;

    if (!emailOk || !pwOk) {
      setFieldErrors({
        email: emailOk ? '' : 'Enter a valid email address.',
        password: pwOk ? '' : 'Password is required.',
      });
      setErrorMessage('Please check your email and password before signing in.');
      return;
    }

    setFieldErrors({ email: '', password: '' });
    setLoading(true);

    try {
      const data = await login(trimmedEmail, password);
      if (data?.requiresTwoFactor && data?.challengeToken) {
        setTwoFactorChallenge({
          challengeToken: data.challengeToken,
          email: trimmedEmail,
          twoFactorMethods: data.twoFactorMethods || ['totp', 'recovery_code'],
        });
        setTwoFactorCode('');
        return;
      }
      const destination = explicitRedirect || getDefaultDestination(data?.user);
      router.replace(destination);
    } catch (err) {
      const msg = err?.message || '';
      if (err?.status === 403 || /deactivated/i.test(msg)) {
        setErrorMessage(
          'This account is deactivated. Self-reactivation is not available—please contact VibeMeet support or an administrator to restore access.'
        );
      } else {
        setErrorMessage(
          msg || 'Invalid email or password. Please check your credentials and try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e) => {
    e.preventDefault();
    if (loading || !twoFactorChallenge?.challengeToken) return;

    const trimmedCode = twoFactorCode.trim();
    if (trimmedCode.length < 6) {
      setErrorMessage('Enter your 6-digit authenticator code or single-use recovery code.');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    try {
      const data = await verifyAdminTwoFactor(twoFactorChallenge.challengeToken, trimmedCode);
      const destination = explicitRedirect || getDefaultDestination(data?.user || { role: 'admin' });
      router.replace(destination);
      router.replace(destination);
    } catch (err) {
      setErrorMessage(err?.message || 'Invalid or expired two-factor verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between p-gutter-md sm:p-gutter-lg bg-light-surface">
      <div className="max-w-5xl w-full mx-auto">
        <BackButton fallbackHref="/" label="Back to Home" />
      </div>

      <div className="w-full max-w-md mx-auto my-auto py-4 sm:py-gutter-lg">
        <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 sm:p-gutter-xl shadow-sm flex flex-col gap-5 sm:gap-gutter-lg">
          {/* Brand Lockup matching LoginDesktop & LoginMobile */}
          <div className="flex flex-col items-center text-center gap-2 sm:gap-3">
            <VibeMeetLogo size="lg" />
            <div>
              <h1 className="font-headline text-headline-md text-charcoal-text">Welcome Back</h1>
              <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
                Sign in to view your QR passes, mixers, and matches.
              </p>
            </div>
          </div>

          {/* Account Deactivated / Deleted Redirect Notices */}
          {isDeactivatedRedirect && !errorMessage && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-tertiary-95 border border-warm-amber/60 text-tertiary-20"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="font-body text-body-sm space-y-0.5">
                <p className="font-semibold">Account deactivated</p>
                <p>
                  Your profile is hidden and sign-in is disabled. Self-reactivation is not
                  supported—contact VibeMeet support or an administrator to reactivate your account.
                </p>
              </div>
            </div>
          )}

          {isDeletedRedirect && !errorMessage && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-light-surface border border-light-outline text-charcoal-text"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-light-on-surface-variant" aria-hidden="true" />
              <div className="font-body text-body-sm space-y-0.5">
                <p className="font-semibold">Account permanently deleted</p>
                <p>
                  Your personal data has been removed and anonymized. Deleted accounts cannot be
                  restored or signed into again.
                </p>
              </div>
            </div>
          )}

          {isSessionExpiredRedirect && !errorMessage && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-tertiary-95 border border-warm-amber/60 text-tertiary-20"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="font-body text-body-sm space-y-0.5">
                <p className="font-semibold">Admin session timed out</p>
                <p>
                  For security, your administrator session expired after inactivity. Sign in again
                  to resume moderation.
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">{errorMessage}</span>
            </div>
          )}

          {twoFactorChallenge ? (
            <form onSubmit={handleVerifyTwoFactor} noValidate className="flex flex-col gap-4">
              <div className="rounded-lg border border-emerald-primary/30 bg-primary-95/60 px-4 py-3 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-deep-emerald shrink-0 mt-0.5" />
                <div className="text-xs text-deep-emerald space-y-0.5">
                  <p className="font-bold">Two-Factor Verification Required</p>
                  <p>
                    Enter the 6-digit code from your authenticator app or an 8-character recovery
                    code for <span className="font-semibold">{twoFactorChallenge.email}</span>.
                  </p>
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">
                  Authenticator or Recovery Code
                </span>
                <input
                  id="login-2fa-code"
                  name="twoFactorCode"
                  type="text"
                  inputMode="text"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="123456 or ABCD-EFGH"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md tracking-wider text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Verifying...' : 'Verify & Sign In'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTwoFactorChallenge(null);
                  setTwoFactorCode('');
                  setErrorMessage('');
                }}
                className="inline-flex items-center justify-center gap-1.5 text-body-sm font-medium text-light-on-surface-variant hover:text-charcoal-text py-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Use a different account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 sm:gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Email</span>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                }}
                className={`w-full rounded border bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                  fieldErrors.email
                    ? 'border-light-error focus:border-light-error focus:ring-error-95'
                    : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                }`}
              />
              {fieldErrors.email && (
                <span role="alert" className="text-body-sm text-light-error">
                  {fieldErrors.email}
                </span>
              )}
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="font-label text-label-md text-charcoal-text"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-label-sm sm:text-label-md text-light-primary hover:underline font-label"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                  }}
                  className={`w-full rounded border bg-light-surface-container pl-3.5 pr-11 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:ring-2 focus:outline-none ${
                    fieldErrors.password
                      ? 'border-light-error focus:border-light-error focus:ring-error-95'
                      : 'border-light-outline focus:border-emerald-primary focus:ring-sage-secondary'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <span role="alert" className="text-body-sm text-light-error">
                  {fieldErrors.password}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-1 sm:mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>
          )}

          <p className="text-center font-body text-body-sm sm:text-body-md text-light-on-surface-variant pt-2 border-t border-light-outline-variant">
            New to VibeMeet?
            <Link href="/register" className="text-light-primary font-semibold hover:underline ml-1">
              Create Account
            </Link>
          </p>
        </div>
      </div>

      <div className="text-center py-2">
        <Link
          href="/safety"
          className="text-body-sm text-light-on-surface-variant hover:text-charcoal-text transition-colors"
        >
          Safety Guidelines
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading login form..." />}>
      <LoginForm />
    </Suspense>
  );
}
