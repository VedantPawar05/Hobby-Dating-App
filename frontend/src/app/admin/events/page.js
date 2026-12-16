'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  CheckCircle2,
  XCircle,
  Ban,
  Eye,
  X,
  AlertCircle,
  CalendarDays,
  MapPin,
  Users,
  Star,
  Plus,
  Edit3,
} from 'lucide-react';
import adminService from '../../../services/admin.service.js';
import eventService from '../../../services/event.service.js';
import Card from '../../../components/common/Card.js';
import Button from '../../../components/common/Button.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import EventFormModal from '../../../components/organizer/EventFormModal.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import { EVENT_CATEGORIES } from '../../../constants/categories.js';
import { formatDateTime, formatPrice } from '../../../utils/formatters.js';

const STATUS_TABS = [
  { value: '', label: 'All Events' },
  { value: 'pending', label: 'Pending Approval' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

const CATEGORY_FILTER_OPTIONS = EVENT_CATEGORIES.filter((cat) => cat !== 'All');

function AdminEventsContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') || '';
  const moderationSubmittingRef = useRef(false);

  const [events, setEvents] = useState([]);
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    pending: 0,
    published: 0,
    draft: 0,
    completed: 0,
    rejected: 0,
    cancelled: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({
    search: '',
    status: initialStatus,
    category: '',
    page: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [formModal, setFormModal] = useState({ open: false, event: null });

  const [dialogState, setDialogState] = useState({
    open: false,
    mode: null,
    event: null,
    submitting: false,
  });

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getEvents({ ...filters, limit: 10 });
      setEvents(res?.data?.events || []);
      if (res?.data?.statusCounts) {
        setStatusCounts(res.data.statusCounts);
      }
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    const paramStatus = searchParams.get('status') || '';
    setFilters((prev) =>
      prev.status === paramStatus ? prev : { ...prev, status: paramStatus, page: 1 }
    );
  }, [searchParams]);

  const handleOpenDetails = async (eventId) => {
    setDetailsLoading(true);
    setSelectedDetails({ loading: true });
    try {
      const [detailsResult, feedbackResult, attendeesResult] = await Promise.allSettled([
        adminService.getEventDetails(eventId),
        adminService.getFeedback({ eventId, limit: 10 }),
        eventService.getEventAttendees(eventId, { limit: 25 }),
      ]);
      if (detailsResult.status !== 'fulfilled') {
        throw detailsResult.reason;
      }
      const detailsData = detailsResult.value?.data || {};
      const fbData =
        feedbackResult.status === 'fulfilled' ? feedbackResult.value?.data || null : null;
      const attendeesData =
        attendeesResult.status === 'fulfilled' ? attendeesResult.value?.data || null : null;
      setSelectedDetails({
        ...detailsData,
        feedbackSummary: fbData?.summary || { totalReviews: 0, averageRating: null },
        feedbackItems: fbData?.feedback || [],
        attendees: attendeesData?.attendees || [],
        attendeeTotal: attendeesData?.pagination?.total ?? 0,
      });
    } catch (err) {
      setSelectedDetails(null);
      setFeedback({ type: 'error', message: err.message || 'Failed to load event details.' });
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleConfirmModeration = async (reason) => {
    const { mode, event } = dialogState;
    if (!event || moderationSubmittingRef.current) return;
    moderationSubmittingRef.current = true;
    setDialogState((prev) => ({ ...prev, submitting: true }));
    setFeedback({ type: '', message: '' });

    try {
      if (mode === 'approve') {
        await adminService.approveEvent(event._id, reason);
        setFeedback({ type: 'success', message: `"${event.title}" approved and published.` });
      } else if (mode === 'reject') {
        await adminService.rejectEvent(event._id, reason);
        setFeedback({ type: 'success', message: `"${event.title}" has been rejected.` });
      } else if (mode === 'cancel') {
        await adminService.cancelEvent(event._id, reason);
        setFeedback({
          type: 'success',
          message: `"${event.title}" cancelled due to moderation.`,
        });
      }
      setDialogState({ open: false, mode: null, event: null, submitting: false });
      fetchEvents();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Moderation action failed.' });
      setDialogState((prev) => ({ ...prev, submitting: false }));
    } finally {
      moderationSubmittingRef.current = false;
    }
  };

  const dialogConfig = {
    approve: {
      title: `Approve "${dialogState.event?.title}"?`,
      description: 'Approving this event publishes it immediately to the public activity feed.',
      confirmLabel: 'Approve & Publish',
      confirmVariant: 'primary',
      requireReason: false,
      placeholder: 'Optional approval note...',
    },
    reject: {
      title: `Reject "${dialogState.event?.title}"?`,
      description:
        'Rejecting moves this event out of the approval queue and records the reason in moderation logs.',
      confirmLabel: 'Reject Event',
      confirmVariant: 'danger',
      requireReason: true,
      placeholder: 'Explain why this event cannot be published...',
    },
    cancel: {
      title: `Cancel "${dialogState.event?.title}"?`,
      description:
        'Use moderation cancellation to take down inappropriate or policy-violating events from discovery.',
      confirmLabel: 'Cancel Event',
      confirmVariant: 'danger',
      requireReason: true,
      placeholder: 'Enter policy/safety reason for cancelling this event...',
    },
  };

  const activeDialog = dialogConfig[dialogState.mode] || dialogConfig.approve;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
            Event Management &amp; Approvals
          </h1>
          <p className="text-sm text-primary-30 mt-1">
            Create events, edit details, review pending submissions, approve or reject events, and
            inspect attendee rosters.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setFormModal({ open: true, event: null })}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Create Event
        </Button>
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
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Status Tabs with live counts */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const active = filters.status === tab.value;
          const countKey = tab.value || 'all';
          const countVal = statusCounts?.[countKey] ?? 0;
          return (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, status: tab.value, page: 1 }))}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                active
                  ? 'bg-emerald-primary text-light-on-primary border-emerald-primary'
                  : 'bg-light-surface-container text-primary-30 border-light-outline-variant hover:bg-primary-95'
              }`}
            >
              {tab.label} ({countVal})
            </button>
          );
        })}
      </div>

      {/* Search & Category Filters */}
      <Card className="p-4 bg-light-surface-container border-light-outline-variant">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-primary-40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              placeholder="Search events by title..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 placeholder:text-primary-40 focus:outline-none focus:ring-2 focus:ring-emerald-primary/20 focus:border-emerald-primary"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 focus:outline-none focus:border-emerald-primary"
          >
            <option value="">All Categories</option>
            {CATEGORY_FILTER_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Events List */}
      <Card className="p-4 sm:p-5 bg-light-surface-container border-light-outline-variant">
        {loading ? (
          <LoadingState message="Loading events..." />
        ) : error ? (
          <ErrorState title="Could not load events" message={error} onRetry={fetchEvents} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No events match your filters"
            description="Try switching status tabs or clearing your search filters."
            actionLabel="Reset filters"
            onAction={() => setFilters({ search: '', status: '', category: '', page: 1 })}
          />
        ) : (
          <>
            <div className="space-y-3">
              {events.map((ev) => {
                const canApproveOrReject = ['pending', 'draft'].includes(ev.status);
                const canCancel = !['cancelled', 'completed'].includes(ev.status);
                const hasStarted = Boolean(
                  ev.startDateTime && new Date(ev.startDateTime) <= new Date()
                );
                const canEdit =
                  !['cancelled', 'completed'].includes(ev.status) && !hasStarted;

                return (
                  <div
                    key={ev._id}
                    className="p-4 rounded-xl border border-light-outline-variant bg-light-surface flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge value={ev.status} />
                        <span className="text-xs font-semibold text-emerald-primary uppercase">
                          {ev.category}
                        </span>
                        <span className="text-xs text-primary-40 font-medium">
                          {formatPrice(ev.price)}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-primary-20 truncate">{ev.title}</h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-primary-30">
                        <span className="inline-flex items-center">
                          <MapPin className="w-3.5 h-3.5 mr-1 text-primary-40" />
                          {ev.location?.city || 'TBD'}
                        </span>
                        <span>{formatDateTime(ev.startDateTime)}</span>
                        <span className="inline-flex items-center">
                          <Users className="w-3.5 h-3.5 mr-1 text-primary-40" />
                          {ev.bookedCount ?? 0} / {ev.capacity ?? 0} booked
                        </span>
                        <span>Host: {ev.organizer?.fullName || 'Unknown'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDetails(ev._id)}
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Details
                      </Button>

                      {canEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setFormModal({ open: true, event: ev })}
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                      )}

                      {canApproveOrReject && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setDialogState({
                                open: true,
                                mode: 'approve',
                                event: ev,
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
                              setDialogState({
                                open: true,
                                mode: 'reject',
                                event: ev,
                                submitting: false,
                              })
                            }
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            Reject
                          </Button>
                        </>
                      )}

                      {canCancel && ev.status === 'published' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() =>
                            setDialogState({
                              open: true,
                              mode: 'cancel',
                              event: ev,
                              submitting: false,
                            })
                          }
                        >
                          <Ban className="w-3.5 h-3.5 mr-1" />
                          Take Down
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationBar
              pagination={pagination}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            />
          </>
        )}
      </Card>

      {/* Event Details Modal */}
      {selectedDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-20/50 backdrop-blur-sm p-4">
          <div className="bg-light-surface-container border border-light-outline-variant rounded-2xl max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-primary-20">Event Inspection</h3>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-1.5 rounded-lg text-primary-40 hover:text-primary-20 hover:bg-light-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4 text-sm">
              {detailsLoading || selectedDetails.loading ? (
                <LoadingState message="Loading event details..." />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-lg font-bold text-primary-20">
                        {selectedDetails.event?.title}
                      </h4>
                      <p className="text-xs text-primary-40">
                        {selectedDetails.event?.category} •{' '}
                        {selectedDetails.event?.activityType || 'Community Gathering'}
                      </p>
                    </div>
                    <StatusBadge value={selectedDetails.event?.status} />
                  </div>
                  <p className="text-primary-30 leading-relaxed">
                    {selectedDetails.event?.description}
                  </p>
                  <div className="grid grid-cols-2 gap-3 bg-light-surface p-3.5 rounded-xl border border-light-outline-variant text-xs">
                    <div>
                      <p className="text-primary-40">Organizer</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.event?.organizer?.fullName}
                      </p>
                      <p className="text-primary-40">{selectedDetails.event?.organizer?.email}</p>
                    </div>
                    <div>
                      <p className="text-primary-40">Capacity</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.event?.bookedCount} / {selectedDetails.event?.capacity}{' '}
                        spots
                      </p>
                    </div>
                    <div>
                      <p className="text-primary-40">Location</p>
                      <p className="font-semibold text-primary-20">
                        {selectedDetails.event?.location?.city}
                      </p>
                      <p className="text-primary-40">{selectedDetails.event?.location?.address}</p>
                    </div>
                    <div>
                      <p className="text-primary-40">Schedule</p>
                      <p className="font-semibold text-primary-20">
                        {formatDateTime(selectedDetails.event?.startDateTime)}
                      </p>
                    </div>
                  </div>

                  {/* Confirmed Attendees Roster */}
                  <div className="bg-light-surface p-3.5 rounded-xl border border-light-outline-variant space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary-30">
                        Confirmed Attendees ({selectedDetails.attendeeTotal ?? 0})
                      </p>
                      <span className="text-xs text-primary-40">
                        {Array.isArray(selectedDetails.attendees)
                          ? `${selectedDetails.attendees.filter((a) => a.checkedIn).length} checked in`
                          : ''}
                      </span>
                    </div>

                    {Array.isArray(selectedDetails.attendees) &&
                    selectedDetails.attendees.length > 0 ? (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {selectedDetails.attendees.map((row) => (
                          <div
                            key={row.bookingId}
                            className="rounded-lg bg-white border border-light-outline-variant px-3 py-2 text-xs flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-primary-20 truncate">
                                {row.user?.fullName || 'Member'}
                              </p>
                              <p className="text-[11px] text-primary-40 truncate">
                                {row.user?.email || row.user?.city || ''}
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold text-[11px] shrink-0 ${
                                row.checkedIn
                                  ? 'bg-primary-95 text-deep-emerald'
                                  : 'bg-light-surface text-primary-30'
                              }`}
                            >
                              {row.checkedIn ? 'Checked In' : 'Confirmed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-primary-40">No confirmed attendees yet.</p>
                    )}
                  </div>

                  {/* Admin-Only Post-Meetup Feedback Summary */}
                  <div className="bg-light-surface p-3.5 rounded-xl border border-light-outline-variant space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary-30">
                        Attendee Feedback (Admin Only)
                      </p>
                      {selectedDetails.feedbackSummary?.totalReviews > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {selectedDetails.feedbackSummary.averageRating} / 5 (
                            {selectedDetails.feedbackSummary.totalReviews})
                          </span>
                          {selectedDetails.feedbackSummary.averageHelpfulness != null && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-deep-emerald bg-primary-95 border border-emerald-primary/30 px-2 py-0.5 rounded-full">
                              Connecting: {selectedDetails.feedbackSummary.averageHelpfulness} / 5
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-primary-40">No feedback submitted yet</span>
                      )}
                    </div>

                    {Array.isArray(selectedDetails.feedbackItems) &&
                      selectedDetails.feedbackItems.length > 0 && (
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                          {selectedDetails.feedbackItems.map((fb) => (
                            <div
                              key={fb._id}
                              className="rounded-lg bg-white border border-light-outline-variant p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-primary-20">
                                  {fb.user?.fullName || 'Verified Attendee'}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-bold text-amber-700">
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                    {fb.rating}/5
                                  </span>
                                  {fb.connectionHelpfulness > 0 && (
                                    <span className="text-deep-emerald">
                                      · Connect: {fb.connectionHelpfulness}/5
                                    </span>
                                  )}
                                </span>
                              </div>
                              {fb.comment && (
                                <p className="text-primary-30 mt-1 leading-snug">{fb.comment}</p>
                              )}
                              {fb.improvementSuggestion && (
                                <p className="text-primary-40 mt-1 leading-snug">
                                  <span className="font-semibold text-primary-30">Suggestion:</span>{' '}
                                  {fb.improvementSuggestion}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <EventFormModal
        isOpen={formModal.open}
        initialEvent={formModal.event}
        mode="admin"
        onSaved={(savedEvent, wasEdit) => {
          setFeedback({
            type: 'success',
            message: wasEdit
              ? `"${savedEvent?.title || 'Event'}" updated successfully.`
              : savedEvent?.status === 'pending'
              ? `"${savedEvent?.title || 'Event'}" submitted for moderation approval.`
              : `"${savedEvent?.title || 'Event'}" saved as draft.`,
          });
          fetchEvents();
        }}
        onClose={() => setFormModal({ open: false, event: null })}
      />

      <ConfirmDialog
        isOpen={dialogState.open}
        title={activeDialog.title}
        description={activeDialog.description}
        confirmLabel={activeDialog.confirmLabel}
        confirmVariant={activeDialog.confirmVariant}
        showReason
        requireReason={activeDialog.requireReason}
        reasonPlaceholder={activeDialog.placeholder}
        loading={dialogState.submitting}
        onConfirm={handleConfirmModeration}
        onClose={() =>
          setDialogState({ open: false, mode: null, event: null, submitting: false })
        }
      />
    </div>
  );
}

export default function AdminEventsPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading event moderation..." />}>
      <AdminEventsContent />
    </Suspense>
  );
}
