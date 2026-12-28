'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext.js';
import { warmUpBackend } from '../../../services/api.js';
import { validateEmail, extractApiFieldErrors } from '../../../utils/authValidation.js';
import BackButton from '../../../components/common/BackButton.js';
import VibeMeetLogo from '../../../components/common/VibeMeetLogo.js';
import LoadingState from '../../../components/common/LoadingState.js';
import { AlertCircle, Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';

function LoginForm() {
  const { user, login, verifyAdminTwoFactor, isAuthenticated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const submittingRef = useRef(false);
  const rawRedirect = searchParams.get('redirect');
  const explicitRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null;
  const isDeactivatedRedirect = searchParams.get('deactivated') === 'true';
  const isDeletedRedirect = searchParams.get('deleted') === 'true';
  const isSessionExpiredRedirect = searchParams.get('sessionExpired') === 'true';

  const getDefaultDestination = (loggedUser) => {
    if (loggedUser?.role === 'admin') return '/admin';
    if (loggedUser?.onboardingCompleted === false) return '/onboarding';
    return '/events?nearMe=true';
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
    warmUpBackend();
  }, []);

  useEffect(() => {
    setErrorMessage('');
    setFieldErrors({ email: '', password: '' });
  }, [explicitRedirect, isDeactivatedRedirect, isDeletedRedirect, isSessionExpiredRedirect]);

  useEffect(() => {
    if (isAuthenticated && user) {
      router.replace(explicitRedirect || getDefaultDestination(user));
    }
  }, [isAuthenticated, user, explicitRedirect, router]);

  const clearAuthErrorState = () => {
    setErrorMessage('');
    setFieldErrors({ email: '', password: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || submittingRef.current) return;

    setErrorMessage('');
    const trimmedEmail = email.trim();
    const emailError = validateEmail(trimmedEmail, 'Enter a valid email address.');
    const passwordError = password.length > 0 ? '' : 'Password is required.';

    if (emailError || passwordError) {
      setFieldErrors({
        email: emailError,
        password: passwordError,
      });
      setErrorMessage('Please check your email and password before signing in.');
      return;
    }

    setFieldErrors({ email: '', password: '' });
    submittingRef.current = true;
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
        const parsed = extractApiFieldErrors(
          err,
          'Invalid email or password. Please check your credentials and try again.'
        );
        if (Object.keys(parsed.fieldErrors).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
        }
        setErrorMessage(parsed.bannerMessage);
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e) => {
    e.preventDefault();
    if (loading || submittingRef.current || !twoFactorChallenge?.challengeToken) return;

    const trimmedCode = twoFactorCode.trim();
    if (trimmedCode.length < 6) {
      setErrorMessage('Enter your 6-digit authenticator code or single-use recovery code.');
      return;
    }

    setErrorMessage('');
    submittingRef.current = true;
    setLoading(true);
    try {
      const data = await verifyAdminTwoFactor(twoFactorChallenge.challengeToken, trimmedCode);
      const destination = explicitRedirect || getDefaultDestination(data?.user || { role: 'admin' });
      router.replace(destination);
    } catch (err) {
      const parsed = extractApiFieldErrors(
        err,
        'Invalid or expired two-factor verification code.'
      );
      setErrorMessage(parsed.bannerMessage);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F5EE] px-4 sm:px-6 py-6 sm:py-10">
      <div className="max-w-lg mx-auto space-y-5">
        <BackButton fallbackHref="/" label="Back to Home" />

        <div className="bg-white rounded-3xl border border-[#123524]/12 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold">
                Welcome Back
              </span>
              <VibeMeetLogo size="sm" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524]">
              Log in to VibeMeet
            </h1>
            <p className="text-sm text-[#123524]/70">
              Sign in to view your QR passes, mixers, and matches.
            </p>
          </div>

          {isDeactivatedRedirect && !errorMessage && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FDE69A] text-[#123524] text-xs"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-bold">Account deactivated</p>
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
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-[#123524] text-xs"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-bold">Account permanently deleted</p>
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
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FDE69A] text-[#123524] text-xs"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-bold">Admin session timed out</p>
                <p>
                  For security, your administrator session expired after inactivity. Sign in again
                  to resume moderation.
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-medium"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {twoFactorChallenge ? (
            <form onSubmit={handleVerifyTwoFactor} noValidate className="space-y-5">
              <div className="rounded-2xl bg-[#C6E9D1]/60 border border-[#123524]/15 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#123524] shrink-0 mt-0.5" />
                <div className="text-xs text-[#123524] space-y-0.5">
                  <p className="font-bold">Two-Factor Verification Required</p>
                  <p>
                    Enter the 6-digit code from your authenticator app or an 8-character recovery
                    code for <span className="font-bold">{twoFactorChallenge.email}</span>.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-2fa-code"
                  className="block text-xs font-semibold text-[#123524] mb-1.5"
                >
                  Authenticator or Recovery Code
                </label>
                <input
                  id="login-2fa-code"
                  name="twoFactorCode"
                  type="text"
                  inputMode="text"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="123456 or ABCD-EFGH"
                  value={twoFactorCode}
                  onChange={(e) => {
                    setTwoFactorCode(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm font-mono-num tracking-wider text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Verifying...' : 'Verify & Log In'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTwoFactorChallenge(null);
                  setTwoFactorCode('');
                  setErrorMessage('');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#123524]/70 hover:text-[#123524] py-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Use a different account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#123524] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    setEmail(nextValue);
                    if (errorMessage) setErrorMessage('');
                    if (fieldErrors.email) {
                      setFieldErrors((p) => ({
                        ...p,
                        email: validateEmail(nextValue, 'Enter a valid email address.'),
                      }));
                    }
                  }}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {fieldErrors.email && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#BA1A1A]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#123524]"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    onClick={clearAuthErrorState}
                    className="text-xs font-semibold text-[#123524] underline underline-offset-4 hover:text-[#1C4D35]"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      const nextValue = e.target.value;
                      setPassword(nextValue);
                      if (errorMessage) setErrorMessage('');
                      if (fieldErrors.password) {
                        setFieldErrors((p) => ({
                          ...p,
                          password: nextValue.length > 0 ? '' : 'Password is required.',
                        }));
                      }
                    }}
                    className={`w-full px-4 py-3 pr-11 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
                      fieldErrors.password
                        ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                        : 'border-[#123524]/15 focus:ring-[#123524]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#123524]/55 hover:text-[#123524] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#BA1A1A]">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Logging In...' : 'Log In'}</span>
              </button>
            </form>
          )}

          <p className="text-center text-xs sm:text-sm text-[#123524]/70 pt-4 border-t border-[#123524]/10">
            New to VibeMeet?{' '}
            <Link
              href="/register"
              onClick={clearAuthErrorState}
              className="font-bold text-[#123524] underline underline-offset-4"
            >
              Join Free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading log in..." />}>
      <LoginForm />
    </Suspense>
  );
}
