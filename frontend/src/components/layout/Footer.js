'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Mail,
  Phone,
  PhoneCall,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import VibeMeetLogo from '../common/VibeMeetLogo.js';
import Button from '../common/Button.js';
import { useAuth } from '../../context/AuthContext.js';
import { SUPPORT_CONTACT } from '../../constants/support.js';
import supportService from '../../services/support.service.js';

export function Footer() {
  const { user, isAuthenticated } = useAuth();

  const [callbackOpen, setCallbackOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    preferredTime: 'anytime',
    message: '',
    website: '', // Spam honeypot
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  useEffect(() => {
    if (callbackOpen && isAuthenticated && user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [callbackOpen, isAuthenticated, user]);

  const handleOpenCallback = () => {
    setSubmitError('');
    setSubmitSuccess('');
    setCallbackOpen(true);
  };

  const handleCloseCallback = () => {
    if (submitting) return;
    setCallbackOpen(false);
  };

  const handleCallbackSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedMessage = formData.message.trim();

    if (trimmedName.length < 2) {
      setSubmitError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (!/^[+\d\s().-]{7,25}$/.test(trimmedPhone) || trimmedPhone.replace(/\D/g, '').length < 7) {
      setSubmitError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    if (trimmedMessage.length < 5) {
      setSubmitError('Please share a brief note about how our team can help.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await supportService.requestCallback({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        preferredTime: formData.preferredTime,
        message: trimmedMessage,
        website: formData.website,
      });

      setSubmitSuccess(
        res?.message || 'Callback request received! Our support team will reach out shortly.'
      );
      setFormData({
        name: user?.fullName || '',
        email: user?.email || '',
        phone: '',
        preferredTime: 'anytime',
        message: '',
        website: '',
      });
    } catch (err) {
      const firstValidation = err?.errors?.[0]?.message;
      setSubmitError(firstValidation || err?.message || 'Unable to submit callback request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <footer className="bg-light-surface-container border-t border-light-outline-variant mt-auto">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-8 sm:py-section">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-gutter-lg sm:gap-gutter-xl">
            {/* Brand Summary */}
            <div className="sm:col-span-2 lg:col-span-4 flex flex-col gap-3">
              <VibeMeetLogo />
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Activity-first social discovery. Show up for hobbies you love, check in via QR code,
                and connect naturally through a private 24-hour post-meetup mixer.
              </p>
              <Link
                href="/safety"
                className="inline-flex items-center gap-1.5 text-body-sm font-medium text-deep-emerald hover:underline w-fit"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-primary" aria-hidden="true" />
                <span>Community Safety Guidelines</span>
              </Link>
            </div>

            {/* Platform Column */}
            <div className="lg:col-span-2 flex flex-col gap-2.5">
              <h3 className="font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Platform
              </h3>
              <Link href="/" className="text-body-md text-light-on-surface-variant hover:text-charcoal-text">
                Home
              </Link>
              <Link
                href="/events"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                Explore Events
              </Link>
              <Link
                href="/#how-it-works"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                How It Works
              </Link>
              {!isAuthenticated ? (
                <>
                  <Link
                    href="/login"
                    className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/register"
                    className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
                  >
                    Join Free
                  </Link>
                </>
              ) : (
                <Link
                  href="/profile"
                  className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
                >
                  My Profile
                </Link>
              )}
            </div>

            {/* Community & Hosting Column */}
            <div className="lg:col-span-3 flex flex-col gap-2.5">
              <h3 className="font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Community
              </h3>
              <Link
                href="/dashboard"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                My Hub &amp; QR Passes
              </Link>
              <Link
                href="/matches"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                Mutual Matches
              </Link>
              <Link
                href="/become-organizer"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                Host an Activity
              </Link>
              <Link
                href="/events?view=past"
                className="text-body-md text-light-on-surface-variant hover:text-charcoal-text"
              >
                Past Meetups &amp; Feedback
              </Link>
            </div>

            {/* Dedicated Customer Support Column */}
            <div className="lg:col-span-3 flex flex-col gap-3">
              <h3 className="font-label text-label-md uppercase tracking-wider text-charcoal-text">
                Customer Support
              </h3>
              <p className="text-body-sm text-light-on-surface-variant">
                Need help with a booking, organizer pass, or account safety?
              </p>

              <div className="flex flex-col gap-2 text-body-sm">
                <a
                  href={SUPPORT_CONTACT.emailHref}
                  className="inline-flex items-center gap-2 text-charcoal-text hover:text-light-primary transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
                  <span>{SUPPORT_CONTACT.email}</span>
                </a>
                {!SUPPORT_CONTACT.isEmailConfigured && (
                  <span className="text-[11px] text-light-on-surface-variant pl-6">
                    Configurable placeholder (`NEXT_PUBLIC_SUPPORT_EMAIL`)
                  </span>
                )}

                <a
                  href={SUPPORT_CONTACT.phoneHref}
                  className="inline-flex items-center gap-2 text-charcoal-text hover:text-light-primary transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
                  <span>{SUPPORT_CONTACT.phoneDisplay}</span>
                </a>
                {!SUPPORT_CONTACT.isPhoneConfigured && (
                  <span className="text-[11px] text-light-on-surface-variant pl-6">
                    Configurable placeholder (`NEXT_PUBLIC_SUPPORT_PHONE`)
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleOpenCallback}
                className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-md transition-colors w-fit"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>Request a Callback</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Customer Support Callback Request Modal */}
      {callbackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-callback-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-text/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-light-outline-variant bg-light-surface-container shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between bg-deep-emerald text-light-on-primary">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-primary-90" aria-hidden="true" />
                <h2 id="support-callback-title" className="font-display text-base font-bold">
                  Request a Support Callback
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseCallback}
                disabled={submitting}
                aria-label="Close callback dialog"
                className="p-1.5 rounded-lg text-primary-95/80 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCallbackSubmit} className="p-6 space-y-4">
              <p className="text-xs text-light-on-surface-variant">
                Leave your contact number and preferred time, and our support team will call you back.
              </p>

              {/* Hidden spam honeypot field */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={formData.website}
                onChange={(e) => setFormData((prev) => ({ ...prev, website: e.target.value }))}
                className="hidden"
                aria-hidden="true"
              />

              {submitSuccess && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-primary-95 border border-emerald-primary/40 text-deep-emerald text-xs font-medium flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitSuccess}</span>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-light-error-container border border-light-error/30 text-light-on-error-container text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-charcoal-text">Your Name *</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Full name"
                  className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-charcoal-text">Email *</span>
                  <input
                    type="email"
                    required
                    maxLength={150}
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-charcoal-text">Phone Number *</span>
                  <input
                    type="tel"
                    required
                    maxLength={25}
                    value={formData.phone}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-charcoal-text">
                  Preferred Time Window
                </span>
                <select
                  value={formData.preferredTime}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, preferredTime: e.target.value }))
                  }
                  className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-sm text-charcoal-text focus:border-emerald-primary focus:outline-none"
                >
                  <option value="anytime">Anytime (Business Hours)</option>
                  <option value="morning">Morning (9 AM – 12 PM)</option>
                  <option value="afternoon">Afternoon (12 PM – 5 PM)</option>
                  <option value="evening">Evening (5 PM – 8 PM)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-charcoal-text">
                    How can we help? *
                  </span>
                  <span className="text-[11px] text-light-on-surface-variant">
                    {formData.message.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={formData.message}
                  onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Briefly describe your booking, payment, or account question..."
                  className="rounded-lg border border-light-outline bg-light-surface px-3.5 py-2 text-sm text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={handleCloseCallback}
                >
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={submitting}>
                  Send Request
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default Footer;
