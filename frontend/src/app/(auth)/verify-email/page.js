'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import authService from '../../../services/auth.service.js';
import { useAuth } from '../../../context/AuthContext.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState from '../../../components/common/LoadingState.js';
import { MailCheck, CheckCircle2, AlertCircle, Loader2, Send } from 'lucide-react';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const rawToken = searchParams.get('token');
  const token = (rawToken || '').trim();

  const { user, isAuthenticated, updateUser } = useAuth();

  const [status, setStatus] = useState('idle'); // 'idle' | 'verifying' | 'success' | 'already_verified' | 'missing' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState({ type: null, message: '' });

  const attemptedTokenRef = useRef(null);
  const verifyingRef = useRef(false);
  const prefilledEmailRef = useRef(false);

  useEffect(() => {
    if (user?.email && !prefilledEmailRef.current) {
      prefilledEmailRef.current = true;
      setResendEmail(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    if (!token) {
      if (attemptedTokenRef.current) return;
      if (isAuthenticated && user?.isEmailVerified) {
        setStatus('already_verified');
      } else {
        setStatus('missing');
      }
      return;
    }

    if (attemptedTokenRef.current === token || verifyingRef.current) {
      return;
    }

    attemptedTokenRef.current = token;

    if (token.length < 16 || token.length > 256) {
      setStatus('error');
      setErrorMessage(
        'Invalid verification link format. Please use the full link sent to your email or request a new verification email below.'
      );
      return;
    }

    let cancelled = false;

    const submitVerification = async () => {
      verifyingRef.current = true;
      setStatus('verifying');
      setErrorMessage('');

      try {
        const res = await authService.verifyEmail(token);
        if (cancelled) return;

        setStatus('success');
        if (isAuthenticated && res?.data?.user) {
          updateUser(res.data.user);
        }
      } catch (err) {
        if (cancelled) return;

        setStatus('error');
        const backendMsg =
          err?.errors?.[0]?.message ||
          err?.message ||
          'Email verification token is invalid or has expired.';
        setErrorMessage(backendMsg);
      } finally {
        verifyingRef.current = false;
      }
    };

    submitVerification();

    return () => {
      cancelled = true;
    };
  }, [token, isAuthenticated, user?.isEmailVerified, updateUser]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (resendLoading) return;

    const trimmed = resendEmail.trim().toLowerCase();
    if (!isAuthenticated && (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))) {
      setResendFeedback({
        type: 'error',
        message: 'Enter a valid email address to resend your verification link.',
      });
      return;
    }

    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setResendFeedback({
        type: 'error',
        message: 'Please provide a valid email address.',
      });
      return;
    }

    setResendLoading(true);
    setResendFeedback({ type: null, message: '' });

    try {
      const res = await authService.resendVerification(trimmed || undefined);
      setResendFeedback({
        type: 'success',
        message:
          res?.message ||
          'If your account exists and is unverified, a verification link has been sent.',
      });
    } catch (err) {
      const backendErr =
        err?.errors?.[0]?.message ||
        err?.message ||
        'Unable to resend verification email right now. Please try again shortly.';
      setResendFeedback({
        type: 'error',
        message: backendErr,
      });
    } finally {
      setResendLoading(false);
    }
  };

  const showResendForm = status === 'missing' || status === 'error';

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between p-gutter-md sm:p-gutter-lg bg-light-surface">
      <div className="max-w-5xl w-full mx-auto">
        <BackButton fallbackHref={isAuthenticated ? '/dashboard' : '/login'} label={isAuthenticated ? 'Back to My Hub' : 'Back to Sign In'} />
      </div>

      <div className="w-full max-w-md mx-auto my-auto py-4">
        <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 sm:p-gutter-xl shadow-sm flex flex-col gap-5 sm:gap-gutter-lg">
          <div className="flex flex-col items-center text-center gap-2 sm:gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center">
              <MailCheck className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-charcoal-text">
              Email Verification
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
              Confirming your VibeMeet account email ownership.
            </p>
          </div>

          {(status === 'idle' || status === 'verifying') && (
            <div
              role="status"
              className="flex items-center justify-center gap-3 px-4 py-5 rounded-md bg-light-surface border border-light-outline-variant text-charcoal-text"
            >
              <Loader2 className="w-5 h-5 animate-spin text-emerald-primary shrink-0" aria-hidden="true" />
              <span className="font-body text-body-md">Verifying your email address...</span>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col gap-4">
              <div
                role="status"
                className="flex items-start gap-3 px-4 py-3.5 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
              >
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="font-body text-body-sm space-y-1">
                  <p className="font-semibold">Email verified successfully!</p>
                  <p>
                    Your email address is confirmed. You can now sign in and explore upcoming
                    events and mixers.
                  </p>
                </div>
              </div>

              {isAuthenticated ? (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    href="/events"
                    className="flex-1 text-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
                  >
                    Explore Events
                  </Link>
                  <Link
                    href="/dashboard"
                    className="flex-1 text-center px-5 py-2.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md transition-colors"
                  >
                    Go to My Hub
                  </Link>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="w-full text-center px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
                >
                  Continue to Sign In
                </Link>
              )}
            </div>
          )}

          {status === 'already_verified' && (
            <div className="flex flex-col gap-4">
              <div
                role="status"
                className="flex items-start gap-3 px-4 py-3.5 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
              >
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="font-body text-body-sm space-y-1">
                  <p className="font-semibold">Your email is already verified</p>
                  <p>No further verification is needed for your VibeMeet account.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/events"
                  className="flex-1 text-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
                >
                  Explore Events
                </Link>
                <Link
                  href="/dashboard"
                  className="flex-1 text-center px-5 py-2.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md transition-colors"
                >
                  Go to My Hub
                </Link>
              </div>
            </div>
          )}

          {status === 'missing' && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-tertiary-95 border border-warm-amber/50 text-tertiary-20"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="font-body text-body-sm space-y-1">
                <p className="font-semibold">Verification token missing</p>
                <p>
                  Open the full verification link sent to your email, or request a new verification
                  link below.
                </p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="font-body text-body-sm space-y-1">
                <p className="font-semibold">{errorMessage}</p>
                <p>
                  Verification links expire after 24 hours and can only be used once. If you have
                  already verified your account, try signing in—otherwise request a fresh link
                  below.
                </p>
              </div>
            </div>
          )}

          {showResendForm && (
            <form
              onSubmit={handleResend}
              noValidate
              className="flex flex-col gap-4 pt-2 border-t border-light-outline-variant"
            >
              <div className="space-y-1">
                <h2 className="font-title text-title-md text-charcoal-text">
                  Resend Verification Link
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  We will send a fresh verification email if your account is active and unverified.
                </p>
              </div>

              {resendFeedback.message && (
                <div
                  role={resendFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-md border text-body-sm ${
                    resendFeedback.type === 'success'
                      ? 'bg-primary-95 border-emerald-primary text-deep-emerald'
                      : 'bg-light-error-container border-light-error text-light-on-error-container'
                  }`}
                >
                  {resendFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{resendFeedback.message}</span>
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-charcoal-text">Account Email</span>
                <input
                  id="verify-resend-email"
                  type="email"
                  autoComplete="email"
                  required={!isAuthenticated}
                  placeholder="you@example.com"
                  value={resendEmail}
                  onChange={(e) => {
                    setResendEmail(e.target.value);
                    if (resendFeedback.type === 'error') {
                      setResendFeedback({ type: null, message: '' });
                    }
                  }}
                  className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={resendLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {resendLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{resendLoading ? 'Sending...' : 'Resend Verification Email'}</span>
              </button>

              {!isAuthenticated && (
                <p className="text-center font-body text-body-sm text-light-on-surface-variant pt-1">
                  Already verified?{' '}
                  <Link href="/login" className="text-light-primary font-semibold hover:underline">
                    Sign In
                  </Link>
                </p>
              )}
            </form>
          )}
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

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingState message="Verifying your email address..." />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
