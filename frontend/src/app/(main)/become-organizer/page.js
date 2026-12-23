'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, XCircle, AlertCircle, History } from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import organizerApplicationService from '../../../services/organizer-application.service.js';
import { EVENT_CATEGORIES } from '../../../constants/categories.js';
import BackButton from '../../../components/common/BackButton.js';
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import { extractApiFieldErrors } from '../../../utils/authValidation.js';
import { formatDateTime } from '../../../utils/formatters.js';
import { normalizeCityDisplay } from '../../../utils/city.js';

const CATEGORY_CHOICES = EVENT_CATEGORIES.filter((c) => c !== 'All');

function BecomeOrganizerContent() {
  const { user, refreshUser } = useAuth();
  const userRoleRef = useRef(user?.role);
  userRoleRef.current = user?.role;
  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [applications, setApplications] = useState([]);
  const [latestApplication, setLatestApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showReapplyForm, setShowReapplyForm] = useState(false);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    organizationName: '',
    hostingCity: normalizeCityDisplay(user?.city) || '',
    hobbyCategories: [],
    experience: '',
    reason: '',
    contactEmail: user?.email || '',
    contactPhone: '',
    websiteOrSocial: '',
  });

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      hostingCity: prev.hostingCity || normalizeCityDisplay(user?.city) || '',
      contactEmail: prev.contactEmail || user?.email || '',
    }));
  }, [user]);

  const fetchApplications = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setLoadError('');
    try {
      const res = await organizerApplicationService.getMyApplications({ limit: 20 });
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      const data = res?.data;
      setApplications(data?.applications || []);
      setLatestApplication(data?.latestApplication || null);

      if (data?.latestApplication?.status === 'approved' && userRoleRef.current === 'user') {
        await refreshUser();
      }
    } catch (err) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      setLoadError(err?.message || 'Could not load your host application status.');
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [refreshUser]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const toggleCategory = (category) => {
    setFormData((prev) => {
      const exists = prev.hobbyCategories.includes(category);
      if (exists) {
        return {
          ...prev,
          hobbyCategories: prev.hobbyCategories.filter((c) => c !== category),
        };
      }
      if (prev.hobbyCategories.length >= 10) return prev;
      return {
        ...prev,
        hobbyCategories: [...prev.hobbyCategories, category],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    setSuccessMessage('');

    try {
      await organizerApplicationService.submitApplication({
        ...formData,
        organizationName: formData.organizationName.trim(),
        hostingCity: normalizeCityDisplay(formData.hostingCity),
        experience: formData.experience.trim(),
        reason: formData.reason.trim(),
        contactEmail: formData.contactEmail.trim().toLowerCase(),
        contactPhone: formData.contactPhone.trim(),
        websiteOrSocial: formData.websiteOrSocial.trim(),
      });
      setSuccessMessage('Your host application has been submitted and is pending moderator review.');
      setShowReapplyForm(false);
      setFormData((prev) => ({
        ...prev,
        organizationName: '',
        hobbyCategories: [],
        experience: '',
        reason: '',
        websiteOrSocial: '',
      }));
      await fetchApplications();
    } catch (err) {
      const parsed = extractApiFieldErrors(err, 'Failed to submit host application.');
      setError(parsed.bannerMessage);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const isAlreadyOrganizer = user?.role === 'organizer' || user?.role === 'admin';
  const hasPending = latestApplication?.status === 'pending';
  const isRejected = latestApplication?.status === 'rejected';
  const showApplicationForm = !isAlreadyOrganizer && !hasPending && (!isRejected || showReapplyForm);

  if (loading) {
    return <LoadingState message="Loading host application status..." />;
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <BackButton fallbackHref="/dashboard" label="Back to My Hub" />
        <ErrorState
          title="Could not load host application status"
          message={loadError}
          onRetry={fetchApplications}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <BackButton fallbackHref="/dashboard" label="Back to My Hub" />

      <div className="space-y-2">
        <span className="inline-block px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
          VibeMeet Host Program
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#123524]">
          Become an Event Organizer
        </h1>
        <p className="text-sm sm:text-base text-[#123524]/75">
          Host safe, activity-first meetups in your city. All organizer applications are reviewed by
          VibeMeet moderators.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-[#C6E9D1] text-[#123524] text-sm font-semibold flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-semibold flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isAlreadyOrganizer ? (
        <section className="bg-[#123524] text-[#F8F5EE] rounded-[32px] p-7 sm:p-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Approved Organizer</span>
            </span>
            {latestApplication?.reviewedAt && (
              <span className="text-xs text-[#F8F5EE]/70">
                Approved {formatDateTime(latestApplication.reviewedAt)}
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
            You Are Approved to Host!
          </h2>
          <p className="text-sm text-[#F8F5EE]/80">
            Your Organizer Studio is unlocked ({user?.role}). Newly created events enter admin
            moderation before going live.
          </p>
          <div className="pt-2">
            <Link
              href="/organizer"
              className="inline-block px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold transition-colors"
            >
              Open Organizer Studio
            </Link>
          </div>
        </section>
      ) : hasPending ? (
        <section
          role="status"
          className="bg-white border border-[#123524]/12 rounded-3xl sm:rounded-[32px] p-5 sm:p-8 lg:p-10 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold">
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>Pending Admin Review</span>
            </span>
            <span className="text-xs text-[#123524]/60">
              Submitted {formatDateTime(latestApplication.createdAt)}
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#123524]">
            Application Under Review
          </h2>
          <p className="text-sm text-[#123524]/80">
            Our trust and safety team is reviewing your organizer application for{' '}
            <strong className="text-[#123524]">{latestApplication.organizationName}</strong> (
            {latestApplication.hostingCity}). You will receive a notification once reviewed.
          </p>
          <div className="p-4 rounded-2xl bg-[#F8F5EE] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="min-w-0">
              <span className="text-[#123524]/60">Contact Email: </span>
              <span className="font-bold text-[#123524] break-all">
                {latestApplication.contactEmail}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-[#123524]/60">Categories: </span>
              <span className="font-bold text-[#123524]">
                {latestApplication.hobbyCategories?.join(', ') || 'General'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/notifications"
              className="px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-semibold hover:bg-[#1C4D35] transition-colors"
            >
              View Alerts
            </Link>
            <Link
              href="/events"
              className="px-4 py-2 rounded-full border border-[#123524]/20 text-[#123524] text-xs font-semibold hover:bg-[#F8F5EE] transition-colors"
            >
              Explore Events Meanwhile
            </Link>
          </div>
        </section>
      ) : latestApplication?.status === 'rejected' ? (
        <section
          role="alert"
          className="bg-white border border-[#BA1A1A]/35 rounded-3xl sm:rounded-[32px] p-5 sm:p-8 lg:p-10 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold">
              <XCircle className="w-4 h-4" aria-hidden="true" />
              <span>Application Not Approved</span>
            </span>
            {latestApplication.reviewedAt && (
              <span className="text-xs text-[#123524]/60">
                Reviewed {formatDateTime(latestApplication.reviewedAt)}
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl font-bold text-[#123524]">Additional Details Needed</h2>
          <div className="p-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm">
            <strong>Moderator Note:</strong>{' '}
            {latestApplication.rejectionReason ||
              'Please provide additional details before reapplying.'}
          </div>
          {!showReapplyForm && (
            <button
              type="button"
              onClick={() => setShowReapplyForm(true)}
              className="px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold cursor-pointer"
            >
              Update &amp; Reapply
            </button>
          )}
        </section>
      ) : null}

      {showApplicationForm && (
        <section className="bg-white border border-[#123524]/12 rounded-3xl sm:rounded-[32px] p-5 sm:p-8 lg:p-10 space-y-6">
          <div className="p-4 rounded-2xl bg-[#F8F5EE] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <AvatarPhoto
                src={user?.profilePicture}
                name={user?.fullName || 'Member'}
                sizeClass="w-10 h-10 text-xs shrink-0"
                fallbackBgClass="bg-[#123524] text-[#B5F261]"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#123524] truncate">
                  Applicant: {user?.fullName || 'Member'}
                </p>
                <p className="text-xs text-[#123524]/65 truncate">
                  {user?.city
                    ? `Verified Member · ${normalizeCityDisplay(user.city)}`
                    : 'Verified Member'}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold shrink-0">
              Member Verified
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <label className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#123524]">
                  Organization or Host Name *
                </span>
                <span className="text-[11px] text-[#123524]/55 tabular-nums shrink-0">
                  {formData.organizationName.length}/120
                </span>
              </div>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={formData.organizationName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, organizationName: e.target.value }))
                }
                placeholder="e.g., Cubbon Park Dawn Runners"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              <span className="text-[11px] text-[#123524]/60">
                Club name or your public host identity (2–120 characters).
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Hosting City *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={formData.hostingCity}
                onChange={(e) => setFormData((prev) => ({ ...prev, hostingCity: e.target.value }))}
                placeholder="e.g., Bengaluru, Pune, Mumbai"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              <span className="text-[11px] text-[#123524]/60">
                Primary city where you plan to organize meetups.
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Contact Email *</span>
              <input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, contactEmail: e.target.value }))
                }
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              <span className="text-[11px] text-[#123524]/60">
                Used by moderators for application updates.
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">Contact Phone *</span>
              <input
                type="tel"
                required
                minLength={7}
                maxLength={30}
                value={formData.contactPhone}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, contactPhone: e.target.value }))
                }
                placeholder="e.g., +91 98765 43210"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              <span className="text-[11px] text-[#123524]/60">
                Active mobile number for host verification if needed.
              </span>
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Website or Social Profile (Optional)
              </span>
              <input
                type="url"
                value={formData.websiteOrSocial}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, websiteOrSocial: e.target.value }))
                }
                placeholder="https://instagram.com/yourclub"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
              <span className="text-[11px] text-[#123524]/60">
                Optional link to your club page, Instagram, or Strava group.
              </span>
            </label>

            <div className="md:col-span-2 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#123524]">
                  Hobby Categories (Optional, up to 10)
                </span>
                <span className="text-[11px] text-[#123524]/55 tabular-nums shrink-0">
                  {formData.hobbyCategories.length}/10 selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_CHOICES.map((cat) => {
                  const selected = formData.hobbyCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#123524] text-[#F8F5EE]'
                          : 'bg-[#F8F5EE] text-[#123524] border border-[#123524]/12 hover:bg-[#C6E9D1]/60'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#123524]">
                  Hosting Experience *
                </span>
                <span className="text-[11px] text-[#123524]/55 tabular-nums shrink-0">
                  {formData.experience.trim().length}/1500 (min 20)
                </span>
              </div>
              <textarea
                rows={3}
                required
                minLength={20}
                maxLength={1500}
                value={formData.experience}
                onChange={(e) => setFormData((prev) => ({ ...prev, experience: e.target.value }))}
                placeholder="Describe past group activities, safety practices, or community events you have organized..."
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#123524]">
                  Why VibeMeet? *
                </span>
                <span className="text-[11px] text-[#123524]/55 tabular-nums shrink-0">
                  {formData.reason.trim().length}/1500 (min 20)
                </span>
              </div>
              <textarea
                rows={3}
                required
                minLength={20}
                maxLength={1500}
                value={formData.reason}
                onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="What kind of welcoming, activity-first meetups do you want to host?"
                className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <div className="md:col-span-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 border-t border-[#123524]/10">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto px-6 py-3 rounded-full border border-[#123524]/20 text-sm font-semibold text-[#123524] hover:bg-[#F8F5EE] text-center transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 text-center"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Application History */}
      <section className="bg-white border border-[#123524]/12 rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#123524]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#123524]">
            Application History ({applications.length})
          </h2>
        </div>

        {applications.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-5 text-sm text-[#123524]/70">
            No host applications submitted yet. Complete the form above when you are ready to apply.
          </div>
        ) : (
          <div className="divide-y divide-[#123524]/10">
            {applications.map((app) => (
              <div key={app._id} className="py-4 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-display text-sm font-bold text-[#123524] break-words">
                      {app.organizationName}
                    </span>
                    <StatusBadge value={app.status} />
                  </div>
                  <span className="text-xs text-[#123524]/60 shrink-0">
                    {formatDateTime(app.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-[#123524]/70 break-words">
                  City: {app.hostingCity} · Contact: {app.contactEmail}
                </p>
                {app.reviewedAt && (
                  <p className="text-xs text-[#123524]/65">
                    Reviewed on {formatDateTime(app.reviewedAt)}
                    {app.reviewedBy?.fullName ? ` by ${app.reviewedBy.fullName}` : ''}
                  </p>
                )}
                {app.status === 'rejected' && app.rejectionReason && (
                  <p className="text-xs text-[#991B1B] bg-[#FEE2E2] rounded-xl px-3 py-2 mt-1">
                    Rejection reason: {app.rejectionReason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function BecomeOrganizerPage() {
  return (
    <ProtectedRoute>
      <BecomeOrganizerContent />
    </ProtectedRoute>
  );
}
