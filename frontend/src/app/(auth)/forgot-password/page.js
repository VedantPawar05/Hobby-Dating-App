'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import authService from '../../../services/auth.service.js';
import BackButton from '../../../components/common/BackButton.js';
import { KeyRound, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setSubmitted(false);
      setErrorMessage('Enter a valid email address to continue.');
      return;
    }

    setErrorMessage('');
    setLoading(true);

    try {
      await authService.forgotPassword(trimmed);
      setSubmitted(true);
    } catch (err) {
      setSubmitted(false);
      setErrorMessage(err?.message || 'Unable to process reset request right now. Please try again.');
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
              <KeyRound className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-charcoal-text">
              <span className="sm:hidden">Forgot Password?</span>
              <span className="hidden sm:inline">Forgot Your Password?</span>
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant">
              <span className="sm:hidden">Enter your email to receive a password reset link.</span>
              <span className="hidden sm:inline">
                Enter the email associated with your VibeMeet account and we will send a reset link.
              </span>
            </p>
          </div>

          {submitted && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3 rounded-md bg-primary-95 border border-emerald-primary text-deep-emerald"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">
                If an account exists for that email, a password reset link is on its way.
              </span>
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

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 sm:gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Email</span>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
            </button>
          </form>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant pt-2 border-t border-light-outline-variant">
            Remembered your password?{' '}
            <Link href="/login" className="text-light-primary font-semibold hover:underline">
              Back to Sign In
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
