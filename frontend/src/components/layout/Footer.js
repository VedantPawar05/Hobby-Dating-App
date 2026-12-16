'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  const pathname = usePathname();

  const [callbackOpen, setCallbackOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    preferredTime: 'anytime',
    message: '',
    website: '',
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

  // Admin Console renders its own standalone sidebar layout
  if (pathname?.startsWith('/admin')) {
    return null;
  }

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
      <footer className="bg-[#0D261A] text-[#F8F5EE] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
            {/* Brand Column */}
            <div className="md:col-span-4 space-y-4">
              <VibeMeetLogo inverted size="lg" />
              <p className="text-sm text-[#F8F5EE]/75 max-w-xs leading-relaxed">
                Real-world activities, effortless check-ins, and consent-first post-event
                connections. Meet people doing what you genuinely love.
              </p>
              <Link
                href="/safety"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B5F261] hover:underline"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Community Safety Charter</span>
              </Link>
            </div>

            {/* Explore Column */}
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#B5F261]">Explore</h3>
              <ul className="space-y-2 text-sm text-[#F8F5EE]/80">
                <li>
                  <Link href="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/events" className="hover:text-white transition-colors">
                    Explore Events
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-white transition-colors">
                    About VibeMeet
                  </Link>
                </li>
                <li>
                  <Link href="/safety" className="hover:text-white transition-colors">
                    Safety Guidelines
                  </Link>
                </li>
              </ul>
            </div>

            {/* Account & Hosting Column */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#B5F261]">
                Community
              </h3>
              <ul className="space-y-2 text-sm text-[#F8F5EE]/80">
                {!isAuthenticated ? (
                  <>
                    <li>
                      <Link href="/login" className="hover:text-white transition-colors">
                        Log In
                      </Link>
                    </li>
                    <li>
                      <Link href="/register" className="hover:text-white transition-colors">
                        Create Free Account
                      </Link>
                    </li>
                    <li>
                      <Link href="/forgot-password" className="hover:text-white transition-colors">
                        Forgot Password
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link href="/dashboard" className="hover:text-white transition-colors">
                        My Hub &amp; QR Passes
                      </Link>
                    </li>
                    <li>
                      <Link href="/matches" className="hover:text-white transition-colors">
                        Mutual Matches
                      </Link>
                    </li>
                    <li>
                      <Link href="/profile" className="hover:text-white transition-colors">
                        My Profile &amp; Safety
                      </Link>
                    </li>
                  </>
                )}
                <li>
                  <Link href="/become-organizer" className="hover:text-white transition-colors">
                    Host an Activity
                  </Link>
                </li>
              </ul>
            </div>

            {/* Customer Support Column */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#B5F261]">
                Customer Support
              </h3>
              <ul className="space-y-2.5 text-sm text-[#F8F5EE]/85">
                <li>
                  <a
                    href={SUPPORT_CONTACT.emailHref}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                    <span>{SUPPORT_CONTACT.email}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={SUPPORT_CONTACT.phoneHref}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                    <span>{SUPPORT_CONTACT.phoneDisplay}</span>
                  </a>
                </li>
                <li className="flex items-center gap-4 pt-0.5 text-xs">
                  <Link
                    href="/faqs"
                    className="text-[#F8F5EE]/80 hover:text-white underline underline-offset-4"
                  >
                    FAQs
                  </Link>
                  <Link
                    href="/contact"
                    className="text-[#F8F5EE]/80 hover:text-white underline underline-offset-4"
                  >
                    Contact Support
                  </Link>
                </li>
              </ul>

              <button
                type="button"
                onClick={handleOpenCallback}
                className="mt-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Request a Callback</span>
              </button>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F8F5EE]/60 text-center sm:text-left">
            <p>© {new Date().getFullYear()} VibeMeet Technologies. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/safety" className="hover:text-white transition-colors">
                Safety Charter
              </Link>
              <Link href="/faqs" className="hover:text-white transition-colors">
                Privacy &amp; Consent
              </Link>
              <Link href="/contact" className="hover:text-white transition-colors">
                Help Desk
              </Link>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261A]/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#123524]/12 bg-white shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between bg-[#123524] text-[#F8F5EE]">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#B5F261]" aria-hidden="true" />
                <h2 id="support-callback-title" className="font-display text-base font-bold">
                  Request a Support Callback
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseCallback}
                disabled={submitting}
                aria-label="Close callback dialog"
                className="p-1.5 rounded-full text-[#F8F5EE]/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCallbackSubmit} className="p-6 space-y-4">
              <p className="text-xs text-[#123524]/70">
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
                  className="p-3.5 rounded-2xl bg-[#C6E9D1] text-[#123524] text-xs font-semibold flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitSuccess}</span>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Your Name *</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Full name"
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:border-[#123524] focus:ring-2 focus:ring-[#123524]/15 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#123524]">Email *</span>
                  <input
                    type="email"
                    required
                    maxLength={150}
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:border-[#123524] focus:ring-2 focus:ring-[#123524]/15 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#123524]">Phone Number *</span>
                  <input
                    type="tel"
                    required
                    maxLength={25}
                    value={formData.phone}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:border-[#123524] focus:ring-2 focus:ring-[#123524]/15 focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">
                  Preferred Time Window
                </span>
                <select
                  value={formData.preferredTime}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, preferredTime: e.target.value }))
                  }
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:border-[#123524] focus:outline-none"
                >
                  <option value="anytime">Anytime (Business Hours)</option>
                  <option value="morning">Morning (9 AM – 12 PM)</option>
                  <option value="afternoon">Afternoon (12 PM – 5 PM)</option>
                  <option value="evening">Evening (5 PM – 8 PM)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#123524]">How can we help? *</span>
                  <span className="text-[11px] text-[#123524]/55">{formData.message.length}/500</span>
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={formData.message}
                  onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Briefly describe your booking, payment, or account question..."
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:border-[#123524] focus:ring-2 focus:ring-[#123524]/15 focus:outline-none"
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
                <Button type="submit" variant="lime" size="sm" loading={submitting}>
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
