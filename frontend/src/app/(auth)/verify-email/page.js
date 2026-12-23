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

  const [status, setStatus] = useState('idle');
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
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F5EE] px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-lg mx-auto space-y-6">
        <BackButton
          fallbackHref={isAuthenticated ? '/dashboard' : '/login'}
          label={isAuthenticated ? 'Back to My Hub' : 'Back to Log In'}
        />

        <div className="bg-white rounded-[32px] border border-[#123524]/12 p-7 sm:p-10 space-y-6 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          </div>

          <div>
            <h1 className="font-display text-3xl font-extrabold text-[#123524]">
              Email Verification
            </h1>
            <p className="mt-1.5 text-sm text-[#123524]/70 leading-relaxed">
              Confirming your VibeMeet account email ownership.
            </p>
          </div>

          {(status === 'idle' || status === 'verifying') && (
            <div
              role="status"
              className="flex items-center justify-center gap-3 px-4 py-5 rounded-2xl bg-[#F8F5EE] text-[#123524]"
            >
              <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
              <span className="text-sm font-semibold">Verifying your email address...</span>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-3 px-4 py-4 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm"
              >
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">Email verified successfully!</p>
                  <p className="text-xs">
                    Your email address is confirmed. You can now sign in and explore upcoming events
                    and mixers.
                  </p>
                </div>
              </div>

              {isAuthenticated ? (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    href="/events"
                    className="flex-1 text-center py-3 px-5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold"
                  >
                    Explore Events
                  </Link>
                  <Link
                    href="/dashboard"
                    className="flex-1 text-center py-3 px-5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-sm font-semibold"
                  >
                    Go to My Hub
                  </Link>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="block w-full text-center py-3.5 px-6 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-sm font-bold"
                >
                  Continue to Log In
                </Link>
              )}
            </div>
          )}

          {status === 'already_verified' && (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-3 px-4 py-4 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm"
              >
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">Your email is already verified</p>
                  <p className="text-xs">
                    No further verification is needed for your VibeMeet account.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/events"
                  className="flex-1 text-center py-3 px-5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold"
                >
                  Explore Events
                </Link>
                <Link
                  href="/dashboard"
                  className="flex-1 text-center py-3 px-5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-sm font-semibold"
                >
                  Go to My Hub
                </Link>
              </div>
            </div>
          )}

          {status === 'missing' && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FDE69A] text-[#123524] text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold">Verification token missing</p>
                <p className="text-xs">
                  Open the full verification link sent to your email, or request a new verification
                  link below.
                </p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold">{errorMessage}</p>
                <p className="text-xs">
                  Verification links expire after 24 hours and can only be used once. Request a
                  fresh link below if needed.
                </p>
              </div>
            </div>
          )}

          {showResendForm && (
            <form
              onSubmit={handleResend}
              noValidate
              className="space-y-4 pt-4 border-t border-[#123524]/10"
            >
              <div>
                <h2 className="font-display text-base font-bold text-[#123524]">
                  Resend Verification Link
                </h2>
                <p className="text-xs text-[#123524]/70 mt-0.5">
                  We will send a fresh verification email if your account is active and unverified.
                </p>
              </div>

              {resendFeedback.message && (
                <div
                  role={resendFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl text-xs font-semibold ${
                    resendFeedback.type === 'success'
                      ? 'bg-[#C6E9D1] text-[#123524]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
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

              <div>
                <label
                  htmlFor="verify-resend-email"
                  className="block text-xs font-semibold text-[#123524] mb-1.5"
                >
                  Account Email
                </label>
                <input
                  id="verify-resend-email"
                  type="email"
                  autoComplete="email"
                  required={!isAuthenticated}
                  placeholder="Enter your account email"
                  value={resendEmail}
                  onChange={(e) => {
                    setResendEmail(e.target.value);
                    if (resendFeedback.type === 'error') {
                      setResendFeedback({ type: null, message: '' });
                    }
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
                />
              </div>

              <button
                type="submit"
                disabled={resendLoading}
                className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {resendLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{resendLoading ? 'Sending...' : 'Resend Verification Email'}</span>
              </button>

              {!isAuthenticated && (
                <p className="text-center text-xs text-[#123524]/70">
                  Already verified?{' '}
                  <Link href="/login" className="font-bold text-[#123524] underline">
                    Log In
                  </Link>
                </p>
              )}
            </form>
          )}
        </div>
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
