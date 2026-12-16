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
import StatusBadge from '../../../components/admin/StatusBadge.js';
import { formatDateTime } from '../../../utils/formatters.js';

const CATEGORY_CHOICES = EVENT_CATEGORIES.filter((c) => c !== 'All');

function BecomeOrganizerContent() {
  const { user, refreshUser } = useAuth();
  const userRoleRef = useRef(user?.role);
  userRoleRef.current = user?.role;

  const [applications, setApplications] = useState([]);
  const [latestApplication, setLatestApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showReapplyForm, setShowReapplyForm] = useState(true);

  const [formData, setFormData] = useState({
    organizationName: '',
    hostingCity: user?.city || '',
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
      hostingCity: prev.hostingCity || user?.city || '',
      contactEmail: prev.contactEmail || user?.email || '',
    }));
  }, [user]);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizerApplicationService.getMyApplications({ limit: 20 });
      const data = res?.data;
      setApplications(data?.applications || []);
      setLatestApplication(data?.latestApplication || null);

      if (data?.latestApplication?.status === 'approved' && userRoleRef.current === 'user') {
        await refreshUser();
      }
    } catch (err) {
      setError(err.message || 'Could not load your organizer application status.');
    } finally {
      setLoading(false);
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
    setSubmitting(true);
    setError('');
    setSuccessMessage('');

    try {
      await organizerApplicationService.submitApplication(formData);
      setSuccessMessage('Your organizer application has been submitted and is pending admin review.');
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
      const firstValidation = err?.errors?.[0]?.message;
      setError(firstValidation || err.message || 'Failed to submit organizer application.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyOrganizer = user?.role === 'organizer' || user?.role === 'admin';
  const hasPending = latestApplication?.status === 'pending';

  if (loading) {
    return <LoadingState message="Loading organizer application status..." />;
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
          className="bg-white border border-[#123524]/12 rounded-[32px] p-7 sm:p-10 space-y-4"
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
            <div>
              <span className="text-[#123524]/60">Contact Email: </span>
              <span className="font-bold text-[#123524]">{latestApplication.contactEmail}</span>
            </div>
            <div>
              <span className="text-[#123524]/60">Categories: </span>
              <span className="font-bold text-[#123524]">
                {latestApplication.hobbyCategories?.join(', ') || 'General'}
              </span>
            </div>
          </div>
        </section>
      ) : latestApplication?.status === 'rejected' ? (
        <section
          role="alert"
          className="bg-white border border-[#BA1A1A]/35 rounded-[32px] p-7 sm:p-10 space-y-4"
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

      {!isAlreadyOrganizer && !hasPending && showReapplyForm && (
        <section className="bg-white border border-[#123524]/12 rounded-[32px] p-7 sm:p-10 space-y-6">
          <div className="p-4 rounded-2xl bg-[#F8F5EE] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AvatarPhoto
                src={user?.profilePicture}
                name={user?.fullName || 'Member'}
                sizeClass="w-10 h-10 text-xs"
                fallbackBgClass="bg-[#123524] text-[#B5F261]"
              />
              <div>
                <p className="font-display text-sm font-bold text-[#123524]">
                  Applicant: {user?.fullName || 'Member'}
                </p>
                <p className="text-xs text-[#123524]/65">
                  Verified Member · {user?.city || 'VibeMeet'}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold">
              Member Verified
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Organization or Host Name *
              </span>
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
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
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
                placeholder="Mumbai"
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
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
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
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
                placeholder="+91 98765 43210"
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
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
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <div className="md:col-span-2 space-y-2">
              <span className="text-xs font-semibold text-[#123524]">
                Hobby Categories (up to 10)
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_CHOICES.map((cat) => {
                  const selected = formData.hobbyCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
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
              <span className="text-xs font-semibold text-[#123524]">
                Hosting Experience * (20–1500 chars)
              </span>
              <textarea
                rows={3}
                required
                minLength={20}
                maxLength={1500}
                value={formData.experience}
                onChange={(e) => setFormData((prev) => ({ ...prev, experience: e.target.value }))}
                placeholder="Describe past group activities, safety practices, or community events you have organized..."
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#123524]">
                Why VibeMeet? * (20–1500 chars)
              </span>
              <textarea
                rows={3}
                required
                minLength={20}
                maxLength={1500}
                value={formData.reason}
                onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="What kind of welcoming, activity-first meetups do you want to host?"
                className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <div className="md:col-span-2 flex items-center justify-end gap-3 pt-4 border-t border-[#123524]/10">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-full border border-[#123524]/20 text-xs font-semibold text-[#123524]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Application History */}
      <section className="bg-white border border-[#123524]/12 rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#123524]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#123524]">
            Application History ({applications.length})
          </h2>
        </div>

        {applications.length === 0 ? (
          <p className="text-sm text-[#123524]/65">
            You have not submitted any organizer applications yet.
          </p>
        ) : (
          <div className="divide-y divide-[#123524]/10">
            {applications.map((app) => (
              <div key={app._id} className="py-4 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#123524]">
                      {app.organizationName}
                    </span>
                    <StatusBadge value={app.status} />
                  </div>
                  <span className="text-xs text-[#123524]/60">{formatDateTime(app.createdAt)}</span>
                </div>
                <p className="text-xs text-[#123524]/70">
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
