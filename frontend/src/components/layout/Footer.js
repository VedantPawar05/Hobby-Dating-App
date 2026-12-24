'use client';

import React, { useState, useEffect, useRef } from 'react';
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
import {
  SUPPORT_CONTACT,
  SUPPORT_TOPICS,
  normalizeIndianPhone,
  validateSupportCallbackField,
  validateSupportCallbackForm,
  buildSubmittedCallbackSummary,
  parseSupportCallbackError,
} from '../../constants/support.js';
import supportService from '../../services/support.service.js';
import { warmUpBackend } from '../../services/api.js';

const PREFERRED_TIME_LABELS = {
  anytime: 'Anytime (Business Hours)',
  morning: 'Morning (9 AM – 12 PM)',
  afternoon: 'Afternoon (12 PM – 5 PM)',
  evening: 'Evening (5 PM – 8 PM)',
};

export function Footer() {
  const { user, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const submittingRef = useRef(false);

  const [callbackOpen, setCallbackOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    preferredTime: 'anytime',
    topic: '',
    message: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isDuplicateError, setIsDuplicateError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submittedSummary, setSubmittedSummary] = useState(null);

  useEffect(() => {
    if (callbackOpen && isAuthenticated && user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [callbackOpen, isAuthenticated, user]);

  useEffect(() => {
    setCallbackOpen(false);
    setSubmitError('');
    setFieldErrors({});
    setSubmittedSummary(null);
  }, [pathname]);

  useEffect(() => {
    if (!callbackOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting && !submittingRef.current) {
        setCallbackOpen(false);
        setSubmitError('');
        setFieldErrors({});
        setSubmittedSummary(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [callbackOpen, submitting]);

  // Admin Console renders its own standalone sidebar layout
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const handleOpenCallback = () => {
    setSubmitError('');
    setIsDuplicateError(false);
    setFieldErrors({});
    setSubmittedSummary(null);
    setCallbackOpen(true);
    warmUpBackend();
  };

  const handleCloseCallback = () => {
    if (submitting || submittingRef.current) return;
    setCallbackOpen(false);
    setSubmitError('');
    setIsDuplicateError(false);
    setFieldErrors({});
    setSubmittedSummary(null);
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (submitError) {
      setSubmitError('');
      setIsDuplicateError(false);
    }
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const nextMsg = validateSupportCallbackField(field, value);
      if (nextMsg === prev[field]) return prev;
      const next = { ...prev };
      if (nextMsg) next[field] = nextMsg;
      else delete next[field];
      return next;
    });
  };

  const handleFieldBlur = (field) => {
    const msg = validateSupportCallbackField(field, formData[field]);
    setFieldErrors((prev) => {
      if (!msg && !prev[field]) return prev;
      const next = { ...prev };
      if (msg) next[field] = msg;
      else delete next[field];
      return next;
    });
  };

  const handleCallbackSubmit = async (e) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    setSubmitError('');

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedMessage = formData.message.trim();

    const { errors, isValid } = validateSupportCallbackForm({
      ...formData,
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      message: trimmedMessage,
    });
    setFieldErrors(errors);
    if (!isValid) {
      setSubmitError('Please review the highlighted fields below before submitting.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const canonicalPhone = `+91 ${normalizeIndianPhone(trimmedPhone)}`;
      const res = await supportService.requestCallback({
        name: trimmedName,
        email: trimmedEmail,
        phone: canonicalPhone,
        preferredTime: formData.preferredTime,
        ...(formData.topic ? { topic: formData.topic } : {}),
        message: trimmedMessage,
        website: formData.website,
      });

      const created = res?.data?.callbackRequest;
      if (!res?.success || !created) {
        throw new Error(res?.message || 'Unable to submit support request right now. Please try again.');
      }

      setIsDuplicateError(false);
      setSubmittedSummary(
        buildSubmittedCallbackSummary(res, {
          name: trimmedName,
          email: trimmedEmail,
          phone: canonicalPhone,
          preferredTime: formData.preferredTime,
          topic: formData.topic,
        })
      );
      setFieldErrors({});
      setFormData({
        name: user?.fullName || '',
        email: user?.email || '',
        phone: '',
        preferredTime: 'anytime',
        topic: '',
        message: '',
        website: '',
      });
    } catch (err) {
      const parsed = parseSupportCallbackError(err);
      setIsDuplicateError(parsed.isDuplicate);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
      }
      setSubmitError(parsed.bannerMessage);
    } finally {
      submittingRef.current = false;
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
                {SUPPORT_CONTACT.email && (
                  <li>
                    <a
                      href={SUPPORT_CONTACT.emailHref}
                      className="inline-flex items-center gap-2 hover:text-white transition-colors break-all"
                    >
                      <Mail className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                      <span>{SUPPORT_CONTACT.email}</span>
                    </a>
                  </li>
                )}
                {SUPPORT_CONTACT.phoneDisplay && (
                  <li>
                    <a
                      href={SUPPORT_CONTACT.phoneHref}
                      className="inline-flex items-center gap-2 hover:text-white transition-colors tabular-nums"
                    >
                      <Phone className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
                      <span>{SUPPORT_CONTACT.phoneDisplay}</span>
                    </a>
                  </li>
                )}
                {!SUPPORT_CONTACT.email && !SUPPORT_CONTACT.phoneDisplay && (
                  <li className="text-xs text-[#F8F5EE]/75 leading-relaxed">
                    Need help with an event, QR pass, or account? Request a callback or message our
                    team anytime.
                  </li>
                )}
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
                    Support Form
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
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleCloseCallback();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261A]/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg max-h-[92vh] rounded-3xl border border-[#123524]/12 bg-white shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between bg-[#123524] text-[#F8F5EE] shrink-0">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#B5F261]" aria-hidden="true" />
                <h2 id="support-callback-title" className="font-display text-lg font-bold">
                  Request a Callback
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

            {submittedSummary ? (
              <div className="p-6 sm:p-7 space-y-5 overflow-y-auto">
                <div
                  role="status"
                  className="p-4 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-start gap-3"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1 text-sm">
                    <p className="font-bold">Support Request Confirmed</p>
                    <p className="text-xs sm:text-sm text-[#123524]/85">
                      {submittedSummary.confirmationText}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#123524]/65">Name</span>
                    <span className="font-semibold text-[#123524]">{submittedSummary.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#123524]/65">Mobile</span>
                    <span className="font-semibold text-[#123524] tabular-nums">
                      {submittedSummary.phone}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#123524]/65">Email</span>
                    <span className="font-semibold text-[#123524] truncate">
                      {submittedSummary.email}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#123524]/65">Preferred Time</span>
                    <span className="font-semibold text-[#123524]">
                      {PREFERRED_TIME_LABELS[submittedSummary.preferredTime] ||
                        submittedSummary.preferredTime}
                    </span>
                  </div>
                  {submittedSummary.topic && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#123524]/65">Topic</span>
                      <span className="font-semibold text-[#123524]">
                        {submittedSummary.topic}
                      </span>
                    </div>
                  )}
                  {submittedSummary.id && (
                    <div className="flex justify-between gap-2 pt-1 border-t border-[#123524]/10">
                      <span className="text-[#123524]/65">Reference ID</span>
                      <span className="font-mono text-[#123524]">{submittedSummary.id}</span>
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={handleCloseCallback}
                  className="w-full"
                >
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={handleCallbackSubmit} noValidate className="p-6 sm:p-7 overflow-y-auto">
                <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
                  <p className="text-xs sm:text-sm text-[#123524]/75">
                    Questions about a booking, organizer pass, QR check-in, or account access? Leave
                    your 10-digit Indian mobile number and preferred window.
                  </p>

                {/* Hidden spam honeypot field */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={formData.website}
                  onChange={(e) => handleFieldChange('website', e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

                {submitError && (
                  <div
                    role="alert"
                    className={`p-3.5 rounded-2xl text-xs font-semibold flex items-start gap-2 ${
                      isDuplicateError
                        ? 'bg-[#FDE69A] text-[#123524]'
                        : 'bg-[#FEE2E2] text-[#991B1B]'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#123524]">Full Name *</span>
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={formData.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    onBlur={() => handleFieldBlur('name')}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="Enter your full name"
                    className={`rounded-2xl border bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:ring-2 focus:outline-none ${
                      fieldErrors.name
                        ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                        : 'border-[#123524]/15 focus:border-[#123524] focus:ring-[#123524]'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                      {fieldErrors.name}
                    </p>
                  )}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#123524]">Email *</span>
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={150}
                      value={formData.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      onBlur={() => handleFieldBlur('email')}
                      aria-invalid={Boolean(fieldErrors.email)}
                      placeholder="Enter your email address"
                      className={`rounded-2xl border bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:ring-2 focus:outline-none ${
                        fieldErrors.email
                          ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                          : 'border-[#123524]/15 focus:border-[#123524] focus:ring-[#123524]'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                        {fieldErrors.email}
                      </p>
                    )}
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#123524]">
                      Mobile Number (10 digits) *
                    </span>
                    <input
                      type="tel"
                      autoComplete="tel"
                      required
                      maxLength={16}
                      value={formData.phone}
                      onChange={(e) => handleFieldChange('phone', e.target.value)}
                      onBlur={() => handleFieldBlur('phone')}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      placeholder="e.g., 9876543210"
                      className={`rounded-2xl border bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:ring-2 focus:outline-none ${
                        fieldErrors.phone
                          ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                          : 'border-[#123524]/15 focus:border-[#123524] focus:ring-[#123524]'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#123524]">Preferred Window</span>
                  <select
                    value={formData.preferredTime}
                    onChange={(e) => handleFieldChange('preferredTime', e.target.value)}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                  >
                    <option value="anytime">Anytime (Business Hours)</option>
                    <option value="morning">Morning (9 AM – 12 PM)</option>
                    <option value="afternoon">Afternoon (12 PM – 5 PM)</option>
                    <option value="evening">Evening (5 PM – 8 PM)</option>
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#123524]">
                    Topic (Optional)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORT_TOPICS.map((topic) => {
                      const active = formData.topic === topic;
                      return (
                        <button
                          key={topic}
                          type="button"
                          onClick={() =>
                            handleFieldChange('topic', active ? '' : topic)
                          }
                          className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#123524] text-[#F8F5EE] border-[#123524]'
                              : 'bg-[#F8F5EE] text-[#123524] border-[#123524]/15 hover:bg-[#C6E9D1]/50'
                          }`}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#123524]">How can we help? *</span>
                    <span className="text-[11px] text-[#123524]/55">
                      {formData.message.trim().length}/500 (min 15)
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    minLength={15}
                    maxLength={500}
                    value={formData.message}
                    onChange={(e) => handleFieldChange('message', e.target.value)}
                    onBlur={() => handleFieldBlur('message')}
                    aria-invalid={Boolean(fieldErrors.message)}
                    placeholder="Briefly describe your booking, payment, or account question..."
                    className={`rounded-2xl border bg-[#F8F5EE] px-4 py-2.5 text-sm text-[#123524] focus:ring-2 focus:outline-none ${
                      fieldErrors.message
                        ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20'
                        : 'border-[#123524]/15 focus:border-[#123524] focus:ring-[#123524]/15'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                      {fieldErrors.message}
                    </p>
                  )}
                </label>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Link
                    href="/faqs"
                    onClick={handleCloseCallback}
                    className="text-xs font-semibold text-[#123524]/75 hover:text-[#123524] underline underline-offset-4"
                  >
                    Browse FAQs
                  </Link>
                  <div className="flex items-center gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      disabled={submitting}
                      onClick={handleCloseCallback}
                    >
                      Close
                    </Button>
                    <Button type="submit" variant="lime" size="md" loading={submitting}>
                      {submitting ? 'Submitting Request...' : 'Submit Support Request'}
                    </Button>
                  </div>
                </div>
                </fieldset>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default Footer;
