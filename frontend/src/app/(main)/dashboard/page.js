'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/auth/ProtectedRoute.js';
import { useAuth } from '../../../context/AuthContext.js';
import { eventService } from '../../../services/event.service.js';
import { userService } from '../../../services/user.service.js';
import { mixerService } from '../../../services/mixer.service.js';
import notificationService from '../../../services/notification.service.js';
import reportService from '../../../services/report.service.js';
import organizerApplicationService from '../../../services/organizer-application.service.js';
import BackButton from '../../../components/common/BackButton.js';
import LoadingState, { CardSkeleton } from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import FeedbackPromptCard from '../../../components/events/FeedbackPromptCard.js';
import {
  Calendar,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  QrCode,
  X,
  Flag,
  HeartHandshake,
  Bell,
  Clock,
} from 'lucide-react';
import { formatDateTime, formatPrice } from '../../../utils/formatters.js';

function DashboardContent() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [completion, setCompletion] = useState(null);
  const [matchCount, setMatchCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [myReports, setMyReports] = useState([]);
  const [organizerAppStatus, setOrganizerAppStatus] = useState(null);
  const [bookingTab, setBookingTab] = useState('upcoming'); // 'upcoming' | 'pending' | 'past' | 'cancelled'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState({ type: null, message: '' });

  // QR Ticket Modal state matching QrTicketDesktop & QrTicketMobile
  const [ticketModal, setTicketModal] = useState({
    open: false,
    loading: false,
    error: '',
    data: null,
  });

  const fetchHubData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bookingsRes, completionRes, matchesRes, unreadRes, reportsRes, appRes] =
        await Promise.all([
          eventService.getMyBookings({ limit: 50 }),
          userService.getProfileCompletion().catch(() => null),
          mixerService.getMyMatches({ limit: 1 }).catch(() => null),
          notificationService.getUnreadCount().catch(() => null),
          reportService.getMyReports({ limit: 10 }).catch(() => null),
          organizerApplicationService.getMyApplications({ limit: 1 }).catch(() => null),
        ]);

      setBookings(bookingsRes?.data?.bookings || []);
      if (completionRes?.data?.completion) {
        setCompletion(completionRes.data.completion);
      }
      if (typeof matchesRes?.data?.pagination?.total === 'number') {
        setMatchCount(matchesRes.data.pagination.total);
      } else if (Array.isArray(matchesRes?.data?.matches)) {
        setMatchCount(matchesRes.data.matches.length);
      }
      if (typeof unreadRes?.data?.unreadCount === 'number') {
        setUnreadCount(unreadRes.data.unreadCount);
      }
      if (reportsRes?.data?.reports) {
        setMyReports(reportsRes.data.reports);
      }
      if (appRes?.data?.latestApplication) {
        setOrganizerAppStatus(appRes.data.latestApplication);
      }
    } catch (err) {
      setError(err?.message || 'Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHubData();
  }, [fetchHubData]);

  const handleOpenTicket = async (bookingId) => {
    setTicketModal({ open: true, loading: true, error: '', data: null });
    try {
      const res = await eventService.getBookingTicket(bookingId);
      setTicketModal({
        open: true,
        loading: false,
        error: '',
        data: res?.data || null,
      });
    } catch (err) {
      setTicketModal({
        open: true,
        loading: false,
        error: err.message || 'Unable to generate QR check-in ticket.',
        data: null,
      });
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setActionLoading(bookingId);
    setFeedback({ type: null, message: '' });

    try {
      await eventService.cancelBooking(bookingId);
      setFeedback({
        type: 'success',
        message: 'Booking cancelled successfully.',
      });
      fetchHubData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to cancel booking.',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const now = new Date();
  const upcomingBookings = bookings.filter((b) => {
    if (b.status !== 'confirmed') return false;
    if (!b.event?.endDateTime) return true;
    return new Date(b.event.endDateTime) > now;
  });

  const pendingPaymentBookings = bookings.filter((b) => b.status === 'pending_payment');

  const pastBookings = bookings.filter(
    (b) => b.status === 'confirmed' && b.event?.endDateTime && new Date(b.event.endDateTime) <= now
  );

  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

  const activeBookingsList =
    bookingTab === 'upcoming'
      ? upcomingBookings
      : bookingTab === 'pending'
      ? pendingPaymentBookings
      : bookingTab === 'past'
      ? pastBookings
      : cancelledBookings;

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Member';
  const initials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('')
    : 'VM';
  const completionPct = completion?.percentage ?? 0;

  return (
    <div className="flex flex-col gap-5 sm:gap-gutter-lg pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackButton fallbackHref="/events" />
          <span className="font-label text-label-md uppercase tracking-wider text-light-on-surface-variant">
            Member Hub
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'organizer' || user?.role === 'admin' ? (
            <Link
              href="/organizer"
              className="px-3.5 py-1.5 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-md transition-colors"
            >
              Organizer Studio
            </Link>
          ) : (
            <Link
              href="/become-organizer"
              className="px-3.5 py-1.5 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant hover:bg-secondary-90 font-label text-label-md transition-colors"
            >
              {organizerAppStatus?.status === 'pending'
                ? 'Organizer App: Pending'
                : 'Become an Organizer'}
            </Link>
          )}
        </div>
      </div>

      {/* Welcome Header + Profile Completion matching MemberHubDesktop & MemberHubMobile */}
      <section className="bg-deep-emerald text-light-on-primary rounded-xl p-5 sm:p-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-gutter-lg">
        <div className="flex items-center gap-3 sm:gap-4">
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.fullName}
              className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-primary-90 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-sage-secondary text-deep-emerald border-2 border-primary-90 flex items-center justify-center font-headline text-title-lg sm:text-headline-sm font-extrabold shrink-0">
              {initials}
            </div>
          )}
          <div>
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-primary">
              Welcome, {firstName}!
            </h1>
            <p className="font-body text-body-sm sm:text-body-md text-primary-95 mt-0.5">
              {user?.city || 'Your City'}
              {user?.locality ? `, ${user.locality}` : ''}
              {user?.connectionPreference ? ` · ${user.connectionPreference}` : ''}
              <span className="lg:hidden"> · {completionPct}% Profile Complete</span>
            </p>
          </div>
        </div>

        {/* Mobile thin progress bar */}
        <div className="lg:hidden w-full h-2 rounded-full bg-primary-10 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-primary transition-all duration-500"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        {/* Desktop Profile Completion Indicator box */}
        <div className="hidden lg:flex bg-primary-20 border border-primary-40 rounded-lg p-4 min-w-[280px] flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-primary">
              Profile Strength: {completionPct}%
            </span>
            <Link href="/profile" className="font-label text-label-sm text-primary-90 hover:underline">
              {completion?.isComplete ? 'View →' : 'Complete →'}
            </Link>
          </div>
          <div className="w-full h-2 rounded-full bg-primary-10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-primary transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-primary-95">
            {completion?.isComplete
              ? 'Your profile is 100% ready for upcoming mixers.'
              : completion?.missingFields?.length
              ? `Add ${completion.missingFields[0]} to boost your profile`
              : 'Keep your profile updated for better connections'}
          </span>
        </div>
      </section>

      {/* Shortcuts Strip matching MemberHubDesktop & MemberHubMobile */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md">
        <button
          type="button"
          onClick={() => {
            if (upcomingBookings[0]?._id) {
              handleOpenTicket(upcomingBookings[0]._id);
            } else {
              const el = document.getElementById('hub-bookings');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          className="text-left bg-light-surface-container border border-light-outline-variant hover:border-emerald-primary rounded-lg p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3 transition-colors"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-sage-secondary text-deep-emerald flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-title-md text-charcoal-text">QR Ticket</p>
            <p className="text-body-sm text-light-on-surface-variant tabular-nums">
              {upcomingBookings.length} active {upcomingBookings.length === 1 ? 'pass' : 'passes'}
            </p>
          </div>
        </button>

        <Link
          href="/matches"
          className="bg-light-surface-container border border-light-outline-variant hover:border-emerald-primary rounded-lg p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3 transition-colors"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-coral-95 text-coral-20 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-title-md text-charcoal-text">Mutual Matches</p>
            <p className="text-body-sm text-light-on-surface-variant tabular-nums">
              {matchCount} {matchCount === 1 ? 'connection' : 'connections'}
            </p>
          </div>
        </Link>

        <Link
          href="/notifications"
          className="bg-light-surface-container border border-light-outline-variant hover:border-emerald-primary rounded-lg p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3 transition-colors"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-tertiary-95 text-tertiary-20 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-title-md text-charcoal-text">Notifications</p>
            <p className="text-body-sm text-light-on-surface-variant tabular-nums">
              {unreadCount} unread
            </p>
          </div>
        </Link>

        <Link
          href="/events"
          className="bg-light-primary text-light-on-primary hover:bg-deep-emerald rounded-lg p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div>
            <p className="font-title text-title-md">Explore Events</p>
            <p className="text-body-sm text-primary-95">Find your next meetup</p>
          </div>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </Link>
      </section>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          role="status"
          className={`p-4 rounded-lg text-body-md flex items-center gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
              : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-deep-emerald shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-light-error shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Pending Payment Attention Banner */}
      {!loading && pendingPaymentBookings.length > 0 && bookingTab !== 'pending' && (
        <div
          role="status"
          className="p-4 rounded-lg bg-tertiary-95 border border-warm-amber/50 text-tertiary-20 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <Clock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-body-sm">
              <p className="font-semibold">
                You have {pendingPaymentBookings.length}{' '}
                {pendingPaymentBookings.length === 1
                  ? 'pending payment reservation'
                  : 'pending payment reservations'}
              </p>
              <p>
                These paid event holds are not confirmed yet and do not have QR tickets until
                verified payment is completed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBookingTab('pending')}
            className="px-3.5 py-1.5 rounded-md bg-light-surface-container border border-warm-amber/60 text-charcoal-text font-label text-label-md hover:bg-light-surface shrink-0"
          >
            View Pending ({pendingPaymentBookings.length})
          </button>
        </div>
      )}

      {/* Bookings & Activity Section matching MyHub & MyBookings Desktop/Mobile */}
      <section id="hub-bookings" className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-headline text-headline-md text-charcoal-text">My Bookings</h2>

          <div className="flex flex-wrap gap-1.5 p-1 rounded-md bg-light-surface-container border border-light-outline-variant">
            <button
              type="button"
              onClick={() => setBookingTab('upcoming')}
              className={`px-3 sm:px-4 py-1.5 rounded font-label text-label-sm sm:text-label-md transition-colors ${
                bookingTab === 'upcoming'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-charcoal-text'
              }`}
            >
              Upcoming ({upcomingBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingTab('pending')}
              className={`px-3 sm:px-4 py-1.5 rounded font-label text-label-sm sm:text-label-md transition-colors ${
                bookingTab === 'pending'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-charcoal-text'
              }`}
            >
              Pending Payment ({pendingPaymentBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingTab('past')}
              className={`px-3 sm:px-4 py-1.5 rounded font-label text-label-sm sm:text-label-md transition-colors ${
                bookingTab === 'past'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-charcoal-text'
              }`}
            >
              Past ({pastBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingTab('cancelled')}
              className={`px-3 sm:px-4 py-1.5 rounded font-label text-label-sm sm:text-label-md transition-colors ${
                bookingTab === 'cancelled'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-charcoal-text'
              }`}
            >
              Cancelled ({cancelledBookings.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load your bookings"
            message={error}
            onRetry={fetchHubData}
          />
        ) : activeBookingsList.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={
              bookingTab === 'upcoming'
                ? 'No upcoming booked events yet'
                : bookingTab === 'pending'
                ? 'No pending-payment reservations'
                : bookingTab === 'past'
                ? 'No past attended activities yet'
                : 'No cancelled bookings'
            }
            description={
              bookingTab === 'upcoming'
                ? 'Reserve a spot at a local run, climb, or workshop to get your QR check-in pass.'
                : bookingTab === 'pending'
                ? 'Unpaid reservations awaiting payment verification will appear here.'
                : 'Activities in this category will appear here.'
            }
            action={
              bookingTab === 'upcoming' ? (
                <Link
                  href="/events"
                  className="inline-flex items-center justify-center rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald px-5 py-2.5 font-label text-label-lg transition-colors"
                >
                  Explore Events
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-gutter-lg">
            {activeBookingsList.map((b) => {
              const eventItem = b.event;
              if (!eventItem) return null;
              const eventStartPassed =
                eventItem.startDateTime && new Date(eventItem.startDateTime) <= now;
              const eventEnded =
                eventItem.endDateTime && new Date(eventItem.endDateTime) <= now;
              const canCancel =
                (b.status === 'confirmed' || b.status === 'pending_payment') &&
                !b.checkedIn &&
                !eventStartPassed;
              const isPendingPayment = b.status === 'pending_payment';

              return (
                <article
                  key={b._id}
                  className="bg-light-surface-container border border-light-outline-variant rounded-lg p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">
                        {eventItem.category}
                      </span>
                      <Link href={`/events/${eventItem._id}`}>
                        <h3 className="font-title text-title-md sm:text-title-lg text-charcoal-text hover:text-light-primary transition-colors mt-0.5 line-clamp-1">
                          {eventItem.title}
                        </h3>
                      </Link>
                      <p className="font-body text-body-sm text-light-on-surface-variant mt-1 truncate">
                        {formatDateTime(eventItem.startDateTime)}
                        {eventItem.location?.city ? ` · ${eventItem.location.city}` : ''}
                        {eventItem.location?.address ? `, ${eventItem.location.address}` : ''}
                      </p>
                      <p className="font-label text-label-sm text-deep-emerald mt-1">
                        {formatPrice(eventItem.price)}
                      </p>
                    </div>

                    {b.status === 'cancelled' ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm shrink-0">
                        Cancelled
                      </span>
                    ) : isPendingPayment ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 border border-warm-amber/60 text-tertiary-20 font-label text-label-sm shrink-0">
                        Payment Pending
                      </span>
                    ) : b.checkedIn ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-deep-emerald font-label text-label-sm shrink-0">
                        {eventEnded ? 'Attended' : 'Checked In'}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm shrink-0">
                        Confirmed
                      </span>
                    )}
                  </header>

                  {isPendingPayment && (
                    <div className="p-3 rounded-md bg-tertiary-95 border border-warm-amber/40 text-tertiary-20 text-body-sm">
                      <p className="font-medium">
                        Payment verification required — online payment processing is not configured.
                      </p>
                      <p className="text-xs mt-0.5">
                        {b.paymentExpiresAt
                          ? `Temporary hold expires ${formatDateTime(b.paymentExpiresAt)}.`
                          : 'Unpaid reservations expire automatically to free up spots.'}{' '}
                        QR tickets are unavailable until payment is verified.
                      </p>
                    </div>
                  )}

                  {b.status === 'cancelled' && b.paymentStatus && b.paymentStatus !== 'not_required' && (
                    <p className="text-body-sm text-light-on-surface-variant">
                      {b.refundStatus === 'refunded'
                        ? `Simulated refund processed (${formatPrice(b.refundAmount)}).`
                        : b.paymentStatus === 'failed'
                        ? 'Payment failed — reserved spot released.'
                        : b.paymentStatus === 'cancelled'
                        ? 'Payment cancelled or reservation expired — spot released.'
                        : null}
                    </p>
                  )}

                  <footer className="flex flex-wrap items-center gap-2 pt-3 border-t border-light-outline-variant">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleOpenTicket(b._id)}
                        className={`px-3.5 py-2 rounded-md font-label text-label-md inline-flex items-center gap-1.5 transition-colors ${
                          b.checkedIn
                            ? 'bg-sage-secondary text-deep-emerald hover:bg-secondary-90'
                            : 'bg-light-primary text-light-on-primary hover:bg-deep-emerald'
                        }`}
                      >
                        <QrCode className="w-4 h-4" aria-hidden="true" />
                        <span>QR Ticket</span>
                      </button>
                    )}

                    {eventEnded && b.status === 'confirmed' && b.checkedIn && (
                      <Link
                        href={`/events/${eventItem._id}/mixer`}
                        className="px-3.5 py-2 rounded-md bg-coral-95 text-coral-20 border border-coral-90 hover:bg-coral-90 font-label text-label-md transition-colors"
                      >
                        24h Mixer
                      </Link>
                    )}

                    {eventEnded && b.status === 'confirmed' && !b.checkedIn && (
                      <span className="px-2.5 py-1.5 rounded-md bg-tertiary-95 text-tertiary-20 font-label text-label-sm">
                        QR Check-In Required
                      </span>
                    )}

                    <Link
                      href={`/events/${eventItem._id}`}
                      className="px-3.5 py-2 rounded-md border border-light-outline text-charcoal-text font-label text-label-md hover:bg-sage-secondary transition-colors"
                    >
                      View Details
                    </Link>

                    {canCancel ? (
                      <button
                        type="button"
                        disabled={actionLoading === b._id}
                        onClick={() => handleCancelBooking(b._id)}
                        className="ml-auto px-3 py-2 rounded-md text-light-error hover:bg-light-error-container font-label text-label-md disabled:opacity-45 transition-colors"
                      >
                        {actionLoading === b._id
                          ? 'Cancelling...'
                          : isPendingPayment
                          ? 'Cancel Reservation'
                          : 'Cancel Booking'}
                      </button>
                    ) : b.status === 'confirmed' && b.checkedIn ? (
                      <button
                        type="button"
                        disabled
                        title="Checked-in bookings cannot be cancelled"
                        className="ml-auto px-3 py-2 rounded-md text-light-on-surface-variant opacity-50 cursor-not-allowed font-label text-label-md"
                      >
                        Checked In
                      </button>
                    ) : null}
                  </footer>

                  {bookingTab === 'past' && eventEnded && b.status === 'confirmed' && b.checkedIn && (
                    <FeedbackPromptCard
                      eventId={eventItem._id}
                      eventTitle={eventItem.title}
                      hasEnded={eventEnded}
                      isAuthenticated
                      compact
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Preserved Section: User's Submitted Safety Reports */}
      {myReports.length > 0 && (
        <section className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
          <h3 className="font-label text-label-md text-charcoal-text uppercase tracking-wider flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-coral-match" aria-hidden="true" />
            <span>My Submitted Reports ({myReports.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myReports.map((rep) => (
              <div
                key={rep._id}
                className="p-4 bg-light-surface-container border border-light-outline-variant rounded-lg flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-title text-title-md text-charcoal-text truncate">
                    {rep.reason}
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                    Target: <span className="capitalize">{rep.targetType}</span> · Submitted{' '}
                    {formatDateTime(rep.createdAt)}
                  </p>
                </div>
                <StatusBadge value={rep.status} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* QR Ticket Modal matching QrTicketDesktop & QrTicketMobile */}
      {ticketModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-text/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Event Check-In Pass"
        >
          <div className="bg-light-surface-container border border-light-outline-variant rounded-xl max-w-md w-full shadow-[0_16px_36px_-8px_rgba(23,35,31,0.18)] overflow-hidden">
            <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-primary" aria-hidden="true" />
                <h3 className="font-title text-title-md text-charcoal-text">
                  Event Check-In Pass
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close ticket modal"
                onClick={() => setTicketModal({ open: false, loading: false, error: '', data: null })}
                className="p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6">
              {ticketModal.loading ? (
                <LoadingState message="Generating your QR check-in ticket..." />
              ) : ticketModal.error ? (
                <div className="p-4 rounded-lg bg-light-error-container border border-light-error/40 text-light-on-error-container text-body-sm">
                  {ticketModal.error}
                </div>
              ) : ticketModal.data ? (
                <div className="flex flex-col items-center text-center gap-5">
                  <div className="w-full flex items-start justify-between border-b border-light-outline-variant pb-4 text-left gap-3">
                    <div className="min-w-0">
                      {ticketModal.data.booking?.event?.category && (
                        <span className="font-label text-label-sm uppercase text-light-primary">
                          {ticketModal.data.booking.event.category}
                        </span>
                      )}
                      <h4 className="font-title text-title-lg text-charcoal-text line-clamp-2">
                        {ticketModal.data.booking?.event?.title}
                      </h4>
                      <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                        {formatDateTime(ticketModal.data.booking?.event?.startDateTime)}
                      </p>
                    </div>
                    {ticketModal.data.booking?.status === 'cancelled' ? (
                      <span className="px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm shrink-0">
                        Cancelled
                      </span>
                    ) : ticketModal.data.booking?.checkedIn ? (
                      <span className="px-3 py-1 rounded-full bg-primary-95 text-deep-emerald font-label text-label-sm shrink-0">
                        Checked In
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm shrink-0">
                        Valid Pass
                      </span>
                    )}
                  </div>

                  {ticketModal.data.qrCodeDataUrl && (
                    <div
                      className={`w-52 h-52 p-3 rounded-lg bg-light-surface border border-light-outline-variant flex items-center justify-center ${
                        ticketModal.data.booking?.status === 'cancelled' ? 'opacity-40' : ''
                      }`}
                    >
                      <img
                        src={ticketModal.data.qrCodeDataUrl}
                        alt="Event QR Check-In Code"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  <div className="w-full bg-sage-secondary border border-light-outline-variant rounded-md p-3">
                    <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                      Manual Check-In Code
                    </span>
                    <span className="font-mono text-mono-md text-deep-emerald tracking-widest">
                      {ticketModal.data.checkInCode}
                    </span>
                  </div>

                  {ticketModal.data.booking?.status === 'cancelled' ? (
                    <p className="text-body-sm text-light-error font-medium">
                      This booking was cancelled and is no longer valid for entry.
                    </p>
                  ) : ticketModal.data.booking?.checkedIn ? (
                    <p className="text-body-sm text-deep-emerald font-medium flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-primary shrink-0" />
                      <span>
                        Checked in on {formatDateTime(ticketModal.data.booking.checkedInAt)}. You are
                        eligible for the 24h mixer!
                      </span>
                    </p>
                  ) : (
                    <p className="text-body-sm text-light-on-surface-variant">
                      Present this QR pass to the organizer on arrival to unlock the 24-hour
                      post-event mixer.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
