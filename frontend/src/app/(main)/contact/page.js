'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext.js';
import {
  SUPPORT_CONTACT,
  SUPPORT_TOPICS,
  normalizeIndianPhone,
  validateSupportCallbackField,
  validateSupportCallbackForm,
  buildSubmittedCallbackSummary,
  parseSupportCallbackError,
} from '../../../constants/support.js';
import supportService from '../../../services/support.service.js';
import { warmUpBackend } from '../../../services/api.js';
import BackButton from '../../../components/common/BackButton.js';
import Button from '../../../components/common/Button.js';
import { AlertCircle, CheckCircle2, Mail, Phone, ShieldCheck, PhoneCall } from 'lucide-react';

const PREFERRED_TIME_LABELS = {
  anytime: 'Anytime (Business Hours)',
  morning: 'Morning (9 AM – 12 PM)',
  afternoon: 'Afternoon (12 PM – 5 PM)',
  evening: 'Evening (5 PM – 8 PM)',
};

export default function ContactPage() {
  const { user, isAuthenticated } = useAuth();
  const submittingRef = useRef(false);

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
  const [error, setError] = useState('');
  const [isDuplicateError, setIsDuplicateError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submittedSummary, setSubmittedSummary] = useState(null);

  useEffect(() => {
    warmUpBackend();
  }, []);

  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [isAuthenticated, user]);

  const handleFieldChange = (field, value) => {
    setFormData((p) => ({ ...p, [field]: value }));
    if (error) {
      setError('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    setError('');
    setIsDuplicateError(false);

    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const message = formData.message.trim();

    const { errors, isValid } = validateSupportCallbackForm({
      ...formData,
      name,
      email,
      phone,
      message,
    });
    setFieldErrors(errors);
    if (!isValid) {
      setError('Please review the highlighted fields below before submitting.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const canonicalPhone = `+91 ${normalizeIndianPhone(phone)}`;
      const res = await supportService.requestCallback({
        name,
        email,
        phone: canonicalPhone,
        preferredTime: formData.preferredTime,
        ...(formData.topic ? { topic: formData.topic } : {}),
        message,
        website: formData.website,
      });

      const created = res?.data?.callbackRequest;
      if (!res?.success || !created) {
        throw new Error(res?.message || 'Unable to submit support request right now. Please try again.');
      }

      setSubmittedSummary(
        buildSubmittedCallbackSummary(res, {
          name,
          email,
          phone: canonicalPhone,
          preferredTime: formData.preferredTime,
          topic: formData.topic,
        })
      );
      setFieldErrors({});
      setFormData((prev) => ({
        ...prev,
        phone: '',
        preferredTime: 'anytime',
        topic: '',
        message: '',
        website: '',
      }));
    } catch (err) {
      const parsed = parseSupportCallbackError(err);
      setIsDuplicateError(parsed.isDuplicate);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
      }
      setError(parsed.bannerMessage);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-6 space-y-6 pb-8">
      <div className="space-y-3">
        <BackButton fallbackHref="/" label="Back to Home" />
        <div className="pt-1">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#123524]">
            Contact Customer Support
          </h1>
          <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
            Questions about a booking, organizer pass, QR check-in, or account access? Reach out
            anytime.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {submittedSummary ? (
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#123524]/12 p-6 sm:p-8 space-y-5">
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

            <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-5 space-y-2.5 text-xs sm:text-sm">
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
                  <span className="font-semibold text-[#123524]">{submittedSummary.topic}</span>
                </div>
              )}
              {submittedSummary.id && (
                <div className="flex justify-between gap-2 pt-2 border-t border-[#123524]/10 text-xs">
                  <span className="text-[#123524]/65">Reference ID</span>
                  <span className="font-mono text-[#123524]">{submittedSummary.id}</span>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => setSubmittedSummary(null)}
              className="w-full"
            >
              Done
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 bg-white rounded-3xl border border-[#123524]/12 p-6 sm:p-8"
          >
            <fieldset disabled={submitting} className="space-y-4 border-0 p-0 m-0 min-w-0">
            <h2 className="font-display text-xl font-bold text-[#123524]">Request a Callback</h2>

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

            {error && (
              <div
                role="alert"
                className={`p-4 rounded-2xl text-sm font-semibold flex items-start gap-2 ${
                  isDuplicateError
                    ? 'bg-[#FDE69A] text-[#123524]'
                    : 'bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Full Name *</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={formData.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  onBlur={() => handleFieldBlur('name')}
                  aria-invalid={Boolean(fieldErrors.name)}
                  placeholder="Enter your full name"
                  className={`rounded-2xl bg-[#F8F5EE] border px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                    fieldErrors.name
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {fieldErrors.name && (
                  <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {fieldErrors.name}
                  </p>
                )}
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Email *</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  onBlur={() => handleFieldBlur('email')}
                  aria-invalid={Boolean(fieldErrors.email)}
                  placeholder="Enter your email address"
                  className={`rounded-2xl bg-[#F8F5EE] border px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {fieldErrors.email && (
                  <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {fieldErrors.email}
                  </p>
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  className={`rounded-2xl bg-[#F8F5EE] border px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                    fieldErrors.phone
                      ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                      : 'border-[#123524]/15 focus:ring-[#123524]'
                  }`}
                />
                {fieldErrors.phone && (
                  <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                    {fieldErrors.phone}
                  </p>
                )}
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#123524]">Preferred Window</span>
                <select
                  value={formData.preferredTime}
                  onChange={(e) => handleFieldChange('preferredTime', e.target.value)}
                  className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
                >
                  <option value="anytime">Anytime (Business Hours)</option>
                  <option value="morning">Morning (9 AM – 12 PM)</option>
                  <option value="afternoon">Afternoon (12 PM – 5 PM)</option>
                  <option value="evening">Evening (5 PM – 8 PM)</option>
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#123524]">Topic (Optional)</span>
              <div className="flex flex-wrap gap-2">
                {SUPPORT_TOPICS.map((topic) => {
                  const active = formData.topic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => handleFieldChange('topic', active ? '' : topic)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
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
                rows={4}
                required
                minLength={15}
                maxLength={500}
                value={formData.message}
                onChange={(e) => handleFieldChange('message', e.target.value)}
                onBlur={() => handleFieldBlur('message')}
                aria-invalid={Boolean(fieldErrors.message)}
                placeholder="Tell us what event, booking, or account issue you need assistance with..."
                className={`rounded-2xl bg-[#F8F5EE] border px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 ${
                  fieldErrors.message
                    ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
                    : 'border-[#123524]/15 focus:ring-[#123524]'
                }`}
              />
              {fieldErrors.message && (
                <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                  {fieldErrors.message}
                </p>
              )}
            </label>

            <Button type="submit" variant="lime" size="lg" loading={submitting} className="w-full">
              {submitting ? 'Submitting Request...' : 'Submit Support Request'}
            </Button>
            </fieldset>
          </form>
        )}

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-[#123524] text-[#F8F5EE] p-7 space-y-5">
            <h2 className="font-display text-xl font-bold">Support Channels</h2>
            {SUPPORT_CONTACT.email || SUPPORT_CONTACT.phoneDisplay ? (
              <div className="space-y-4 text-sm">
                {SUPPORT_CONTACT.email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-[#B5F261] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Community Support Email</p>
                      <a
                        href={SUPPORT_CONTACT.emailHref}
                        className="text-[#F8F5EE]/80 hover:underline break-all"
                      >
                        {SUPPORT_CONTACT.email}
                      </a>
                    </div>
                  </div>
                )}

                {SUPPORT_CONTACT.phoneDisplay && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-5 h-5 text-[#B5F261] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Support Helpline</p>
                      <a
                        href={SUPPORT_CONTACT.phoneHref}
                        className="text-[#F8F5EE]/80 hover:underline tabular-nums"
                      >
                        {SUPPORT_CONTACT.phoneDisplay}
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#F8F5EE]/85">
                <div className="flex items-start gap-3">
                  <PhoneCall className="w-5 h-5 text-[#B5F261] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Submit a callback request using the form and a VibeMeet support specialist will
                    call your 10-digit mobile number during your preferred window.
                  </p>
                </div>
                <Link
                  href="/faqs"
                  className="inline-block text-xs font-bold text-[#B5F261] hover:underline underline-offset-4"
                >
                  Browse Help Center &amp; FAQs →
                </Link>
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-[#F7BA89] p-7 space-y-2.5 text-[#123524]">
            <div className="flex items-center gap-2 font-display text-lg font-bold">
              <ShieldCheck className="w-5 h-5" />
              <span>Want to become a verified host?</span>
            </div>
            <p className="text-sm text-[#123524]/80">
              Submit your organizer application to host approved hobby activities in your city.
            </p>
            <Link
              href="/become-organizer"
              className="inline-block mt-1 px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold hover:bg-[#1C4D35]"
            >
              Apply to Host
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
