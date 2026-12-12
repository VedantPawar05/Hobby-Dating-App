'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  History,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import organizerApplicationService from '../../../services/organizer-application.service.js';
import { EVENT_CATEGORIES } from '../../../constants/categories.js';
import BackButton from '../../../components/common/BackButton.js';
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

  const initials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('')
    : 'VM';

  if (loading) {
    return <LoadingState message="Loading organizer application status..." />;
  }

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-5 sm:gap-6 pb-12">
      <BackButton fallbackHref="/dashboard" label="Back to My Hub" />

      <div>
        <span className="px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
          VibeMeet Host Program
        </span>
        <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text mt-2">
          Become an Event Organizer
        </h1>
        <p className="text-body-sm sm:text-body-md text-light-on-surface-variant mt-1">
          Host safe, activity-first meetups in your city. All organizer applications are reviewed
          by VibeMeet moderators.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-lg bg-primary-95 border border-emerald-primary text-deep-emerald text-body-md flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-light-error-container border border-light-error text-light-on-error-container text-body-md flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Approved Organizer Banner matching app-approved */}
      {isAlreadyOrganizer ? (
        <section className="bg-light-surface-container border border-emerald-primary rounded-xl p-6 sm:p-8 flex flex-col gap-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald border border-emerald-primary font-label text-label-sm">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Approved Organizer</span>
            </span>
            {latestApplication?.reviewedAt && (
              <span className="text-body-sm text-light-on-surface-variant">
                Approved {formatDateTime(latestApplication.reviewedAt)}
              </span>
            )}
          </div>
          <h2 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
            You Are Approved to Host!
          </h2>
          <p className="text-body-md text-light-on-surface-variant">
            Your Organizer Studio is now unlocked ({user?.role}). Note that every newly created
            event enters admin moderation before appearing publicly.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/organizer"
              className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors"
            >
              Open Organizer Studio
            </Link>
          </div>
        </section>
      ) : hasPending ? (
        /* Pending Banner matching app-pending */
        <section
          role="status"
          className="bg-light-surface-container border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm">
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>Pending Admin Review</span>
            </span>
            <span className="text-body-sm text-light-on-surface-variant">
              Submitted {formatDateTime(latestApplication.createdAt)}
            </span>
          </div>
          <h2 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
            Application Under Review
          </h2>
          <p className="text-body-md text-light-on-surface-variant">
            Our trust and safety team is reviewing your organizer application for{' '}
            <strong className="text-charcoal-text">{latestApplication.organizationName}</strong> (
            {latestApplication.hostingCity}). You will receive a notification once a decision is
            made.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
            <div>
              <span className="text-light-on-surface-variant">Contact Email: </span>
              <span className="font-medium text-charcoal-text">
                {latestApplication.contactEmail}
              </span>
            </div>
            <div>
              <span className="text-light-on-surface-variant">Categories: </span>
              <span className="font-medium text-charcoal-text">
                {latestApplication.hobbyCategories?.join(', ') || 'General'}
              </span>
            </div>
          </div>
        </section>
      ) : latestApplication?.status === 'rejected' ? (
        /* Rejected Alert matching app-rejected */
        <section
          role="alert"
          className="bg-light-surface-container border border-light-error rounded-xl p-6 sm:p-8 flex flex-col gap-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
              <XCircle className="w-4 h-4" aria-hidden="true" />
              <span>Application Not Approved</span>
            </span>
            {latestApplication.reviewedAt && (
              <span className="text-body-sm text-light-on-surface-variant">
                Reviewed {formatDateTime(latestApplication.reviewedAt)}
              </span>
            )}
          </div>
          <h2 className="font-headline text-headline-sm sm:text-headline-md text-charcoal-text">
            Additional Details Needed
          </h2>
          <div className="p-4 rounded-lg bg-light-error-container text-light-on-error-container text-body-md">
            <strong>Moderator Note:</strong>{' '}
            {latestApplication.rejectionReason || 'Please provide additional details before reapplying.'}
          </div>
          {!showReapplyForm && (
            <div>
              <button
                type="button"
                onClick={() => setShowReapplyForm(true)}
                className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Update &amp; Reapply
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* Application Form Card matching app-form */}
      {!isAlreadyOrganizer && !hasPending && showReapplyForm && (
        <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-6 shadow-sm flex flex-col gap-5">
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {user?.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={user.fullName}
                  className="w-10 h-10 rounded-full object-cover border border-emerald-primary shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-sage-secondary text-deep-emerald border border-emerald-primary flex items-center justify-center font-bold shrink-0">
                  {initials}
                </div>
              )}
              <div>
                <p className="font-title text-title-md text-charcoal-text">
                  Applicant: {user?.fullName || 'Member'}
                </p>
                <p className="text-body-sm text-light-on-surface-variant">
                  Verified Member · {user?.city || 'VibeMeet'}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
              Member Verified
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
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
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Hosting City *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={formData.hostingCity}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, hostingCity: e.target.value }))
                }
                placeholder="Mumbai"
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Contact Email *</span>
              <input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, contactEmail: e.target.value }))
                }
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">Contact Phone *</span>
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
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Website or Social Profile (Optional)
              </span>
              <input
                type="url"
                value={formData.websiteOrSocial}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, websiteOrSocial: e.target.value }))
                }
                placeholder="https://instagram.com/yourclub"
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <div className="md:col-span-2 flex flex-col gap-2">
              <span className="font-label text-label-md text-charcoal-text">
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
                      className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                        selected
                          ? 'bg-sage-secondary text-deep-emerald border border-emerald-primary'
                          : 'bg-light-surface text-light-on-surface-variant border border-light-outline-variant hover:border-emerald-primary'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
                Hosting Experience * (20–1500 chars)
              </span>
              <textarea
                rows={3}
                required
                minLength={20}
                maxLength={1500}
                value={formData.experience}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, experience: e.target.value }))
                }
                placeholder="Describe past group activities, safety practices, or community events you have organized..."
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-charcoal-text">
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
                className="rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
              />
            </label>

            <div className="md:col-span-2 flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
              <Link
                href="/dashboard"
                className="px-4 py-2.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-lg transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Preserved Application History */}
      <section className="bg-light-surface-container border border-light-outline-variant rounded-xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-primary" aria-hidden="true" />
          <h2 className="font-title text-title-md text-charcoal-text">
            Application History ({applications.length})
          </h2>
        </div>

        {applications.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant">
            You have not submitted any organizer applications yet.
          </p>
        ) : (
          <div className="divide-y divide-light-outline-variant">
            {applications.map((app) => (
              <div key={app._id} className="py-3.5 flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-charcoal-text">
                      {app.organizationName}
                    </span>
                    <StatusBadge value={app.status} />
                  </div>
                  <span className="text-body-sm text-light-on-surface-variant">
                    {formatDateTime(app.createdAt)}
                  </span>
                </div>
                <p className="text-body-sm text-light-on-surface-variant">
                  City: {app.hostingCity} · Contact: {app.contactEmail}
                </p>
                {app.reviewedAt && (
                  <p className="text-body-sm text-light-on-surface-variant">
                    Reviewed on {formatDateTime(app.reviewedAt)}
                    {app.reviewedBy?.fullName ? ` by ${app.reviewedBy.fullName}` : ''}
                  </p>
                )}
                {app.status === 'rejected' && app.rejectionReason && (
                  <p className="text-body-sm text-light-on-error-container bg-light-error-container border border-light-error/30 rounded-md px-3 py-1.5 mt-1">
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
