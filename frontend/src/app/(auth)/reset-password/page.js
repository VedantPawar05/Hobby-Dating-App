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
      setErrorMessage(err?.message || 'Unable to reset password. Your link may have expired.');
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
            <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-3xl font-extrabold text-[#123524]">
              Set a new password
            </h1>
            <p className="text-sm text-[#123524]/70 leading-relaxed">
              Choose a strong password with at least 8 characters, uppercase, lowercase, and a
              number.
            </p>
          </div>

          {success && (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm font-medium"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>Password updated! You can now sign in with your new credentials.</span>
              </div>
              <Link
                href="/login"
                className="block w-full py-3.5 px-6 rounded-full bg-[#123524] text-[#F8F5EE] font-bold text-sm text-center hover:bg-[#1C4D35]"
              >
                Return to Log In
              </Link>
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

          {!success && (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {!queryToken && (
                <div>
                  <label
                    htmlFor="rp-token"
                    className="block text-xs font-semibold text-[#123524] mb-1.5"
                  >
                    Reset Token
                  </label>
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
                    className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 font-mono-num text-xs text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="rp-pw1" className="block text-xs font-semibold text-[#123524] mb-1.5">
                  New Password
                </label>
                <div className="relative">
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
                    className="w-full px-4 py-3 pr-10 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#123524]/55 hover:text-[#123524] cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="rp-pw2" className="block text-xs font-semibold text-[#123524] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="rp-pw2"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full px-4 py-3 pr-10 rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#123524]/55 hover:text-[#123524] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Updating...' : 'Update Password'}</span>
              </button>
            </form>
          )}
        </div>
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
