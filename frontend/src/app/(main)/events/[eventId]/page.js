'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../../context/AuthContext.js';
import { eventService } from '../../../../services/event.service.js';
import { paymentService } from '../../../../services/payment.service.js';
import { userService } from '../../../../services/user.service.js';
import Button from '../../../../components/common/Button.js';
import BackButton from '../../../../components/common/BackButton.js';
import AvatarPhoto from '../../../../components/common/AvatarPhoto.js';
import LoadingState from '../../../../components/common/LoadingState.js';
import ErrorState from '../../../../components/common/ErrorState.js';
import Modal from '../../../../components/common/Modal.js';
import ReportModal from '../../../../components/common/ReportModal.js';
import PublicProfileModal from '../../../../components/profile/PublicProfileModal.js';
import FeedbackPromptCard from '../../../../components/events/FeedbackPromptCard.js';
import IcebreakerCard from '../../../../components/events/IcebreakerCard.js';
import { getCategoryFallbackImage } from '../../../../constants/media.js';
import {
  formatDateTime,
  formatPrice,
  getAvailableSlots,
} from '../../../../utils/formatters.js';
import { normalizeCityDisplay } from '../../../../utils/city.js';
import { getFriendlyErrorMessage } from '../../../../utils/errors.js';
import {
  Bookmark,
  Calendar,
  MapPin,
  Users,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  QrCode,
  Clock,
  Flag,
  CreditCard,
} from 'lucide-react';

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [existingBooking, setExistingBooking] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);
  const [paymentCapabilities, setPaymentCapabilities] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [error, setError] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null);
  const [feedback, setFeedback] = useState({ type: null, message: '' });
  const [reportTarget, setReportTarget] = useState(null);
  const [hostProfileOpen, setHostProfileOpen] = useState(false);
  const [blockedIds, setBlockedIds] = useState([]);
  const [useFallback, setUseFallback] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  const loadEvent = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    setUseFallback(false);
    setFallbackFailed(false);

    try {
      const res = await eventService.getEventById(eventId);
      if (res?.data?.event) {
        setEvent(res.data.event);
      } else {
        setErrorStatus(404);
        setError('This activity may have been removed or is no longer available.');
      }
    } catch (err) {
      setErrorStatus(err?.status ?? null);
      setError(
        getFriendlyErrorMessage(
          err,
          err?.status === 404
            ? 'This activity may have been removed or is no longer available.'
            : 'Unable to load event details right now. Please try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  const checkUserBooking = useCallback(async () => {
    if (!isAuthenticated) {
      setExistingBooking(null);
      setPendingPayment(null);
      return;
    }
    try {
      const [res, blockedRes] = await Promise.all([
        eventService.getMyBookings({ limit: 50 }),
        userService.getBlockedUsers({ limit: 100 }).catch(() => null),
      ]);
      if (Array.isArray(blockedRes?.data?.blockedUsers)) {
        setBlockedIds(blockedRes.data.blockedUsers.map((u) => u._id));
      }
      if (res?.data?.bookings) {
        const found = res.data.bookings.find(
          (b) =>
            (b.event?._id === eventId || b.event === eventId) &&
            (b.status === 'confirmed' || b.status === 'pending_payment')
        );
        setExistingBooking(found || null);

        if (found?.status === 'pending_payment') {
          const [txRes, cfgRes] = await Promise.all([
            paymentService
              .getMyTransactions({ bookingId: found._id, status: 'created', limit: 1 })
              .catch(() => null),
            paymentService.getConfig().catch(() => null),
          ]);
          setPendingPayment(txRes?.data?.transactions?.[0] || null);
          if (cfgRes?.data) {
            setPaymentCapabilities(cfgRes.data);
          }
        } else {
          setPendingPayment(null);
        }
      }
    } catch {
      // Ignore background booking lookup errors
    }
  }, [isAuthenticated, eventId]);

  useEffect(() => {
    loadEvent();
    checkUserBooking();
  }, [loadEvent, checkUserBooking]);

  useEffect(() => {
    if (!isAuthenticated || !eventId) {
      setIsBookmarked(false);
      return;
    }
    let active = true;
    eventService
      .getSavedEvents()
      .then((res) => {
        if (!active) return;
        const saved = res?.data?.savedEvents || [];
        setIsBookmarked(saved.some((item) => String(item.eventId) === String(eventId)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, eventId]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleSync = (e) => {
      if (String(e?.detail?.eventId) === String(eventId)) {
        setIsBookmarked(Boolean(e.detail.bookmarked));
      }
    };
    window.addEventListener('vibemeet:bookmarks-changed', handleSync);
    return () => window.removeEventListener('vibemeet:bookmarks-changed', handleSync);
  }, [eventId]);

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/events/${eventId}`);
      return;
    }
    if (bookmarkBusy) return;
    setBookmarkBusy(true);
    setFeedback({ type: null, message: '' });
    try {
      if (isBookmarked) {
        await eventService.unbookmarkEvent(eventId);
        setIsBookmarked(false);
        setFeedback({ type: 'success', message: 'Event removed from Saved Events.' });
      } else {
        await eventService.bookmarkEvent(eventId);
        setIsBookmarked(true);
        setFeedback({ type: 'success', message: 'Event saved to Saved Events in My Hub.' });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update bookmark right now.',
      });
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleBookEvent = async () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/events/${eventId}`);
      return;
    }

    setBookingLoading(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await eventService.bookEvent(eventId);
      const createdBooking = res?.data?.booking;
      const requiresPayment = Boolean(res?.data?.requiresPayment);
      const paymentOrder = res?.data?.payment || null;
      const capabilities = res?.data?.paymentCapabilities || null;

      if (capabilities) {
        setPaymentCapabilities(capabilities);
      }

      if (createdBooking) {
        setExistingBooking(createdBooking);

        if (requiresPayment || createdBooking.status === 'pending_payment') {
          setPendingPayment(paymentOrder);
          setPaymentModalOpen(true);
          setFeedback({
            type: 'warning',
            message:
              'Spot temporarily held (Payment Pending). Online payments are not yet enabled—this paid booking cannot be confirmed until payment verification is completed.',
          });
        } else {
          setPendingPayment(null);
          setFeedback({
            type: 'success',
            message: 'Your spot is confirmed! View your QR ticket before arriving.',
          });
        }

        loadEvent();
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not complete booking. Please try again.',
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!existingBooking?._id) return;

    const wasPendingPayment = existingBooking.status === 'pending_payment';
    setBookingLoading(true);
    setFeedback({ type: null, message: '' });

    try {
      if (wasPendingPayment && pendingPayment?._id) {
        await paymentService.cancelPendingPayment(
          pendingPayment._id,
          'Attendee cancelled pending reservation'
        );
      } else {
        await eventService.cancelBooking(existingBooking._id);
      }
      setExistingBooking(null);
      setPendingPayment(null);
      setPaymentModalOpen(false);
      setFeedback({
        type: 'success',
        message: wasPendingPayment
          ? 'Pending reservation cancelled and event spot released.'
          : 'Your booking has been cancelled.',
      });
      loadEvent();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to cancel booking. Please try again.',
      });
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20">
        <LoadingState message="Loading event details..." />
      </div>
    );
  }

  if (error || !event) {
    const isNotFound = errorStatus === 404 || (!error && !event);
    return (
      <div className="py-16">
        <ErrorState
          title={isNotFound ? 'Activity Not Found' : 'Could not load event details'}
          message={error || 'The requested event does not exist.'}
          onRetry={() => {
            loadEvent();
            checkUserBooking();
          }}
          secondaryAction={
            <Link href="/events">
              <Button variant="outline" size="md">
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to Events
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const {
    title,
    description,
    category,
    activityType,
    coverImage,
    location,
    startDateTime,
    endDateTime,
    capacity = 0,
    bookedCount = 0,
    price = 0,
    organizer,
  } = event;

  const availableSlots = getAvailableSlots(bookedCount, capacity);
  const fillPercent = capacity > 0 ? Math.min(100, Math.round((bookedCount / capacity) * 100)) : 0;
  const isFull = capacity > 0 && availableSlots === 0;
  const isPast = new Date(startDateTime) <= new Date();
  const hasEnded = endDateTime ? new Date(endDateTime) <= new Date() : false;
  const mixerExpiresAtMs = endDateTime
    ? new Date(endDateTime).getTime() + 24 * 60 * 60 * 1000
    : 0;
  const isMixerWindowActive = hasEnded && Date.now() < mixerExpiresAtMs;
  const isOwner = user && organizer?._id === user._id;
  const isPendingPayment = existingBooking?.status === 'pending_payment';
  const isConfirmedBooking = existingBooking?.status === 'confirmed';
  const canCancelBooking = Boolean(existingBooking) && !existingBooking.checkedIn && !isPast;

  return (
    <div className="max-w-6xl mx-auto py-1 sm:py-3 pb-24 sm:pb-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallbackHref="/events" label="Back to Events" />
        {!isOwner && (
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                router.push(`/login?redirect=/events/${eventId}`);
                return;
              }
              setReportTarget({ targetType: 'event', targetId: eventId, targetLabel: title });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524]/75 hover:text-[#991B1B] hover:border-[#BA1A1A]/30 cursor-pointer transition-colors"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Report Event</span>
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          role="status"
          className={`p-4 rounded-2xl border text-sm font-medium flex items-start gap-2.5 ${feedback.type === 'success'
            ? 'bg-[#C6E9D1] border-[#123524]/20 text-[#123524]'
            : feedback.type === 'warning'
              ? 'bg-[#FDE69A] border-[#123524]/20 text-[#123524]'
              : 'bg-[#FEE2E2] border-[#BA1A1A]/30 text-[#991B1B]'
            }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* AI Studio Two-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT COLUMN (Cover, Title, Meta, Description, Host Bio, Feedback) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-3xl overflow-hidden border border-[#123524]/12 bg-white">
            <div className="h-64 sm:h-80 w-full relative overflow-hidden bg-[#123524]/10">
              {!fallbackFailed ? (
                <img
                  src={coverImage && !useFallback ? coverImage : getCategoryFallbackImage(category)}
                  alt={title}
                  onError={() => {
                    if (coverImage && !useFallback) {
                      setUseFallback(true);
                    } else {
                      setFallbackFailed(true);
                    }
                  }}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1C4D35] to-[#0D261A] flex items-end p-6 text-white">
                  <span className="font-display text-2xl font-extrabold">{category}</span>
                </div>
              )}

              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="px-3.5 py-1 rounded-full bg-[#F8F5EE]/95 text-[#123524] text-xs font-bold">
                  {category}
                </span>
                {activityType && (
                  <span className="px-3.5 py-1 rounded-full bg-[#C6E9D1] text-[#123524] text-xs font-bold">
                    {activityType}
                  </span>
                )}
                {isFull && (
                  <span className="px-3.5 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold">
                    Sold Out
                  </span>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#123524] leading-tight flex-1 min-w-0">
                  {title}
                </h1>
                {event.status === 'published' && (
                  <button
                    type="button"
                    disabled={bookmarkBusy}
                    aria-pressed={isBookmarked}
                    onClick={handleToggleBookmark}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                      isBookmarked
                        ? 'bg-[#B5F261] border-[#123524]/25 text-[#123524]'
                        : 'bg-[#F8F5EE] border-[#123524]/15 text-[#123524] hover:bg-[#C6E9D1]/45'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{bookmarkBusy ? 'Saving...' : isBookmarked ? 'Saved' : 'Save Event'}</span>
                  </button>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-y border-[#123524]/10">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8F5EE] text-[#123524] flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-[#123524]/60">Date &amp; Time</p>
                    <p className="text-sm font-bold text-[#123524] tabular-nums">
                      {formatDateTime(startDateTime)}
                    </p>
                    {endDateTime && (
                      <p className="text-xs text-[#123524]/65 tabular-nums">
                        Ends {formatDateTime(endDateTime)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8F5EE] text-[#123524] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-[#123524]/60">Location</p>
                    <p className="text-sm font-bold text-[#123524]">
                      {location?.address || normalizeCityDisplay(location?.city) || 'Venue confirmed after RSVP'}
                    </p>
                    {location?.city && (
                      <p className="text-xs text-[#123524]/65">{normalizeCityDisplay(location.city)}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8F5EE] text-[#123524] flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-[#123524]/60">Check-In</p>
                    <p className="text-sm font-bold text-[#123524]">QR Ticket Verified</p>
                    <p className="text-xs text-[#123524]/65">Unlocks 24h Post-Event Mixer</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8F5EE] text-[#123524] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-[#123524]/60">Attendance</p>
                    <p className="text-sm font-bold text-[#123524] tabular-nums">
                      {bookedCount} / {capacity} spots filled
                    </p>
                    <p className="text-xs text-[#123524]/65 tabular-nums">
                      {availableSlots} remaining
                    </p>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2.5">
                <h2 className="font-display text-lg font-bold text-[#123524]">
                  About this meetup
                </h2>
                <p className="text-sm sm:text-base text-[#123524]/80 leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              </div>

              {/* Cancellation & Refund Policy */}
              <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-4 sm:p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#123524]">
                  Cancellation &amp; Refund Policy
                </h3>
                <ul className="space-y-1.5 text-xs text-[#123524]/75 list-disc pl-4">
                  <li>
                    Cancel any time before the event starts to release your spot immediately.
                  </li>
                  <li>
                    Cancellations are not permitted once the event has started or after QR check-in.
                  </li>
                  <li>
                    {Number(price) > 0
                      ? 'Paid reservations are held temporarily in Payment Pending status and only issue a QR ticket after verified payment.'
                      : 'Free community passes confirm immediately with a unique QR ticket.'}
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Verified Organizer Pastel Card */}
          <div className="rounded-3xl bg-[#C5E0FD]/55 border border-[#123524]/10 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => organizer?._id && setHostProfileOpen(true)}
              className="flex items-center gap-4 text-left group cursor-pointer"
            >
              <AvatarPhoto
                src={organizer?.profilePicture}
                name={organizer?.fullName || 'Verified Host'}
                sizeClass="w-12 h-12 text-base"
                fallbackBgClass="bg-[#123524] text-[#B5F261]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-base font-bold text-[#123524] group-hover:underline">
                    {organizer?.fullName || 'Event Organizer'}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#123524] bg-[#B5F261] px-2.5 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    Verified Host
                  </span>
                </div>
                <p className="text-xs text-[#123524]/75 mt-0.5">
                  View host profile and community details
                </p>
              </div>
            </button>

            {!isOwner && organizer?._id && (
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    router.push(`/login?redirect=/events/${eventId}`);
                    return;
                  }
                  setReportTarget({
                    targetType: 'user',
                    targetId: organizer._id,
                    targetLabel: organizer.fullName,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#123524]/15 text-xs font-semibold text-[#123524]/80 hover:text-[#991B1B] cursor-pointer self-start sm:self-auto"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report Host</span>
              </button>
            )}
          </div>

          {/* Event Completion & Post-Event Community Summary */}
          {hasEnded && (
            <section
              aria-label="Event completion summary"
              className="rounded-3xl bg-[#FDE69A]/55 border border-[#123524]/12 p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#B5F261]" aria-hidden="true" />
                  <span>Event Completed</span>
                </span>
                <span className="text-xs font-semibold text-[#123524]/70 tabular-nums">
                  Ended {formatDateTime(endDateTime)} · {bookedCount} / {capacity} spots booked
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#123524]">
                  Post-Event Community &amp; Follow-Up
                </h2>
                <p className="text-xs sm:text-sm text-[#123524]/80 leading-relaxed">
                  {isConfirmedBooking && existingBooking?.checkedIn
                    ? isMixerWindowActive
                      ? 'Your QR attendance is verified. Join fellow attendees in the 24-hour mixer, share photos, or rate your experience below.'
                      : 'Thank you for attending! You can review your mixer connections in Matches and share meetup feedback below.'
                    : 'Only QR-checked-in attendees can access the private 24-hour mixer, discussions, and photo gallery.'}
                </p>
              </div>

              {isConfirmedBooking && existingBooking?.checkedIn && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href={`/events/${eventId}/mixer`}
                    className="px-5 py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-bold transition-colors"
                  >
                    {isMixerWindowActive ? 'Open 24h Post-Event Community' : 'View Closed Mixer'}
                  </Link>
                  <a
                    href="#feedback"
                    className="px-5 py-2.5 rounded-full bg-white border border-[#123524]/15 text-[#123524] hover:bg-[#F8F5EE] text-xs font-bold transition-colors"
                  >
                    Rate &amp; Share Feedback
                  </a>
                </div>
              )}
            </section>
          )}

          {/* Optional Category Icebreaker */}
          <IcebreakerCard category={category} title="Meetup Icebreaker" />

          {/* Feedback Card */}
          <div id="feedback">
            <FeedbackPromptCard
              eventId={eventId}
              eventTitle={title}
              hasEnded={hasEnded}
              isAuthenticated={isAuthenticated}
            />
          </div>
        </div>

        {/* RIGHT STICKY FOREST BOOKING CARD */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-[28px] bg-[#123524] text-[#F8F5EE] p-7 space-y-6">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F8F5EE]/70">
                Pass Price
              </span>
              <span className="font-display text-3xl font-extrabold text-[#B5F261] tabular-nums">
                {formatPrice(price)}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#F8F5EE]/80">
                <span>Availability</span>
                <span className="font-bold text-white tabular-nums">
                  {isFull ? 'Sold Out' : `${availableSlots} of ${capacity} spots left`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full ${isFull ? 'bg-[#F7BA89]' : 'bg-[#B5F261]'}`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>

            {/* Ticket Selection & Booking Summary */}
            <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#F8F5EE]/75">Ticket Type</span>
                <span className="font-bold text-white">Standard Activity Pass</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#F8F5EE]/75">Quantity</span>
                <span className="font-semibold text-[#B5F261] tabular-nums">1 pass (1 per account)</span>
              </div>
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[#F8F5EE]/75">
                  <span>Pass Subtotal</span>
                  <span className="tabular-nums">{formatPrice(price)}</span>
                </div>
                <div className="flex items-center justify-between text-[#F8F5EE]/75">
                  <span>Platform Fee</span>
                  <span className="tabular-nums">₹0</span>
                </div>
                <div className="flex items-center justify-between font-bold text-sm text-white pt-1">
                  <span>Total</span>
                  <span className="text-[#B5F261] tabular-nums">{formatPrice(price)}</span>
                </div>
              </div>
            </div>

            {/* Action Area */}
            <div className="space-y-3">
              {isOwner ? (
                <Link
                  href={`/organizer/events/${eventId}`}
                  className="block w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm text-center hover:bg-[#C6F67F] transition-colors"
                >
                  Manage Your Event
                </Link>
              ) : isPendingPayment ? (
                <>
                  <div className="rounded-2xl bg-[#FDE69A] text-[#123524] px-4 py-3 text-xs font-bold flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Payment Pending (Spot Temporarily Held)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(true)}
                    className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>View Payment Status</span>
                  </button>
                  {canCancelBooking && (
                    <button
                      type="button"
                      disabled={bookingLoading}
                      onClick={handleCancelBooking}
                      className="w-full py-3 px-6 rounded-full border border-white/25 text-[#F8F5EE] hover:bg-white/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {bookingLoading ? 'Cancelling...' : 'Cancel Reservation'}
                    </button>
                  )}
                </>
              ) : isConfirmedBooking ? (
                <>
                  <div className="rounded-2xl bg-[#C6E9D1] text-[#123524] px-4 py-3 text-xs space-y-1">
                    <div className="font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {existingBooking.checkedIn ? 'Checked In · Verified' : 'Spot Confirmed'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#123524]/80 tabular-nums">
                      Ref #{String(existingBooking._id || '').slice(-6).toUpperCase()} ·{' '}
                      {Number(existingBooking.amountPaid || 0) > 0
                        ? `Paid ${formatPrice(existingBooking.amountPaid)}`
                        : 'Free Pass'}
                    </p>
                  </div>
                  <Link
                    href="/dashboard"
                    className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] inline-flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>View QR Ticket</span>
                  </Link>
                  {hasEnded && existingBooking.checkedIn && (
                    <Link
                      href={`/events/${eventId}/mixer`}
                      className="block w-full py-3 px-6 rounded-full bg-[#FDE69A] text-[#123524] font-bold text-xs text-center hover:bg-[#FCE082]"
                    >
                      {isMixerWindowActive ? 'Open 24h Mixer' : 'View Closed Mixer'}
                    </Link>
                  )}
                  {hasEnded && !existingBooking.checkedIn && (
                    <div className="rounded-2xl bg-white/10 text-[#FDE69A] px-4 py-3 text-xs">
                      QR check-in required to unlock 24h Mixer.
                    </div>
                  )}
                  {canCancelBooking && (
                    <button
                      type="button"
                      disabled={bookingLoading}
                      onClick={handleCancelBooking}
                      className="w-full py-3 px-6 rounded-full border border-white/25 text-[#F8F5EE] hover:bg-white/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {bookingLoading ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </>
              ) : isPast ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 px-6 rounded-full bg-white/10 text-[#F8F5EE]/60 font-semibold text-sm cursor-not-allowed"
                >
                  Activity Has Ended
                </button>
              ) : isFull ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 px-6 rounded-full bg-white/10 text-[#F8F5EE]/60 font-semibold text-sm cursor-not-allowed"
                >
                  Capacity Full
                </button>
              ) : (
                <button
                  type="button"
                  disabled={bookingLoading}
                  onClick={handleBookEvent}
                  className="w-full py-3.5 px-6 rounded-full bg-[#B5F261] text-[#123524] font-bold text-sm hover:bg-[#C6F67F] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {bookingLoading
                    ? 'Reserving...'
                    : Number(price) > 0
                      ? `Reserve Spot (${formatPrice(price)})`
                      : 'Book My Spot (Free)'}
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-white/15 space-y-2.5 text-xs text-[#F8F5EE]/80">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#B5F261] shrink-0 mt-0.5" />
                <span>Public venue verified · Free cancellation before event starts.</span>
              </div>
              <div className="flex items-start gap-2">
                <QrCode className="w-4 h-4 text-[#B5F261] shrink-0 mt-0.5" />
                <span>Unique QR check-in unlocks the private 24-hour post-event mixer.</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#123524]/12 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[11px] font-semibold text-[#123524]/60">Entry Fee</span>
          <span className="font-display text-lg font-extrabold text-[#123524] tabular-nums">
            {formatPrice(price)}
          </span>
        </div>

        {isOwner ? (
          <Link href={`/organizer/events/${eventId}`} className="flex-1">
            <Button variant="primary" size="md" className="w-full">
              Manage Event
            </Button>
          </Link>
        ) : isPendingPayment ? (
          <Button variant="lime" size="sm" onClick={() => setPaymentModalOpen(true)}>
            Payment Status
          </Button>
        ) : isConfirmedBooking ? (
          <Link href="/dashboard">
            <Button variant="lime" size="sm">
              <QrCode className="w-3.5 h-3.5 mr-1" />
              QR Ticket
            </Button>
          </Link>
        ) : isPast || isFull ? (
          <span className="px-4 py-2 rounded-full bg-[#F8F5EE] text-xs font-bold text-[#123524]/60">
            {isPast ? 'Ended' : 'Full'}
          </span>
        ) : (
          <Button variant="lime" size="md" loading={bookingLoading} onClick={handleBookEvent}>
            Book My Spot
          </Button>
        )}
      </div>

      {/* Payment Verification Limitation Modal */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Payment Pending — Verification Required"
      >
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs space-y-1">
              <p className="font-bold">Online payments are not yet enabled</p>
              <p className="leading-relaxed">
                {paymentCapabilities?.limitationReason ||
                  'Paid checkouts cannot be completed online yet. Your spot remains in Payment Pending status and is not confirmed or eligible for a QR ticket.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8F5EE] p-4 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[#123524]/65">Event</span>
              <span className="font-bold text-[#123524] text-right">{title}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#123524]/65">Amount Due</span>
              <span className="font-bold text-[#123524] tabular-nums">{formatPrice(price)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#123524]/65">Booking Status</span>
              <span className="font-bold text-[#9A5114]">Payment Pending</span>
            </div>
            {existingBooking?.paymentExpiresAt && (
              <div className="flex justify-between gap-2">
                <span className="text-[#123524]/65">Temporary Hold Expires</span>
                <span className="font-semibold text-[#123524]">
                  {formatDateTime(existingBooking.paymentExpiresAt)}
                </span>
              </div>
            )}
            {pendingPayment?.providerOrderId && (
              <div className="flex justify-between gap-2">
                <span className="text-[#123524]/65">Order Reference</span>
                <span className="font-mono-num text-[#123524]">{pendingPayment.providerOrderId}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#123524]/10">
            {canCancelBooking && (
              <Button
                variant="danger"
                size="sm"
                loading={bookingLoading}
                onClick={handleCancelBooking}
              >
                Cancel Reservation
              </Button>
            )}
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                View in Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </Modal>

      <PublicProfileModal
        isOpen={hostProfileOpen}
        userId={organizer?._id}
        initialUser={organizer}
        isBlocked={Boolean(organizer?._id && blockedIds.includes(organizer._id))}
        onClose={() => setHostProfileOpen(false)}
        onBlockChange={({ userId: targetId, blocked }) => {
          setBlockedIds((prev) =>
            blocked
              ? prev.includes(targetId)
                ? prev
                : [...prev, targetId]
              : prev.filter((id) => id !== targetId)
          );
        }}
        onReportUser={(target) => {
          if (!isAuthenticated) {
            router.push(`/login?redirect=/events/${eventId}`);
            return;
          }
          setReportTarget({
            targetType: 'user',
            targetId: target._id,
            targetLabel: target.fullName,
          });
        }}
      />

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetType={reportTarget?.targetType}
        targetId={reportTarget?.targetId}
        targetLabel={reportTarget?.targetLabel}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
