'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext.js';
import { SUPPORT_CONTACT } from '../../../constants/support.js';
import supportService from '../../../services/support.service.js';
import BackButton from '../../../components/common/BackButton.js';
import Button from '../../../components/common/Button.js';
import { AlertCircle, CheckCircle2, Mail, Phone, ShieldCheck } from 'lucide-react';

export default function ContactPage() {
  const { user, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    preferredTime: 'anytime',
    message: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [isAuthenticated, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const message = formData.message.trim();

    if (name.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[+\d\s().-]{7,25}$/.test(phone) || phone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    if (message.length < 5) {
      setError('Please share a brief note about how we can help.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await supportService.requestCallback({
        name,
        email,
        phone,
        preferredTime: formData.preferredTime,
        message,
        website: formData.website,
      });
      setSuccess(
        res?.message || 'Callback request received! Our support team will reach out shortly.'
      );
      setFormData((prev) => ({ ...prev, phone: '', message: '', website: '' }));
    } catch (err) {
      setError(err?.errors?.[0]?.message || err?.message || 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-6 space-y-8 pb-12">
      <div className="space-y-3">
        <BackButton fallbackHref="/" label="Back to Home" />
        <div className="pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">Get In Touch</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#123524] mt-0.5">
            Contact Customer Support
          </h1>
          <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
            Questions about a booking, organizer pass, QR check-in, or account access? Reach out
            anytime.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-[28px] border border-[#123524]/12 p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#123524]">Request a Callback</h2>

          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={formData.website}
            onChange={(e) => setFormData((p) => ({ ...p, website: e.target.value }))}
            className="hidden"
            aria-hidden="true"
          />

          {success && (
            <div
              role="status"
              className="p-4 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm font-semibold flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-semibold flex items-start gap-2"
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
                required
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                placeholder="Your name"
                className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Email *</span>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                placeholder="you@example.com"
                className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Phone Number *</span>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Preferred Window</span>
              <select
                value={formData.preferredTime}
                onChange={(e) => setFormData((p) => ({ ...p, preferredTime: e.target.value }))}
                className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              >
                <option value="anytime">Anytime (Business Hours)</option>
                <option value="morning">Morning (9 AM – 12 PM)</option>
                <option value="afternoon">Afternoon (12 PM – 5 PM)</option>
                <option value="evening">Evening (5 PM – 8 PM)</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#123524]">Message *</span>
            <textarea
              rows={4}
              required
              maxLength={500}
              value={formData.message}
              onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
              placeholder="Tell us what event, booking, or account issue you need assistance with..."
              className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/15 px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
          </label>

          <Button type="submit" variant="lime" size="lg" loading={submitting} className="w-full">
            Submit Support Request
          </Button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[28px] bg-[#123524] text-[#F8F5EE] p-7 space-y-5">
            <h2 className="font-display text-xl font-bold">Direct Support Channels</h2>
            <div className="space-y-4 text-sm">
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
            </div>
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
