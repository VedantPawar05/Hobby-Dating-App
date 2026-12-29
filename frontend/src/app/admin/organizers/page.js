'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Award,
  UserX,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  FileCheck2,
  ArrowRight,
} from 'lucide-react';
import adminService from '../../../services/admin.service.js';
import Card from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import { formatDate } from '../../../utils/formatters.js';

export default function AdminOrganizersPage() {
  const actionLockRef = useRef(false);
  const [organizers, setOrganizers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ search: '', isActive: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [dialogState, setDialogState] = useState({
    open: false,
    mode: null,
    organizer: null,
    submitting: false,
  });

  const fetchOrganizers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getOrganizers({ ...filters, limit: 10 });
      setOrganizers(res?.data?.organizers || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load organizer accounts.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchOrganizers();
  }, [fetchOrganizers]);

  const handleConfirmAction = async (reason) => {
    const { mode, organizer } = dialogState;
    if (!organizer || actionLockRef.current) return;
    actionLockRef.current = true;
    setDialogState((prev) => ({ ...prev, submitting: true }));
    setFeedback({ type: '', message: '' });

    try {
      if (mode === 'suspend') {
        await adminService.suspendUser(organizer._id, reason);
        setFeedback({ type: 'success', message: `Organizer ${organizer.fullName} suspended.` });
      } else {
        await adminService.reactivateUser(organizer._id, reason);
        setFeedback({ type: 'success', message: `Organizer ${organizer.fullName} reactivated.` });
      }
      setDialogState({ open: false, mode: null, organizer: null, submitting: false });
      fetchOrganizers();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update organizer status.' });
      setDialogState((prev) => ({ ...prev, submitting: false }));
    } finally {
      actionLockRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
            Organizer Management
          </h1>
          <p className="text-sm text-primary-30 mt-1">
            Inspect active organizer accounts, track hosted event metrics, and manage account access.
          </p>
        </div>

        <Link href="/admin/applications" className="shrink-0">
          <Button variant="primary" size="sm">
            <FileCheck2 className="w-4 h-4 mr-1.5" />
            Review Pending Applications
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </Link>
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
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-grow">
            <Search className="w-4 h-4 text-primary-40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              placeholder="Search organizers by name, email, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 placeholder:text-primary-40 focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 focus:border-emerald-primary"
            />
          </div>

          <select
            aria-label="Filter organizers by status"
            value={filters.isActive}
            onChange={(e) => setFilters((prev) => ({ ...prev, isActive: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm bg-[#F8F5EE] border border-[#123524]/15 rounded-2xl text-[#123524]"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading organizers..." />
        ) : error ? (
          <ErrorState title="Unable to load organizers" message={error} onRetry={fetchOrganizers} />
        ) : organizers.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No organizers found"
            description="No organizer accounts match your current search or filter."
            actionLabel="Reset filters"
            onAction={() => setFilters({ search: '', isActive: '', page: 1 })}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {organizers.map((org) => (
                <div
                  key={org._id}
                  className="p-4 sm:p-5 rounded-xl border border-light-outline-variant bg-light-surface flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-primary-20 truncate">
                          {org.fullName}
                        </h3>
                        <p className="text-xs text-primary-40 truncate">{org.email}</p>
                      </div>
                      <StatusBadge value={org.isActive ? 'active' : 'suspended'} />
                    </div>
                    <p className="text-xs text-primary-30">
                      {org.city || 'Location not set'} • Joined {formatDate(org.createdAt)}
                    </p>
                    {org.bio && <p className="text-xs text-primary-30 line-clamp-2">{org.bio}</p>}
                  </div>

                  <div className="pt-3 border-t border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-xs text-primary-30">
                      <span>
                        <strong className="text-primary-20">
                          {org.eventStats?.totalEvents ?? 0}
                        </strong>{' '}
                        events
                      </span>
                      <span>
                        <strong className="text-emerald-primary">
                          {org.eventStats?.publishedEvents ?? 0}
                        </strong>{' '}
                        published
                      </span>
                      <span>
                        <strong className="text-tertiary-20">
                          {org.eventStats?.pendingEvents ?? 0}
                        </strong>{' '}
                        pending
                      </span>
                    </div>

                    {org.isActive ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          setDialogState({
                            open: true,
                            mode: 'suspend',
                            organizer: org,
                            submitting: false,
                          })
                        }
                      >
                        <UserX className="w-3.5 h-3.5 mr-1" />
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setDialogState({
                            open: true,
                            mode: 'reactivate',
                            organizer: org,
                            submitting: false,
                          })
                        }
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1" />
                        Reactivate
                      </Button>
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

      <ConfirmDialog
        isOpen={dialogState.open}
        targetSummary={
          dialogState.organizer
            ? {
                name: dialogState.organizer.fullName,
                detail: `${dialogState.organizer.email} · Role: organizer (${
                  dialogState.organizer.isActive ? 'Active' : 'Suspended'
                })`,
                actionSummary:
                  dialogState.mode === 'suspend'
                    ? 'Suspend organizer access and event management'
                    : 'Reactivate organizer access',
              }
            : null
        }
        title={
          dialogState.mode === 'suspend'
            ? `Suspend Organizer ${dialogState.organizer?.fullName}?`
            : `Reactivate Organizer ${dialogState.organizer?.fullName}?`
        }
        description={
          dialogState.mode === 'suspend'
            ? 'Suspended organizers cannot sign in or manage/create events until reactivated.'
            : 'Restores organizer access to sign in and host events.'
        }
        confirmLabel={dialogState.mode === 'suspend' ? 'Suspend Organizer' : 'Reactivate'}
        confirmVariant={dialogState.mode === 'suspend' ? 'danger' : 'primary'}
        showReason
        requireReason={dialogState.mode === 'suspend'}
        reasonPlaceholder={
          dialogState.mode === 'suspend'
            ? 'Provide a moderation reason for suspension...'
            : 'Optional note for audit log...'
        }
        loading={dialogState.submitting}
        onConfirm={handleConfirmAction}
        onClose={() =>
          setDialogState({ open: false, mode: null, organizer: null, submitting: false })
        }
      />
    </div>
  );
}
