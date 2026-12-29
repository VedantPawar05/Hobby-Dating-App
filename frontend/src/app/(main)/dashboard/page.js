'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import AvatarPhoto from '../../../components/common/AvatarPhoto.js';
import {
  PROFILE_COMPLETION_STEPS,
  calculateProfileCompletion,
} from '../../../components/profile/ProfileCompletionCard.js';
import LoadingState, { CardSkeleton } from '../../../components/common/LoadingState.js';
import { useDeferredLoading } from '../../../hooks/useDeferredLoading.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import StatusBadge from '../../../components/admin/StatusBadge.js';
import FeedbackPromptCard from '../../../components/events/FeedbackPromptCard.js';
import EventCard from '../../../components/events/EventCard.js';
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
  Sparkles,
  Bookmark,
  Trash2,
} from 'lucide-react';
import { formatDateTime, formatPrice } from '../../../utils/formatters.js';
import { getEventCoverImage } from '../../../constants/media.js';
import { normalizeCityDisplay, formatLocationLine } from '../../../utils/city.js';
import {
  normalizeGenderValue,
  normalizeConnectionPreferenceValue,
} from '../../../constants/categories.js';
import { getHostApplicationMeta } from '../../../constants/hostApplication.js';
import { getFriendlyErrorMessage } from '../../../utils/errors.js';

function DashboardContent() {
  const { user, profileCompletion, setProfileCompletion, updateUser } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [savedEvents, setSavedEvents] = useState([]);
  const [recommendedEvents, setRecommendedEvents] = useState([]);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [removingBookmarkId, setRemovingBookmarkId] = useState(null);
  const [matchCount, setMatchCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [myReports, setMyReports] = useState([]);
  const [organizerAppStatus, setOrganizerAppStatus] = useState(null);
  const [bookingTab, setBookingTab] = useState('upcoming');
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDeferredLoading(loading, 150);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState({ type: null, message: '' });

  const [ticketModal, setTicketModal] = useState({
    open: false,
    loading: false,
    error: '',
    data: null,
  });

  const mountedRef = useRef(true);
  const hubFetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!ticketModal.open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setTicketModal({ open: false, loading: false, error: '', data: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ticketModal.open]);

  const fetchHubData = useCallback(async () => {
    const seq = ++hubFetchSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const [
        bookingsRes,
        savedRes,
        completionRes,
        profileRes,
        matchesRes,
        unreadRes,
        notificationsRes,
        reportsRes,
        appRes,
        upcomingRes,
      ] = await Promise.all([
        eventService.getMyBookings({ limit: 50 }),
        eventService.getSavedEvents().catch(() => null),
        userService.getProfileCompletion().catch(() => null),
        userService.getProfile().catch(() => null),
        mixerService.getMyMatches({ limit: 1 }).catch(() => null),
        notificationService.getUnreadCount().catch(() => null),
        notificationService.getNotifications({ limit: 4 }).catch(() => null),
        reportService.getMyReports({ limit: 10 }).catch(() => null),
        organizerApplicationService.getMyApplications({ limit: 1 }).catch(() => null),
        eventService.getEvents({ limit: 12, timeframe: 'upcoming' }).catch(() => null),
      ]);

      if (!mountedRef.current || seq !== hubFetchSeqRef.current) return;

      const loadedBookings = bookingsRes?.data?.bookings || [];
      setBookings(loadedBookings);
      if (Array.isArray(savedRes?.data?.savedEvents)) {
        setSavedEvents(savedRes.data.savedEvents);
      }
      const activeProfile = profileRes?.data?.profile || user;
      if (profileRes?.data?.profile) {
        updateUser(profileRes.data.profile);
      }
      const resolvedCompletion = completionRes?.data?.completion || completionRes?.data || null;
      if (resolvedCompletion && typeof resolvedCompletion.percentage === 'number') {
        setProfileCompletion(resolvedCompletion);
      }
      if (typeof matchesRes?.data?.pagination?.total === 'number') {
        setMatchCount(matchesRes.data.pagination.total);
      } else if (Array.isArray(matchesRes?.data?.matches)) {
        setMatchCount(matchesRes.data.matches.length);
      }
      if (typeof unreadRes?.data?.unreadCount === 'number') {
        setUnreadCount(unreadRes.data.unreadCount);
      }
      if (Array.isArray(notificationsRes?.data?.notifications)) {
        setRecentNotifications(notificationsRes.data.notifications);
      }
      if (reportsRes?.data?.reports) {
        setMyReports(reportsRes.data.reports);
      }
      if (appRes?.data?.latestApplication) {
        setOrganizerAppStatus(appRes.data.latestApplication);
      }

      // Compute personalized recommendations from city + interests, excluding active bookings
      const bookedEventIds = new Set(
        loadedBookings
          .filter((b) => b.status === 'confirmed' || b.status === 'pending_payment')
          .map((b) => String(b.event?._id || b.event))
      );
      const userCity = normalizeCityDisplay(activeProfile?.city || '').toLowerCase();
      const userInterests = Array.isArray(activeProfile?.interests)
        ? activeProfile.interests.map((i) => String(i).toLowerCase())
        : [];
      const candidateEvents = (upcomingRes?.data?.events || []).filter(
        (ev) => !bookedEventIds.has(String(ev._id))
      );
      const scored = candidateEvents
        .map((ev) => {
          let score = 0;
          const evCity = normalizeCityDisplay(ev.location?.city || '').toLowerCase();
          const evCat = String(ev.category || '').toLowerCase();
          const evAct = String(ev.activityType || '').toLowerCase();
          if (userCity && evCity === userCity) score += 3;
          if (userInterests.some((int) => evCat.includes(int) || evAct.includes(int))) {
            score += 2;
          }
          return { ev, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((item) => item.ev);
      setRecommendedEvents(scored);
    } catch (err) {
      if (!mountedRef.current || seq !== hubFetchSeqRef.current) return;
      setError(
        getFriendlyErrorMessage(
          err,
          'Unable to load your bookings and hub summary right now. Please check your connection and try again.'
        )
      );
    } finally {
      if (mountedRef.current && seq === hubFetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [setProfileCompletion, updateUser]);

  useEffect(() => {
    fetchHubData();
  }, [fetchHubData]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleSync = (e) => {
      const { eventId, bookmarked } = e?.detail || {};
      if (!eventId) return;
      if (!bookmarked) {
        setSavedEvents((prev) =>
          prev.filter((item) => String(item.eventId) !== String(eventId))
        );
      } else {
        eventService
          .getSavedEvents()
          .then((res) => {
            if (mountedRef.current && Array.isArray(res?.data?.savedEvents)) {
              setSavedEvents(res.data.savedEvents);
            }
          })
          .catch(() => {});
      }
    };
    window.addEventListener('vibemeet:bookmarks-changed', handleSync);
    return () => window.removeEventListener('vibemeet:bookmarks-changed', handleSync);
  }, []);

  const handleRemoveBookmark = async (targetEventId, title) => {
    if (!targetEventId || removingBookmarkId) return;
    setRemovingBookmarkId(String(targetEventId));
    setFeedback({ type: null, message: '' });
    try {
      await eventService.unbookmarkEvent(targetEventId);
      setSavedEvents((prev) =>
        prev.filter((item) => String(item.eventId) !== String(targetEventId))
      );
      setFeedback({
        type: 'success',
        message: title ? `Removed "${title}" from Saved Events.` : 'Removed from Saved Events.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to remove bookmark right now.',
      });
    } finally {
      setRemovingBookmarkId(null);
    }
  };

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
  const effectiveCompletion = profileCompletion || calculateProfileCompletion(user);
  const completionPct = effectiveCompletion?.percentage ?? 0;

  return (
    <div className="space-y-6 pb-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackButton fallbackHref="/events" />
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'organizer' || user?.role === 'admin' ? (
            <Link
              href="/organizer"
              className="px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors"
            >
              Organizer Studio
            </Link>
          ) : (
            <Link
              href="/become-organizer"
              className="px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors"
            >
              {getHostApplicationMeta(organizerAppStatus?.status, user?.role).ctaLabel}
            </Link>
          )}
        </div>
      </div>

      {/* HERO GREETING CARD matching AI Studio MemberDashboardPage */}
      <section className="rounded-3xl bg-[#123524] text-[#F8F5EE] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <AvatarPhoto
            src={user?.profilePicture}
            name={user?.fullName || 'Member'}
            sizeClass="w-14 h-14 sm:w-16 sm:h-16 text-lg sm:text-xl"
            shapeClass="rounded-2xl"
            fallbackBgClass="bg-[#B5F261] text-[#123524]"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B5F261]">
              Member Hub
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
              Hey {firstName}, ready to get out there?
            </h1>
            <p className="text-xs sm:text-sm text-[#F8F5EE]/75 mt-1">
              {formatLocationLine(user?.city, user?.locality) || 'City not set'}
              {normalizeGenderValue(user?.gender)
                ? ` · ${normalizeGenderValue(user?.gender)}`
                : ''}
            </p>
            {normalizeConnectionPreferenceValue(user?.connectionPreference) && (
              <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
                Open to: {normalizeConnectionPreferenceValue(user?.connectionPreference)}
              </span>
            )}
          </div>
        </div>

        {/* Profile Strength Box */}
        <div className="rounded-3xl bg-white/10 border border-white/15 p-5 min-w-[260px] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#F8F5EE] tabular-nums">
              Profile Strength: {completionPct}%
            </span>
            <Link
              href={effectiveCompletion?.isComplete ? '/profile' : '/profile?tab=edit'}
              className="font-bold text-[#B5F261] hover:underline underline-offset-4"
            >
              {effectiveCompletion?.isComplete ? 'View →' : 'Complete →'}
            </Link>
          </div>
          <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B5F261] transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#F8F5EE]/75">
            {effectiveCompletion?.isComplete
              ? 'Your profile is ready for upcoming 24h mixers.'
              : effectiveCompletion?.missingFields?.length
                ? `Add ${PROFILE_COMPLETION_STEPS.find((s) => s.key === effectiveCompletion.missingFields[0])
                  ?.label || effectiveCompletion.missingFields[0]
                } to boost your profile`
                : 'Keep your profile updated for natural connections'}
          </p>
        </div>
      </section>

      {/* GUIDED PROFILE COMPLETION CHECKLIST */}
      {!loading && effectiveCompletion && !effectiveCompletion.isComplete && (
        <section
          aria-label="Guided profile completion checklist"
          className="bg-white rounded-3xl border border-[#123524]/12 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#123524]">
                Complete Your Profile ({completionPct}%)
              </h2>
              <p className="text-xs sm:text-sm text-[#123524]/70">
                Finish the remaining items below to unlock better connections at upcoming 24h mixers.
              </p>
            </div>
            <Link
              href="/profile?tab=edit"
              className="px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors"
            >
              Edit Profile →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PROFILE_COMPLETION_STEPS.map((step) => {
              const completed = Array.isArray(effectiveCompletion.completedFields)
                ? effectiveCompletion.completedFields.includes(step.key)
                : !effectiveCompletion.missingFields?.includes(step.key);
              return completed ? (
                <div
                  key={step.key}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F8F5EE] border border-[#123524]/8 text-xs text-[#123524]/70"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#123524] shrink-0" aria-hidden="true" />
                  <span className="truncate line-through">{step.label}</span>
                </div>
              ) : (
                <Link
                  key={step.key}
                  href={`/profile?tab=${step.tab}&field=${encodeURIComponent(step.key)}`}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FDE69A]/45 hover:bg-[#FDE69A]/75 border border-[#123524]/15 text-xs font-semibold text-[#123524] transition-colors"
                >
                  <span className="truncate">+ {step.label}</span>
                  <span className="text-[11px] font-bold text-[#123524]/70 shrink-0 tabular-nums">
                    +{step.weight}%
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* QUICK ACTION PILL STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            if (upcomingBookings[0]?._id) {
              handleOpenTicket(upcomingBookings[0]._id);
            } else {
              document.getElementById('hub-bookings')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          className="text-left bg-white rounded-3xl border border-[#123524]/12 hover:border-[#123524] p-5 flex items-center gap-3.5 transition-colors cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-[#123524]">QR Ticket</p>
            <p className="text-xs text-[#123524]/65 tabular-nums">
              {upcomingBookings.length} active {upcomingBookings.length === 1 ? 'pass' : 'passes'}
            </p>
          </div>
        </button>

        <Link
          href="/matches"
          className="bg-white rounded-3xl border border-[#123524]/12 hover:border-[#123524] p-5 flex items-center gap-3.5 transition-colors"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#F6C5CC] text-[#123524] flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-[#123524]">Mutual Matches</p>
            <p className="text-xs text-[#123524]/65 tabular-nums">
              {matchCount} {matchCount === 1 ? 'connection' : 'connections'}
            </p>
          </div>
        </Link>

        <Link
          href="/notifications"
          className="bg-white rounded-3xl border border-[#123524]/12 hover:border-[#123524] p-5 flex items-center gap-3.5 transition-colors"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-[#123524]">Notifications</p>
            <p className="text-xs text-[#123524]/65 tabular-nums">{unreadCount} unread</p>
          </div>
        </Link>

        <Link
          href="/events"
          className="rounded-3xl bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] p-5 flex items-center justify-between gap-3 transition-colors"
        >
          <div>
            <p className="font-display text-sm font-extrabold">Explore Events</p>
            <p className="text-xs text-[#123524]/75">Find your next meetup</p>
          </div>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </Link>
      </section>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-sm font-semibold flex items-center gap-2.5 ${feedback.type === 'success'
            ? 'bg-[#C6E9D1] text-[#123524]'
            : 'bg-[#FEE2E2] text-[#991B1B]'
            }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Pending Payment Attention Banner */}
      {!loading && pendingPaymentBookings.length > 0 && bookingTab !== 'pending' && (
        <div
          role="status"
          className="p-5 rounded-3xl bg-[#FDE69A] text-[#123524] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold">
                You have {pendingPaymentBookings.length}{' '}
                {pendingPaymentBookings.length === 1
                  ? 'pending payment reservation'
                  : 'pending payment reservations'}
              </p>
              <p className="text-[#123524]/80">
                These paid event holds are not confirmed yet and do not have QR tickets until
                verified payment is completed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBookingTab('pending')}
            className="px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold shrink-0 cursor-pointer"
          >
            View Pending ({pendingPaymentBookings.length})
          </button>
        </div>
      )}

      {/* Bookings & Activity Section */}
      <section id="hub-bookings" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#123524]">My Bookings</h2>

          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#123524]/12 max-w-full overflow-x-auto no-scrollbar">
            {[
              { id: 'upcoming', label: `Upcoming (${upcomingBookings.length})` },
              { id: 'pending', label: `Pending Payment (${pendingPaymentBookings.length})` },
              { id: 'past', label: `Past (${pastBookings.length})` },
              { id: 'cancelled', label: `Cancelled (${cancelledBookings.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBookingTab(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${bookingTab === tab.id
                  ? 'bg-[#123524] text-[#F8F5EE]'
                  : 'text-[#123524]/75 hover:text-[#123524]'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && bookings.length === 0 ? (
          showSkeleton ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="min-h-[340px]" aria-hidden="true" />
          )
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
                ? 'No upcoming bookings yet'
                : bookingTab === 'pending'
                  ? 'No payment-pending bookings'
                  : bookingTab === 'past'
                    ? 'No attended activities yet'
                    : 'No cancelled bookings'
            }
            description={
              bookingTab === 'upcoming'
                ? 'Reserve a spot at a local run, climb, or workshop to get your QR ticket.'
                : bookingTab === 'pending'
                  ? 'Paid bookings awaiting payment confirmation will appear here.'
                  : bookingTab === 'past'
                    ? 'Completed activities you attended will appear here with mixer access and feedback.'
                    : 'Bookings you cancel or unpaid holds that expire will appear here.'
            }
            action={
              bookingTab === 'upcoming' ? (
                <Link
                  href="/events"
                  className="inline-flex items-center justify-center rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] px-6 py-3 text-sm font-bold transition-colors"
                >
                  Explore Events
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                  className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-col justify-between gap-4"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <Link href={`/events/${eventItem._id}`} className="shrink-0">
                        <img
                          src={getEventCoverImage(eventItem)}
                          alt={eventItem.title}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover bg-[#EFECE3] border border-[#123524]/10"
                        />
                      </Link>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                          {eventItem.category}
                        </span>
                        <Link href={`/events/${eventItem._id}`}>
                          <h3 className="font-display text-lg font-bold text-[#123524] hover:underline mt-0.5 line-clamp-1">
                            {eventItem.title}
                          </h3>
                        </Link>
                        <p className="text-xs text-[#123524]/70 mt-1 truncate">
                          {formatDateTime(eventItem.startDateTime)}
                          {eventItem.location?.city ? ` · ${eventItem.location.city}` : ''}
                        </p>
                        <p className="text-xs font-bold text-[#123524] mt-1 tabular-nums">
                          {formatPrice(eventItem.price)} · 1 × Standard Pass
                        </p>
                        <p className="text-[11px] text-[#123524]/60 mt-0.5 tabular-nums">
                          Ref #{String(b._id || '').slice(-6).toUpperCase()}
                          {b.bookedAt ? ` · Booked ${formatDateTime(b.bookedAt)}` : ''}
                          {b.paymentStatus === 'succeeded' && Number(b.amountPaid || 0) > 0
                            ? ` · Paid ${formatPrice(b.amountPaid)}`
                            : b.paymentStatus === 'not_required'
                              ? ' · Free Entry'
                              : ''}
                        </p>
                      </div>
                    </div>

                    {b.status === 'cancelled' ? (
                      <span className="px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold shrink-0">
                        Cancelled
                      </span>
                    ) : isPendingPayment ? (
                      <span className="px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold shrink-0">
                        Payment Pending
                      </span>
                    ) : b.checkedIn ? (
                      <span className="px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold shrink-0">
                        {eventEnded ? 'Attended' : 'Checked In'}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold shrink-0">
                        Confirmed
                      </span>
                    )}
                  </header>

                  {isPendingPayment && (
                    <div className="p-3.5 rounded-2xl bg-[#FDE69A]/70 text-[#123524] text-xs space-y-0.5">
                      <p className="font-bold">
                        Payment verification pending — online checkout is not yet available.
                      </p>
                      <p>
                        {b.paymentExpiresAt
                          ? `Temporary hold expires ${formatDateTime(b.paymentExpiresAt)}.`
                          : 'Unpaid reservations expire automatically to free up spots.'}{' '}
                        QR tickets unlock only after verified payment.
                      </p>
                    </div>
                  )}

                  {b.status === 'cancelled' && b.paymentStatus && b.paymentStatus !== 'not_required' && (
                    <p className="text-xs text-[#123524]/70">
                      {b.refundStatus === 'refunded'
                        ? `Refund recorded (${formatPrice(b.refundAmount)}).`
                        : b.paymentStatus === 'failed'
                          ? 'Payment failed — reserved spot released.'
                          : b.paymentStatus === 'cancelled'
                            ? 'Payment cancelled or reservation expired — spot released.'
                            : null}
                    </p>
                  )}

                  <footer className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#123524]/10">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleOpenTicket(b._id)}
                        className="px-4 py-2 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View QR Ticket</span>
                      </button>
                    )}

                    {eventEnded && b.status === 'confirmed' && b.checkedIn && (
                      <>
                        <Link
                          href={`/events/${eventItem._id}/mixer`}
                          className="px-4 py-2 rounded-full bg-[#F7BA89] text-[#123524] hover:bg-[#F5AA6E] text-xs font-bold inline-flex items-center gap-1 transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>24h Mixer</span>
                        </Link>
                        <Link
                          href={`/events/${eventItem._id}#feedback`}
                          className="px-4 py-2 rounded-full bg-[#C6E9D1] text-[#123524] hover:bg-[#B2DFC1] text-xs font-bold transition-colors"
                        >
                          Share Feedback
                        </Link>
                      </>
                    )}

                    {eventEnded && b.status === 'confirmed' && !b.checkedIn && (
                      <span className="px-3 py-1.5 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-semibold">
                        QR Check-In Required
                      </span>
                    )}

                    <Link
                      href={`/events/${eventItem._id}`}
                      className="px-4 py-2 rounded-full border border-[#123524]/15 text-[#123524] text-xs font-semibold hover:bg-[#F8F5EE] transition-colors"
                    >
                      Details
                    </Link>

                    {canCancel ? (
                      <button
                        type="button"
                        disabled={actionLoading === b._id}
                        onClick={() => handleCancelBooking(b._id)}
                        className="ml-auto px-3.5 py-2 rounded-full text-[#991B1B] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-xs font-bold disabled:opacity-45 cursor-pointer transition-colors"
                      >
                        {actionLoading === b._id
                          ? 'Cancelling...'
                          : isPendingPayment
                            ? 'Cancel Hold'
                            : 'Cancel'}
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

      {/* Submitted Safety Reports */}
      {myReports.length > 0 && (
        <section className="pt-4 border-t border-[#123524]/10 space-y-3">
          <h3 className="text-xs font-bold text-[#123524] uppercase tracking-wider flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-[#BA1A1A]" aria-hidden="true" />
            <span>My Submitted Reports ({myReports.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myReports.map((rep) => (
              <div
                key={rep._id}
                className="p-4 bg-white border border-[#123524]/12 rounded-2xl flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#123524] truncate">
                    {rep.reason}
                  </p>
                  <p className="text-xs text-[#123524]/65 mt-0.5">
                    Target: <span className="capitalize">{rep.targetType}</span> ·{' '}
                    {formatDateTime(rep.createdAt)}
                  </p>
                </div>
                <StatusBadge value={rep.status} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Events Section */}
      <section id="hub-saved" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#123524]" aria-hidden="true" />
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#123524]">
              Saved Events ({savedEvents.length})
            </h2>
          </div>
          <Link
            href="/events"
            className="text-xs font-bold text-[#123524] hover:underline underline-offset-4"
          >
            Browse more activities →
          </Link>
        </div>

        {loading && savedEvents.length === 0 ? (
          showSkeleton ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="min-h-[120px]" aria-hidden="true" />
          )
        ) : savedEvents.length === 0 ? (
          <div className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-[#123524]">No saved events yet</p>
              <p className="text-xs text-[#123524]/70">
                Tap Save on any Explore event card or event page to revisit it later.
              </p>
            </div>
            <Link
              href="/events"
              className="px-4 py-2 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-xs font-bold text-[#123524] hover:bg-[#C6E9D1]/50 transition-colors"
            >
              Explore Events
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedEvents.map((item) => {
              const ev = item.event;
              const isAvailable = item.availabilityStatus === 'available' && ev;
              const statusLabel =
                item.availabilityStatus === 'removed'
                  ? 'Event Removed'
                  : item.availabilityStatus === 'expired'
                    ? 'Past Event'
                    : item.availabilityStatus === 'unavailable'
                      ? 'Unavailable'
                      : null;

              return (
                <article
                  key={item._id}
                  className="bg-white border border-[#123524]/12 rounded-3xl p-5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev?.category && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F8F5EE] text-[#123524] text-[11px] font-semibold">
                          {ev.category}
                        </span>
                      )}
                      {statusLabel && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[11px] font-bold">
                          {statusLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#123524] truncate">
                      {ev?.title || 'This event is no longer available'}
                    </h3>
                    {ev ? (
                      <p className="text-xs text-[#123524]/70 tabular-nums">
                        {formatDateTime(ev.startDateTime)}
                        {ev.location?.city ? ` · ${normalizeCityDisplay(ev.location.city)}` : ''}
                        {typeof ev.price === 'number' ? ` · ${formatPrice(ev.price)}` : ''}
                      </p>
                    ) : (
                      <p className="text-xs text-[#123524]/60">
                        The organizer removed this listing. You can safely remove this bookmark.
                      </p>
                    )}
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      {isAvailable && (
                        <Link
                          href={`/events/${ev._id}`}
                          className="text-xs font-bold text-[#123524] underline underline-offset-4"
                        >
                          View Details
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={removingBookmarkId === String(item.eventId)}
                        onClick={() => handleRemoveBookmark(item.eventId, ev?.title)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {removingBookmarkId === String(item.eventId) ? 'Removing...' : 'Remove'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended For You Section */}
      <section id="hub-recommended" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#123524]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#123524]">
                Recommended For You
              </h2>
              <p className="text-xs text-[#123524]/65">
                Matched to your city{user?.city ? ` (${normalizeCityDisplay(user.city)})` : ''} and
                interests
              </p>
            </div>
          </div>
          <Link
            href="/events"
            className="text-xs font-bold text-[#123524] hover:underline underline-offset-4"
          >
            Explore all events →
          </Link>
        </div>

        {loading && recommendedEvents.length === 0 ? (
          showSkeleton ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <CardSkeleton />
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="min-h-[120px]" aria-hidden="true" />
          )
        ) : recommendedEvents.length === 0 ? (
          <div className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-[#123524]">
                No new recommendations right now
              </p>
              <p className="text-xs text-[#123524]/70">
                Update your city and interests in your profile or browse all upcoming events.
              </p>
            </div>
            <Link
              href="/profile?tab=edit"
              className="px-4 py-2 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-xs font-bold text-[#123524] hover:bg-[#C6E9D1]/50 transition-colors"
            >
              Update Interests
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {recommendedEvents.map((evt) => (
              <EventCard
                key={evt._id}
                event={evt}
                isBookmarked={savedEvents.some((s) => String(s.eventId) === String(evt._id))}
                onToggleBookmark={async (targetEv, currentlySaved) => {
                  if (currentlySaved) {
                    await handleRemoveBookmark(targetEv._id, targetEv.title);
                  } else {
                    await eventService.bookmarkEvent(targetEv._id);
                    fetchHubData();
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Notifications Section */}
      <section id="hub-notifications" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#123524]" aria-hidden="true" />
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#123524]">
              Recent Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
            </h2>
          </div>
          <Link
            href="/notifications"
            className="text-xs font-bold text-[#123524] hover:underline underline-offset-4"
          >
            View all notifications →
          </Link>
        </div>

        {recentNotifications.length === 0 ? (
          <div className="bg-white border border-[#123524]/12 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-[#123524]">All caught up</p>
              <p className="text-xs text-[#123524]/70">
                Booking confirmations, payment updates, reminders, and match alerts appear here.
              </p>
            </div>
            <Link
              href="/notifications"
              className="px-4 py-2 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-xs font-bold text-[#123524] hover:bg-[#C6E9D1]/50 transition-colors"
            >
              Manage Alerts
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {recentNotifications.map((notif) => (
              <article
                key={notif._id}
                className={`p-4 rounded-2xl border transition-colors flex items-start justify-between gap-3 ${
                  notif.isRead
                    ? 'bg-white border-[#123524]/12'
                    : 'bg-[#C6E9D1]/30 border-[#123524]/25'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#123524] shrink-0" />
                    )}
                    <p className="font-display text-sm font-bold text-[#123524] truncate">
                      {notif.title}
                    </p>
                  </div>
                  <p className="text-xs text-[#123524]/75 line-clamp-2">{notif.message}</p>
                  <p className="text-[11px] text-[#123524]/55 tabular-nums">
                    {formatDateTime(notif.createdAt)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {notif.link && (
                    <Link
                      href={notif.link}
                      className="text-xs font-bold text-[#123524] hover:underline"
                    >
                      Open
                    </Link>
                  )}
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={async () => {
                        await notificationService.markAsRead(notif._id).catch(() => null);
                        setRecentNotifications((prev) =>
                          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
                        );
                        setUnreadCount((c) => Math.max(0, c - 1));
                      }}
                      className="text-[11px] font-semibold text-[#123524]/70 hover:text-[#123524] cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* QR Ticket Modal */}
      {ticketModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D261A]/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Event Check-In Pass"
        >
          <div className="bg-white border border-[#123524]/15 rounded-[28px] max-w-md w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#123524] text-[#F8F5EE] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#B5F261]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold">Event Check-In Pass</h3>
              </div>
              <button
                type="button"
                aria-label="Close ticket modal"
                onClick={() => setTicketModal({ open: false, loading: false, error: '', data: null })}
                className="p-1.5 rounded-full text-[#F8F5EE]/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6">
              {ticketModal.loading ? (
                <LoadingState message="Generating your QR check-in ticket..." />
              ) : ticketModal.error ? (
                <div className="p-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold">
                  {ticketModal.error}
                </div>
              ) : ticketModal.data ? (
                <div className="flex flex-col items-center text-center gap-5">
                  <div className="w-full flex items-start justify-between border-b border-[#123524]/10 pb-4 text-left gap-3">
                    <div className="min-w-0">
                      {ticketModal.data.booking?.event?.category && (
                        <span className="text-[11px] font-bold uppercase text-[#123524]/60">
                          {ticketModal.data.booking.event.category}
                        </span>
                      )}
                      <h4 className="font-display text-lg font-bold text-[#123524] line-clamp-2">
                        {ticketModal.data.booking?.event?.title}
                      </h4>
                      <p className="text-xs text-[#123524]/65 mt-0.5">
                        {formatDateTime(ticketModal.data.booking?.event?.startDateTime)}
                      </p>
                    </div>
                    {ticketModal.data.booking?.status === 'cancelled' ? (
                      <span className="px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold shrink-0">
                        Cancelled
                      </span>
                    ) : ticketModal.data.booking?.checkedIn ? (
                      <span className="px-3 py-1 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold shrink-0">
                        Checked In
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold shrink-0">
                        Valid Pass
                      </span>
                    )}
                  </div>

                  {ticketModal.data.qrCodeDataUrl && (
                    <div
                      className={`w-52 h-52 p-3 rounded-3xl bg-[#F8F5EE] border border-[#123524]/12 flex items-center justify-center ${ticketModal.data.booking?.status === 'cancelled' ? 'opacity-40' : ''
                        }`}
                    >
                      <img
                        src={ticketModal.data.qrCodeDataUrl}
                        alt="Event QR Check-In Code"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  <div className="w-full bg-[#F8F5EE] border border-[#123524]/12 rounded-2xl p-3.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                      Manual Check-In Code
                    </span>
                    <span className="font-mono-num text-base font-bold text-[#123524] tracking-widest">
                      {ticketModal.data.checkInCode}
                    </span>
                  </div>

                  {ticketModal.data.booking?.status === 'cancelled' ? (
                    <p className="text-xs text-[#991B1B] font-semibold">
                      This booking was cancelled and is no longer valid for entry.
                    </p>
                  ) : ticketModal.data.booking?.checkedIn ? (
                    <p className="text-xs text-[#123524] font-semibold flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#123524] shrink-0" />
                      <span>
                        Checked in on {formatDateTime(ticketModal.data.booking.checkedInAt)}. You
                        are eligible for the 24h mixer!
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-[#123524]/70">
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
