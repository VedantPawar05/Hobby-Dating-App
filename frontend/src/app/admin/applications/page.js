'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileCheck2,
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  AlertCircle,
} from 'lucide-react';
import adminService from '../../../services/admin.service.js';
import Card from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import { formatDateTime } from '../../../utils/formatters.js';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

export default function AdminOrganizerApplicationsPage() {
  const decisionLockRef = useRef(false);
  const [applications, setApplications] = useState([]);
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ status: 'pending', search: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [detailApp, setDetailApp] = useState(null);
  const [confirmState, setConfirmState] = useState({
    open: false,
    mode: null,
    application: null,
    submitting: false,
  });

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getOrganizerApplications({ ...filters, limit: 10 });
      setApplications(res?.data?.applications || []);
      if (res?.data?.statusCounts) {
        setStatusCounts(res.data.statusCounts);
      }
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      setError(err.message || 'Failed to load organizer applications.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const handleConfirmDecision = async (reason) => {
    const { mode, application } = confirmState;
    if (!application || decisionLockRef.current) return;

    decisionLockRef.current = true;
    setConfirmState((prev) => ({ ...prev, submitting: true }));
    setFeedback({ type: '', message: '' });

    try {
      if (mode === 'approve') {
        await adminService.approveOrganizerApplication(application._id, reason);
        setFeedback({
          type: 'success',
          message: `Approved "${application.organizationName}" — ${
            application.applicant?.fullName || 'User'
          } is now an Organizer.`,
        });
      } else {
        await adminService.rejectOrganizerApplication(application._id, reason);
        setFeedback({
          type: 'success',
          message: `Rejected organizer application for "${application.organizationName}".`,
        });
      }
      setConfirmState({ open: false, mode: null, application: null, submitting: false });
      if (detailApp?._id === application._id) {
        setDetailApp(null);
      }
      fetchApplications();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Action failed. Please try again.' });
      setConfirmState((prev) => ({ ...prev, submitting: false }));
    } finally {
      decisionLockRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
          Organizer Applications
        </h1>
        <p className="text-sm text-primary-30 mt-1">
          Review community host applications, approve organizers, or reject with written feedback.
        </p>
      </div>

      {feedback.message && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-center ${
            feedback.type === 'success'
              ? 'bg-primary-95 border border-emerald-primary/30 text-deep-emerald'
              : 'bg-light-error-container border border-light-error/30 text-light-on-error-container'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mr-2 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
          )}
          {feedback.message}
        </div>
      )}

      <Card className="p-4 sm:p-5 space-y-4 bg-light-surface-container border-light-outline-variant">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const countKey = tab.value || 'all';
              const countVal = statusCounts?.[countKey] ?? 0;
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, status: tab.value, page: 1 }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                    filters.status === tab.value
                      ? 'bg-emerald-primary text-light-on-primary'
                      : 'bg-light-surface border border-light-outline-variant text-primary-30 hover:bg-primary-95'
                  }`}
                >
                  {tab.label} ({countVal})
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-grow sm:w-64">
              <Search className="w-4 h-4 text-primary-40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search club, city, or applicant..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-light-surface border border-light-outline-variant rounded-lg text-primary-20 placeholder:text-primary-40 focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 focus:border-emerald-primary"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
          </form>
        </div>

        {loading ? (
          <LoadingState message="Loading organizer applications..." />
        ) : error ? (
          <ErrorState
            title="Unable to load applications"
            message={error}
            onRetry={fetchApplications}
          />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="No organizer applications found"
            description="Applications matching your current filter will appear here."
          />
        ) : (
          <>
            <div className="divide-y divide-light-outline-variant/60">
              {applications.map((app) => (
                <div
                  key={app._id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-primary-20 truncate">
                        {app.organizationName}
                      </h3>
                      <StatusBadge value={app.status} />
                      <span className="text-xs text-primary-40">{app.hostingCity}</span>
                    </div>
                    <p className="text-xs text-primary-30">
                      Applicant:{' '}
                      <span className="font-semibold text-primary-20">
                        {app.applicant?.fullName || 'Member'}
                      </span>{' '}
                      ({app.applicant?.email || app.contactEmail}) • Submitted{' '}
                      {formatDateTime(app.createdAt)}
                    </p>
                    {app.hobbyCategories?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {app.hobbyCategories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2 py-0.5 rounded-md bg-light-surface border border-light-outline-variant text-primary-30 text-[11px] font-medium"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}
                    {app.status === 'rejected' && app.rejectionReason && (
                      <p className="text-xs text-light-on-error-container bg-light-error-container border border-light-error/20 rounded-lg px-2.5 py-1 mt-1">
                        Rejection reason: {app.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => setDetailApp(app)}>
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      View
                    </Button>

                    {app.status === 'pending' && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              mode: 'approve',
                              application: app,
                              submitting: false,
                            })
                          }
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              mode: 'reject',
                              application: app,
                              submitting: false,
                            })
                          }
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <PaginationBar
              pagination={pagination}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            />
          </>
        )}
      </Card>

      {/* Application Detail Modal */}
      {detailApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-20/50 backdrop-blur-sm p-4">
          <div className="bg-light-surface-container rounded-2xl border border-light-outline-variant shadow-xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-primary-20 truncate pr-4">
                {detailApp.organizationName}
              </h3>
              <button
                type="button"
                onClick={() => setDetailApp(null)}
                className="p-1.5 rounded-lg text-primary-40 hover:text-primary-20 hover:bg-light-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge value={detailApp.status} />
                <span className="text-xs text-primary-40">City: {detailApp.hostingCity}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-light-surface rounded-xl border border-light-outline-variant text-xs">
                <div>
                  <p className="text-primary-40 font-semibold uppercase">Applicant</p>
                  <p className="font-bold text-primary-20 mt-0.5">
                    {detailApp.applicant?.fullName || 'N/A'}
                  </p>
                  <p className="text-primary-30">{detailApp.applicant?.email}</p>
                </div>
                <div>
                  <p className="text-primary-40 font-semibold uppercase">Contact</p>
                  <p className="text-primary-20 mt-0.5">{detailApp.contactEmail}</p>
                  <p className="text-primary-30">{detailApp.contactPhone}</p>
                  {detailApp.websiteOrSocial && (
                    <a
                      href={detailApp.websiteOrSocial}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-primary hover:underline break-all"
                    >
                      {detailApp.websiteOrSocial}
                    </a>
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary-40 mb-1">
                  Hosting Experience
                </h4>
                <p className="text-primary-30 whitespace-pre-line">{detailApp.experience}</p>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary-40 mb-1">
                  Reason for Applying
                </h4>
                <p className="text-primary-30 whitespace-pre-line">{detailApp.reason}</p>
              </div>

              {detailApp.reviewedAt && (
                <div className="p-3 rounded-xl bg-light-surface border border-light-outline-variant text-xs space-y-1">
                  <p className="font-semibold text-primary-20">
                    Reviewed by {detailApp.reviewedBy?.fullName || 'Admin'} on{' '}
                    {formatDateTime(detailApp.reviewedAt)}
                  </p>
                  {detailApp.rejectionReason && (
                    <p className="text-light-error">
                      Rejection reason: {detailApp.rejectionReason}
                    </p>
                  )}
                  {detailApp.decisionNote && !detailApp.rejectionReason && (
                    <p className="text-primary-30">Note: {detailApp.decisionNote}</p>
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-light-outline-variant flex items-center justify-end gap-2">
              {detailApp.status === 'pending' && (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        mode: 'reject',
                        application: detailApp,
                        submitting: false,
                      })
                    }
                  >
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        mode: 'approve',
                        application: detailApp,
                        submitting: false,
                      })
                    }
                  >
                    Approve & Promote
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" onClick={() => setDetailApp(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmState.open}
        title={
          confirmState.mode === 'approve'
            ? `Approve "${confirmState.application?.organizationName}"?`
            : `Reject "${confirmState.application?.organizationName}"?`
        }
        description={
          confirmState.mode === 'approve'
            ? `Approving promotes ${
                confirmState.application?.applicant?.fullName || 'this member'
              } to the Organizer role so they can create and submit activities.`
            : 'Please explain why this organizer application was rejected (visible to the applicant).'
        }
        confirmLabel={confirmState.mode === 'approve' ? 'Approve & Promote' : 'Reject Application'}
        confirmVariant={confirmState.mode === 'approve' ? 'primary' : 'danger'}
        showReason
        requireReason={confirmState.mode === 'reject'}
        reasonLabel={confirmState.mode === 'approve' ? 'Approval Note (Optional)' : 'Rejection Reason'}
        reasonPlaceholder={
          confirmState.mode === 'approve'
            ? 'Welcome to VibeMeet Organizers!'
            : 'Minimum 3 characters explaining why the application could not be approved...'
        }
        loading={confirmState.submitting}
        onConfirm={handleConfirmDecision}
        onClose={() =>
          setConfirmState({ open: false, mode: null, application: null, submitting: false })
        }
      />
    </div>
  );
}
