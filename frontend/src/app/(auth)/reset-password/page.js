'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import authService from '../../../services/auth.service.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState from '../../../components/common/LoadingState.js';
import { ShieldCheck, CheckCircle2, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const queryToken = searchParams.get('token') || '';

  const [token, setToken] = useState(queryToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const cleanToken = token.trim();
    if (!cleanToken || cleanToken.length < 16) {
      setErrorMessage('A valid reset token is required. Please use the link sent to your email.');
      return;
    }

    const strongEnough =
      newPassword.length >= 8 &&
      newPassword.length <= 128 &&
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword);

    if (!strongEnough || newPassword !== confirmPassword) {
      setErrorMessage('Passwords must match and meet all complexity rules.');
      return;
    }

    setErrorMessage('');
    setLoading(true);

    try {
      await authService.resetPassword({ token: cleanToken, newPassword });
      setSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMessage(
        err?.message || 'Unable to reset password. Your link may have expired.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between p-gutter-md sm:p-gutter-lg bg-light-surface">
      <div className="max-w-5xl w-full mx-auto">
        <BackButton fallbackHref="/login" label="Back to Sign In" />
      </div>

      <div className="w-full max-w-md mx-auto my-auto py-4">
        <div className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 sm:p-gutter-xl shadow-sm flex flex-col gap-5 sm:gap-gutter-lg">
          <div className="flex flex-col items-center text-center gap-2 sm:gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-charcoal-text">
              <span className="sm:hidden">Set New Password</span>
              <span className="hidden sm:inline">Set a New Password</span>
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
              <span className="sm:hidden">8+ characters, uppercase, lowercase, and a number.</span>
              <span className="hidden sm:inline">
                Choose a strong password with at least 8 characters, uppercase, lowercase, and a
                number.
              </span>
            </p>
          </div>

          {success && (
            <div
              role="status"
              className="flex flex-col gap-2 px-4 py-3 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm">
                  Password updated! You can now sign in with your new credentials.
                </span>
              </div>
              <Link
                href="/login"
                className="self-start ml-7 font-label text-label-md text-deep-emerald underline"
              >
                Go to Sign In →
              </Link>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">{errorMessage}</span>
            </div>
          )}

          {!success && (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 sm:gap-gutter-md">
              {!queryToken && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-charcoal-text">Reset Token</span>
                  <input
                    id="rp-token"
                    type="text"
                    required
                    placeholder="Paste the token from your reset email"
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 font-mono text-body-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                  />
                </label>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="rp-pw1" className="font-label text-label-md text-charcoal-text">
                  New Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="rp-pw1"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder="Min 8 characters"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full rounded border border-light-outline bg-light-surface-container pl-3.5 pr-10 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-charcoal-text"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="rp-pw2" className="font-label text-label-md text-charcoal-text">
                  Confirm New Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="rp-pw2"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full rounded border border-light-outline bg-light-surface-container pl-3.5 pr-10 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-charcoal-text"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Updating...' : 'Update Password'}</span>
              </button>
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading password reset form..." />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
