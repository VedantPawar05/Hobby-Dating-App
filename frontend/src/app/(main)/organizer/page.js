'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Bell,
} from 'lucide-react';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import eventService from '../../../services/event.service.js';
import organizerApplicationService from '../../../services/organizer-application.service.js';
import notificationService from '../../../services/notification.service.js';
import BackButton from '../../../components/common/BackButton.js';
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import { normalizeCityDisplay } from '../../../utils/city.js';
import { getHostApplicationMeta } from '../../../constants/hostApplication.js';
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
  const [hostApplication, setHostApplication] = useState(null);
  const [hostNotifications, setHostNotifications] = useState([]);
  const [confirmState, setConfirmState] = useState({
    open: false,
    mode: null,
    event: null,
    submitting: false,
  });

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!studioDrawerOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setStudioDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studioDrawerOpen]);

  const fetchMyEvents = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [eventsRes, appRes, notifRes] = await Promise.all([
        eventService.getOrganizerEvents({ ...filters, limit: 10 }),
        organizerApplicationService.getMyApplications({ limit: 1 }).catch(() => null),
        notificationService.getNotifications({ limit: 3 }).catch(() => null),
      ]);
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      setEvents(eventsRes?.data?.events || []);
      if (eventsRes?.data?.pagination) setPagination(eventsRes.data.pagination);
      if (eventsRes?.data?.stats) setStats(eventsRes.data.stats);
      if (appRes?.data?.latestApplication) {
        setHostApplication(appRes.data.latestApplication);
      }
      if (Array.isArray(notifRes?.data?.notifications)) {
        setHostNotifications(notifRes.data.notifications);
      }
    } catch (err) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      setError(err.message || 'Failed to load your organized activities.');
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [filters, isAuthorized]);

  useEffect(() => {
    fetchMyEvents();
  }, [fetchMyEvents]);

  if (!isAuthorized) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white border border-[#123524]/12 rounded-[32px] p-10 text-center flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-3xl bg-[#FDE69A] text-[#123524] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#123524]">
          Organizer Access Required
        </h1>
        <p className="text-sm text-[#123524]/75">
          Only approved community organizers or platform administrators can host and manage events.
          Submit an organizer application for admin review to unlock Organizer Studio.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/become-organizer"
            className="px-5 py-2.5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold"
          >
            Become an Organizer
          </Link>
          <Link
            href="/events"
            className="px-5 py-2.5 rounded-full border border-[#123524]/20 text-[#123524] hover:bg-[#F8F5EE] text-xs font-semibold"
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
      <div className="space-y-5">
        <div>
          <span className="font-display text-base font-extrabold tracking-tight text-[#F8F5EE] block leading-none">
            Organizer Studio
          </span>
          <span className="text-[11px] font-semibold text-[#B5F261]">VibeMeet Host Workspace</span>
        </div>

        <nav aria-label="Organizer navigation" className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setFilters((p) => ({ ...p, status: '', page: 1 }));
              setStudioDrawerOpen(false);
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-[#B5F261] text-[#123524] font-bold text-xs inline-flex items-center gap-2.5 cursor-pointer"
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
            className="w-full text-left px-3.5 py-2.5 rounded-2xl text-[#F8F5EE]/85 hover:bg-white/10 hover:text-white font-semibold text-xs inline-flex items-center gap-2.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create Event</span>
          </button>

          {firstManageableEvent && (
            <Link
              href={`/organizer/events/${firstManageableEvent._id}`}
              onClick={() => setStudioDrawerOpen(false)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[#F8F5EE]/85 hover:bg-white/10 hover:text-white font-semibold text-xs inline-flex items-center gap-2.5"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>Attendees &amp; QR Check-In</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="pt-4 border-t border-white/15 space-y-2">
        <Link
          href="/become-organizer"
          className="px-3.5 py-2 rounded-2xl text-[#F8F5EE]/80 hover:bg-white/10 text-xs inline-flex items-center gap-2 w-full"
        >
          <ShieldCheck className="w-4 h-4 text-[#B5F261]" aria-hidden="true" />
          <span>Host Status: Approved</span>
        </Link>
        <Link
          href="/dashboard"
          className="block px-3.5 py-2.5 rounded-2xl border border-white/20 text-[#F8F5EE] hover:bg-white/10 text-xs font-semibold text-center"
        >
          Switch to Member Hub
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 pb-4 items-start">
      {/* Desktop Sticky Forest Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 sticky top-24 bg-[#123524] text-[#F8F5EE] rounded-3xl p-5 flex-col justify-between">
        {studioSidebarLinks}
      </aside>

      {/* Mobile Drawer */}
      {studioDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#0D261A]/65 flex">
          <div className="w-72 bg-[#123524] text-[#F8F5EE] min-h-full p-6 flex flex-col justify-between">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setStudioDrawerOpen(false)}
                aria-label="Close organizer menu"
                className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {studioSidebarLinks}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStudioDrawerOpen(true)}
              aria-label="Open organizer menu"
              className="lg:hidden w-10 h-10 rounded-full border border-[#123524]/15 bg-white flex items-center justify-center text-[#123524] cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div>
              <div className="hidden lg:block mb-1">
                <BackButton fallbackHref="/dashboard" label="Member Hub" />
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">
                Host Operations
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524]">
                Organizer Overview
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {firstManageableEvent && (
              <Link
                href={`/organizer/events/${firstManageableEvent._id}`}
                className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-[#123524]/20 bg-white text-[#123524] hover:bg-[#F8F5EE] text-xs font-bold"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>QR Scanner</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setFormModal({ open: true, event: null })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Event</span>
            </button>
          </div>
        </div>

        {/* KPI Row matching AI Studio OrganizerOverviewPage */}
        <section aria-label="Event summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#123524] text-[#F8F5EE] rounded-3xl p-5">
            <span className="text-xs text-[#F8F5EE]/70">Published Events</span>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#B5F261] mt-1.5 tabular-nums">
              {stats.published ?? 0}
            </p>
            <span className="text-xs text-[#F8F5EE]/65 mt-1 block tabular-nums">
              {stats.total ?? 0} total hosted
            </span>
          </div>

          <div className="bg-white border border-[#123524]/12 rounded-3xl p-5">
            <span className="text-xs text-[#123524]/65">Total Attendees</span>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-1.5 tabular-nums">
              {stats.totalBooked ?? 0}
            </p>
            <span className="text-xs text-[#123524]/60 mt-1 block tabular-nums">
              {stats.completed ?? 0} completed events
            </span>
          </div>

          <div className="bg-[#FDE69A] rounded-3xl p-5">
            <span className="text-xs text-[#123524]/75">Pending / Draft</span>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-1.5 tabular-nums">
              {(stats.pending || 0) + (stats.draft || 0)}
            </p>
            <span className="text-xs text-[#123524]/70 mt-1 block">Awaiting admin review</span>
          </div>

          <div className="bg-[#C6E9D1] rounded-3xl p-5">
            <span className="text-xs text-[#123524]/75">Completed</span>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#123524] mt-1.5 tabular-nums">
              {stats.completed ?? 0}
            </p>
            <span className="text-xs text-[#123524]/70 mt-1 block">Past community meetups</span>
          </div>
        </section>

        {/* Bookings, Attendance & Earnings Summary */}
        <section
          aria-label="Bookings and earnings summary"
          className="bg-white border border-[#123524]/12 rounded-3xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
              Booking Breakdown
            </p>
            <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
              {stats.bookings?.confirmed ?? stats.totalBooked ?? 0} Confirmed
            </p>
            <p className="text-xs text-[#123524]/70 tabular-nums">
              {stats.bookings?.pending ?? 0} pending payment · {stats.bookings?.cancelled ?? 0}{' '}
              cancelled
            </p>
          </div>

          <div className="space-y-1.5 md:border-l md:border-[#123524]/10 md:pl-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
              QR Attendance
            </p>
            <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
              {stats.bookings?.checkedIn ?? 0} Checked In
            </p>
            <p className="text-xs text-[#123524]/70 tabular-nums">
              {stats.bookings?.confirmed
                ? `${Math.round(((stats.bookings?.checkedIn || 0) / stats.bookings.confirmed) * 100)}% check-in rate`
                : 'Verified on-site attendance'}
            </p>
          </div>

          <div className="space-y-1.5 md:border-l md:border-[#123524]/10 md:pl-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
              Net Earnings (INR)
            </p>
            <p className="font-display text-xl font-extrabold text-[#123524] tabular-nums">
              {stats.earnings?.netEarnings ? formatPrice(stats.earnings.netEarnings) : '₹0'}
            </p>
            <p className="text-xs text-[#123524]/70 tabular-nums">
              Gross: {stats.earnings?.grossRevenue ? formatPrice(stats.earnings.grossRevenue) : '₹0'}{' '}
              · Fees: ₹0 · Refunds:{' '}
              {stats.earnings?.totalRefunded ? formatPrice(stats.earnings.totalRefunded) : '₹0'}
            </p>
          </div>
        </section>

        {/* Host Profile, Application Status & Recent Notifications */}
        <section
          aria-label="Host profile and notifications"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          <div className="lg:col-span-5 bg-white border border-[#123524]/12 rounded-3xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <AvatarPhoto
                src={user?.profilePicture}
                name={user?.fullName || 'Host'}
                sizeClass="w-12 h-12 text-sm"
                fallbackBgClass="bg-[#123524] text-[#B5F261]"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#123524] truncate">
                  {user?.fullName || 'Organizer'}
                </p>
                <p className="text-xs text-[#123524]/65 truncate">
                  {user?.city ? normalizeCityDisplay(user.city) : 'VibeMeet Host'} ·{' '}
                  {getHostApplicationMeta(hostApplication?.status || 'approved').label}
                </p>
              </div>
            </div>
            <Link
              href="/become-organizer"
              className="px-3.5 py-1.5 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#C6E9D1]/40 shrink-0"
            >
              Host Status
            </Link>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#123524]/12 rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#123524]/60">
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Recent Host Alerts</span>
              </span>
              <Link
                href="/notifications"
                className="text-xs font-bold text-[#123524] hover:underline"
              >
                View all →
              </Link>
            </div>
            {hostNotifications.length === 0 ? (
              <p className="text-xs text-[#123524]/65">
                Event approval updates, new bookings, and attendee alerts will appear here.
              </p>
            ) : (
              <div className="space-y-1.5">
                {hostNotifications.slice(0, 2).map((n) => (
                  <div
                    key={n._id}
                    className="flex items-center justify-between gap-3 text-xs text-[#123524]/85"
                  >
                    <span className="truncate font-medium">{n.title}</span>
                    <span className="text-[11px] text-[#123524]/55 shrink-0 tabular-nums">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {feedback.message && (
          <div
            role="status"
            className={`p-4 rounded-2xl text-sm font-medium flex flex-wrap items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#C6E9D1] text-[#123524]'
                : 'bg-[#FEE2E2] text-[#991B1B]'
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-bold transition-colors shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Review &amp; Approve in Admin Console</span>
              </Link>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <section className="bg-white border border-[#123524]/12 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
            }}
            className="relative flex-1 min-w-[220px] flex items-center gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <Search
                className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search your events..."
                className="w-full rounded-2xl bg-[#F8F5EE] border border-[#123524]/12 pl-10 pr-3.5 py-2.5 text-xs text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold hover:bg-[#1C4D35] cursor-pointer"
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
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filters.status === tab.value
                    ? 'bg-[#123524] text-[#F8F5EE]'
                    : 'bg-[#F8F5EE] text-[#123524]/75 hover:bg-[#C6E9D1]/60'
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
          <section className="bg-white border border-[#123524]/12 rounded-3xl overflow-hidden divide-y divide-[#123524]/10">
            {events.map((ev) => {
              const isMutable = !['cancelled', 'completed'].includes(ev.status);
              const hasStarted = new Date(ev.startDateTime) <= new Date();

              return (
                <article
                  key={ev._id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8F5EE]/50 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        value={ev.status}
                        label={ev.status === 'pending' ? 'Pending Approval' : undefined}
                      />
                      <span className="text-xs text-[#123524]/65">
                        {ev.category} · {ev.location?.city}
                      </span>
                      <span className="text-xs font-bold text-[#123524] tabular-nums">
                        {formatPrice(ev.price)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#123524] truncate">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-[#123524]/70 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="tabular-nums">{formatDateTime(ev.startDateTime)}</span>
                      <span className="inline-flex items-center font-semibold text-[#123524] tabular-nums">
                        <Users className="w-3.5 h-3.5 mr-1" />
                        {ev.bookedCount ?? 0} / {ev.capacity} booked
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/events/${ev._id}`}
                      className="px-3.5 py-1.5 rounded-full border border-[#123524]/15 text-[#123524] hover:bg-[#F8F5EE] text-xs font-semibold"
                    >
                      View
                    </Link>

                    <Link
                      href={`/organizer/events/${ev._id}`}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#C6E9D1] text-[#123524] hover:bg-[#B2DFC1] text-xs font-bold"
                    >
                      <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Manage &amp; Scan</span>
                    </Link>

                    {isMutable && !hasStarted && (
                      <button
                        type="button"
                        onClick={() => setFormModal({ open: true, event: ev })}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#123524]/15 text-[#123524] hover:bg-[#F8F5EE] text-xs font-semibold cursor-pointer"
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
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold cursor-pointer"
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
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[#991B1B] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-xs font-bold cursor-pointer"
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
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[#991B1B] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-xs font-bold cursor-pointer"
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
