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
      setErrorMessage(
        err?.message || 'Unable to process reset request right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F5EE] px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-lg mx-auto space-y-6">
        <BackButton fallbackHref="/login" label="Back to Sign In" />

        <div className="bg-white rounded-[32px] border border-[#123524]/12 p-7 sm:p-10 space-y-6 shadow-sm">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-center justify-center">
              <KeyRound className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-3xl font-extrabold text-[#123524]">
              Forgot your password?
            </h1>
            <p className="text-sm text-[#123524]/70 leading-relaxed">
              Enter the email associated with your VibeMeet account and we will send a password reset
              link.
            </p>
          </div>

          {submitted && (
            <div
              role="status"
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm font-medium"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                If an account exists for that email, a password reset link is on its way.
              </span>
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="fp-email"
                className="block text-xs font-semibold text-[#123524] mb-1.5"
              >
                Account Email Address
              </label>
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
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-[#123524] text-[#F8F5EE] font-bold text-sm hover:bg-[#1C4D35] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
            </button>
          </form>

          <p className="text-center text-xs sm:text-sm text-[#123524]/70 pt-4 border-t border-[#123524]/10">
            Remembered your password?{' '}
            <Link
              href="/login"
              className="font-bold text-[#123524] underline underline-offset-4"
            >
              Back to Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
