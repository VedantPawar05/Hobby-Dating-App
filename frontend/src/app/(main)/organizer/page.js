'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  CalendarDays,
  Users,
  Edit3,
  Trash2,
  Ban,
  Send,
  QrCode,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  LayoutDashboard,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import eventService from '../../../services/event.service.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import ConfirmDialog from '../../../components/common/ConfirmDialog.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import EventFormModal from '../../../components/organizer/EventFormModal.js';
import { formatDateTime, formatPrice } from '../../../utils/formatters.js';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'pending', label: 'Pending' },
  { value: 'draft', label: 'Draft' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

function OrganizerStudioContent() {
  const { user } = useAuth();
  const isAuthorized = user?.role === 'organizer' || user?.role === 'admin';

  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    draft: 0,
    pending: 0,
    published: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
    totalBooked: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ status: '', search: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [studioDrawerOpen, setStudioDrawerOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({
    type: '',
    message: '',
    showAdminApprovalLink: false,
  });

  const [formModal, setFormModal] = useState({ open: false, event: null });
  const [confirmState, setConfirmState] = useState({
    open: false,
    mode: null,
    event: null,
    submitting: false,
  });

  const fetchMyEvents = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await eventService.getOrganizerEvents({ ...filters, limit: 10 });
      setEvents(res?.data?.events || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
      if (res?.data?.stats) setStats(res.data.stats);
    } catch (err) {
      setError(err.message || 'Failed to load your organized activities.');
    } finally {
      setLoading(false);
    }
  }, [filters, isAuthorized]);

  useEffect(() => {
    fetchMyEvents();
  }, [fetchMyEvents]);

  if (!isAuthorized) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-light-surface-container border border-light-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-tertiary-95 text-tertiary-20 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-sm text-charcoal-text">
          Organizer Access Required
        </h1>
        <p className="text-body-md text-light-on-surface-variant">
          Only approved community organizers or platform administrators can host and manage events.
          Submit an organizer application for admin review to unlock Organizer Studio.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/become-organizer"
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md"
          >
            Apply to Become Organizer
          </Link>
          <Link
            href="/events"
            className="px-4 py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md"
          >
            Explore Activities
          </Link>
        </div>
      </div>
    );
  }

  const handleConfirmAction = async () => {
    const { mode, event } = confirmState;
    if (!event) return;

    setConfirmState((prev) => ({ ...prev, submitting: true }));
    setFeedback({ type: '', message: '', showAdminApprovalLink: false });

    try {
      if (mode === 'delete') {
        await eventService.deleteEvent(event._id);
        setFeedback({
          type: 'success',
          message: `"${event.title}" has been deleted.`,
          showAdminApprovalLink: false,
        });
      } else if (mode === 'cancel') {
        await eventService.updateEvent(event._id, { status: 'cancelled' });
        setFeedback({
          type: 'success',
          message: `"${event.title}" has been cancelled.`,
          showAdminApprovalLink: false,
        });
      } else if (mode === 'submit') {
        await eventService.updateEvent(event._id, { status: 'pending' });
        setFeedback({
          type: 'success',
          message: `"${event.title}" submitted for admin approval. It will appear in Explore Events once approved.`,
          showAdminApprovalLink: true,
        });
      }
      setConfirmState({ open: false, mode: null, event: null, submitting: false });
      fetchMyEvents();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Action failed.' });
      setConfirmState((prev) => ({ ...prev, submitting: false }));
    }
  };

  const firstManageableEvent =
    events.find((e) => ['published', 'completed'].includes(e.status)) || events[0];

  const dialogContent = {
    delete: {
      title: `Delete "${confirmState.event?.title}"?`,
      description: 'This permanently deletes the event listing because it has zero bookings.',
      confirmLabel: 'Delete Event',
      variant: 'danger',
    },
    cancel: {
      title: `Cancel "${confirmState.event?.title}"?`,
      description:
        'Cancelling takes this event offline from discovery while preserving booking records.',
      confirmLabel: 'Cancel Event',
      variant: 'danger',
    },
    submit: {
      title: `Submit "${confirmState.event?.title}" for Approval?`,
      description: 'Moves this event to Pending status so admins can review and publish it.',
      confirmLabel: 'Submit for Review',
      variant: 'primary',
    },
  };
  const activeDialog = dialogContent[confirmState.mode] || dialogContent.submit;

  const studioSidebarLinks = (
    <div className="flex flex-col gap-6 justify-between h-full">
      <div className="flex flex-col gap-5">
        <div>
          <span className="font-headline text-title-md font-extrabold text-charcoal-text block leading-none">
            ORGANIZER STUDIO
          </span>
          <span className="text-label-sm text-light-primary">VibeMeet Host Workspace</span>
        </div>

        <nav aria-label="Organizer navigation" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              setFilters((p) => ({ ...p, status: '', page: 1 }));
              setStudioDrawerOpen(false);
            }}
            className="text-left px-3 py-2.5 rounded-md bg-sage-secondary text-deep-emerald font-label text-label-md inline-flex items-center gap-2.5"
          >
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
            <span>Dashboard &amp; Events</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudioDrawerOpen(false);
              setFormModal({ open: true, event: null });
            }}
            className="text-left px-3 py-2.5 rounded-md text-light-on-surface-variant hover:bg-light-surface font-label text-label-md inline-flex items-center gap-2.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create Event</span>
          </button>

          {firstManageableEvent && (
            <Link
              href={`/organizer/events/${firstManageableEvent._id}`}
              onClick={() => setStudioDrawerOpen(false)}
              className="px-3 py-2.5 rounded-md text-light-on-surface-variant hover:bg-light-surface font-label text-label-md inline-flex items-center gap-2.5"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>Attendees &amp; QR Check-In</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-2">
        <Link
          href="/become-organizer"
          className="px-3 py-2 rounded-md text-light-on-surface-variant hover:bg-light-surface text-label-md inline-flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-primary" aria-hidden="true" />
          <span>Host Status: Approved</span>
        </Link>
        <Link
          href="/dashboard"
          className="px-3 py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary text-label-md text-center"
        >
          Switch to Member Hub
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col md:flex-row gap-gutter-lg pb-12">
      {/* Desktop Studio Sidebar matching OrganizerDashboardDesktop */}
      <aside className="hidden md:flex w-60 shrink-0 bg-light-surface-container border border-light-outline-variant rounded-xl p-5 flex-col justify-between self-start">
        {studioSidebarLinks}
      </aside>

      {/* Mobile Drawer */}
      {studioDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-charcoal-text/50 flex">
          <div className="w-72 bg-light-surface-container border-r border-light-outline-variant min-h-full p-5 flex flex-col justify-between">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setStudioDrawerOpen(false)}
                aria-label="Close organizer menu"
                className="w-8 h-8 rounded border border-light-outline-variant flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {studioSidebarLinks}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col gap-5 sm:gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStudioDrawerOpen(true)}
              aria-label="Open organizer menu"
              className="md:hidden w-9 h-9 rounded-md border border-light-outline-variant bg-light-surface-container flex items-center justify-center text-charcoal-text"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div>
              <div className="hidden md:block mb-1">
                <BackButton fallbackHref="/dashboard" label="Member Hub" />
              </div>
              <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text">
                Organizer Dashboard
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {firstManageableEvent && (
              <Link
                href={`/organizer/events/${firstManageableEvent._id}`}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>QR Check-In</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setFormModal({ open: true, event: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Event</span>
            </button>
          </div>
        </div>

        {/* Metrics Row matching OrganizerDashboardDesktop & Mobile */}
        <section
          aria-label="Event summary metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              Total Events
            </span>
            <p className="font-headline text-headline-lg text-charcoal-text mt-1 tabular-nums">
              {stats.total ?? 0}
            </p>
            <span className="text-body-sm text-light-on-surface-variant">All-time hosted</span>
          </div>
          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              Published
            </span>
            <p className="font-headline text-headline-lg text-light-primary mt-1 tabular-nums">
              {stats.published ?? 0}
            </p>
            <span className="text-body-sm text-light-on-surface-variant">Live in Explore</span>
          </div>
          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              Pending / Draft
            </span>
            <p className="font-headline text-headline-lg text-tertiary-20 mt-1 tabular-nums">
              {(stats.pending || 0) + (stats.draft || 0)}
            </p>
            <span className="text-body-sm text-light-on-surface-variant">In moderation</span>
          </div>
          <div className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              Total Attendees
            </span>
            <p className="font-headline text-headline-lg text-charcoal-text mt-1 tabular-nums">
              {stats.totalBooked ?? 0}
            </p>
            <span className="text-body-sm text-light-on-surface-variant">
              {stats.completed ?? 0} completed events
            </span>
          </div>
        </section>

        {/* Quick Actions Banner */}
        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-title text-title-md text-charcoal-text">Quick Actions</h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Events created here enter admin moderation before going live.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setFormModal({ open: true, event: null })}
              className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md"
            >
              New Event Draft
            </button>
            {firstManageableEvent && (
              <Link
                href={`/organizer/events/${firstManageableEvent._id}`}
                className="px-4 py-2 rounded-md bg-sage-secondary text-deep-emerald hover:bg-secondary-90 font-label text-label-md"
              >
                Launch Scanner
              </Link>
            )}
          </div>
        </section>

        {feedback.message && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-body-md flex flex-wrap items-center justify-between gap-3 border ${
              feedback.type === 'success'
                ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
                : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>

            {feedback.showAdminApprovalLink && user?.role === 'admin' && (
              <Link
                href="/admin/events?status=pending"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-deep-emerald text-light-on-primary hover:bg-emerald-primary font-label text-label-sm transition-colors shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Review &amp; Approve in Admin Console</span>
              </Link>
            )}
          </div>
        )}

        {/* Event Management Search & Filter Tabs matching EventManagementDesktop */}
        <section className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
            }}
            className="relative flex-1 min-w-[220px] flex items-center gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search your events..."
                className="w-full rounded border border-light-outline bg-light-surface-container pl-9 pr-3 py-2 text-body-sm text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-md bg-sage-secondary text-deep-emerald font-label text-label-sm hover:bg-secondary-90"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, status: tab.value, page: 1 }))}
                className={`px-3 py-1.5 rounded-full sm:rounded-md font-label text-label-sm transition-colors ${
                  filters.status === tab.value
                    ? 'bg-light-primary text-light-on-primary'
                    : 'border border-light-outline-variant text-light-on-surface-variant hover:bg-sage-secondary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {/* Events List */}
        {loading ? (
          <LoadingState message="Loading your organized activities..." />
        ) : error ? (
          <ErrorState title="Could not load events" message={error} onRetry={fetchMyEvents} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No activities found"
            description="Create your first community activity or clear active filters to view your listings."
            actionLabel="Create Event"
            onAction={() => setFormModal({ open: true, event: null })}
          />
        ) : (
          <section className="bg-light-surface-container border border-light-outline-variant rounded-xl overflow-hidden shadow-sm divide-y divide-light-outline-variant">
            {events.map((ev) => {
              const isMutable = !['cancelled', 'completed'].includes(ev.status);
              const hasStarted = new Date(ev.startDateTime) <= new Date();

              return (
                <article
                  key={ev._id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-light-surface/60 transition-colors"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        value={ev.status}
                        label={ev.status === 'pending' ? 'Pending Approval' : undefined}
                      />
                      <span className="text-label-sm text-light-on-surface-variant">
                        {ev.category} · {ev.location?.city}
                      </span>
                      <span className="text-label-sm font-semibold text-deep-emerald">
                        {formatPrice(ev.price)}
                      </span>
                    </div>
                    <h3 className="font-title text-title-md text-charcoal-text truncate">
                      {ev.title}
                    </h3>
                    <p className="text-body-sm text-light-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>{formatDateTime(ev.startDateTime)}</span>
                      <span className="inline-flex items-center font-medium text-charcoal-text">
                        <Users className="w-3.5 h-3.5 mr-1 text-emerald-primary" />
                        {ev.bookedCount ?? 0} / {ev.capacity} booked
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/events/${ev._id}`}
                      className="px-3 py-1.5 rounded border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-sm"
                    >
                      View
                    </Link>

                    <Link
                      href={`/organizer/events/${ev._id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-sage-secondary text-deep-emerald hover:bg-secondary-90 font-label text-label-sm"
                    >
                      <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Attendees &amp; Check-In</span>
                    </Link>

                    {isMutable && !hasStarted && (
                      <button
                        type="button"
                        onClick={() => setFormModal({ open: true, event: ev })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-sm"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}

                    {['draft', 'rejected'].includes(ev.status) && !hasStarted && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            mode: 'submit',
                            event: ev,
                            submitting: false,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-sm"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Submit</span>
                      </button>
                    )}

                    {isMutable && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            mode: 'cancel',
                            event: ev,
                            submitting: false,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-error text-light-error hover:bg-light-error-container font-label text-label-sm"
                      >
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    )}

                    {(ev.bookedCount ?? 0) === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            mode: 'delete',
                            event: ev,
                            submitting: false,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-error text-light-error hover:bg-light-error-container font-label text-label-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            <div className="p-4">
              <PaginationBar
                pagination={pagination}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </div>
          </section>
        )}
      </div>

      <EventFormModal
        isOpen={formModal.open}
        initialEvent={formModal.event}
        onClose={() => setFormModal({ open: false, event: null })}
        onSaved={(savedEvent, isEditing) => {
          const isPending = savedEvent?.status === 'pending';
          let message;
          if (!isEditing && isPending) {
            message =
              'Your event has been submitted successfully and is awaiting admin approval. It will appear in Explore Events once approved.';
          } else if (isEditing && isPending) {
            message = `"${savedEvent?.title}" updated successfully and is awaiting admin approval.`;
          } else if (isEditing) {
            message = `"${savedEvent?.title}" updated successfully.`;
          } else {
            message = `"${savedEvent?.title}" saved successfully.`;
          }

          setFeedback({
            type: 'success',
            message,
            showAdminApprovalLink: isPending,
          });
          fetchMyEvents();
        }}
      />

      <ConfirmDialog
        isOpen={confirmState.open}
        title={activeDialog.title}
        description={activeDialog.description}
        confirmLabel={activeDialog.confirmLabel}
        confirmVariant={activeDialog.variant}
        loading={confirmState.submitting}
        onConfirm={handleConfirmAction}
        onClose={() => setConfirmState({ open: false, mode: null, event: null, submitting: false })}
      />
    </div>
  );
}

export default function OrganizerDashboardPage() {
  return (
    <ProtectedRoute>
      <OrganizerStudioContent />
    </ProtectedRoute>
  );
}
