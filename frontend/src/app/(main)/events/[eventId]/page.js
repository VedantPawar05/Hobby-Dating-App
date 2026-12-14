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
import LoadingState from '../../../../components/common/LoadingState.js';
import ErrorState from '../../../../components/common/ErrorState.js';
import Modal from '../../../../components/common/Modal.js';
import ReportModal from '../../../../components/common/ReportModal.js';
import PublicProfileModal from '../../../../components/profile/PublicProfileModal.js';
import FeedbackPromptCard from '../../../../components/events/FeedbackPromptCard.js';
import { getCategoryFallbackImage } from '../../../../constants/media.js';
import {
  formatDate,
  formatDateTime,
  formatTime,
  formatPrice,
  getAvailableSlots,
} from '../../../../utils/formatters.js';
import {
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
  const [error, setError] = useState(null);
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
    setUseFallback(false);
    setFallbackFailed(false);

    try {
      const res = await eventService.getEventById(eventId);
      if (res?.data?.event) {
        setEvent(res.data.event);
      } else {
        setError('Activity not found.');
      }
    } catch (err) {
      setError(err.message || 'Unable to load event details.');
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
              'Spot temporarily held (Payment Pending). Online payment processing is not configured yet—this paid booking cannot be confirmed without verified payment.',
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
    return (
      <div className="py-16 space-y-6">
        <ErrorState
          title="Activity Not Found"
          message={error || 'The requested event does not exist.'}
          onRetry={loadEvent}
        />
        <div className="text-center">
          <Link href="/events">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              Back to Events
            </Button>
          </Link>
        </div>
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
    capacity,
    bookedCount = 0,
    price = 0,
    organizer,
  } = event;

  const availableSlots = getAvailableSlots(bookedCount, capacity);
  const isFull = availableSlots === 0;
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
    <div className="max-w-5xl mx-auto flex flex-col gap-4 sm:gap-gutter-lg pb-24 sm:pb-12">
      {/* Top Bar matching EventDetailsDesktop & EventDetailsMobile */}
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/events" label="Back to Events" />
        <span className="sm:hidden font-label text-label-md text-light-on-surface-variant">
          Event Details
        </span>
      </div>

      {/* Main Event Article */}
      <article className="-mx-gutter-md sm:mx-0 bg-light-surface sm:bg-light-surface-container sm:border sm:border-light-outline-variant sm:rounded-xl overflow-hidden sm:shadow-sm">
        {/* Hero Cover */}
        <div className="relative h-56 sm:h-80 overflow-hidden bg-sage-secondary">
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
            <div className="w-full h-full bg-gradient-to-br from-emerald-primary via-deep-emerald to-primary-10 flex flex-col justify-end p-6 sm:p-8 text-white relative">
              <span className="text-5xl opacity-20 font-black absolute top-6 right-6 uppercase tracking-widest select-none">
                {category}
              </span>
            </div>
          )}

          {/* Top-left badges */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap items-center gap-2">
            <span className="px-3 sm:px-3.5 py-1 rounded-full bg-light-surface-container text-charcoal-text font-label text-label-sm sm:text-label-md">
              {category}
            </span>
            {activityType && (
              <span className="px-3 sm:px-3.5 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm sm:text-label-md">
                {activityType}
              </span>
            )}
            {isFull ? (
              <span className="px-3 sm:px-3.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm sm:text-label-md">
                Sold Out
              </span>
            ) : (
              <span className="px-3 sm:px-3.5 py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm sm:text-label-md">
                {availableSlots} {availableSlots === 1 ? 'spot' : 'spots'} left
              </span>
            )}
          </div>
        </div>

        <div className="px-gutter-md py-4 sm:p-gutter-xl flex flex-col gap-4 sm:gap-gutter-lg">
          {/* Header */}
          <header>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-charcoal-text">
              {title}
            </h1>
            <p className="hidden sm:block font-body text-body-md text-light-on-surface-variant mt-1">
              Hosted by {organizer?.fullName || 'Verified Organizer'}
              {location?.city ? ` · ${location.city}` : ''}
            </p>
          </header>

          {/* Quick Info — Mobile Single Card */}
          <div className="sm:hidden bg-light-surface-container border border-light-outline-variant rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
              <span className="text-body-md text-charcoal-text">
                {formatDate(startDateTime)} · {formatTime(startDateTime)} – {formatTime(endDateTime)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
              <span className="text-body-md text-charcoal-text">
                {location?.city}
                {location?.address ? ` · ${location.address}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Users className="w-4 h-4 text-emerald-primary shrink-0" aria-hidden="true" />
              <span className="text-body-md text-charcoal-text tabular-nums">
                {bookedCount} of {capacity} spots filled
              </span>
            </div>
          </div>

          {/* Quick Info — Desktop 3-Tile Grid */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-gutter-md">
            <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-start gap-3">
              <Calendar
                className="w-5 h-5 text-emerald-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Date &amp; Time
                </span>
                <p className="font-title text-title-md text-charcoal-text mt-0.5">
                  {formatDate(startDateTime)}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {formatTime(startDateTime)} – {formatTime(endDateTime)}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-start gap-3">
              <MapPin
                className="w-5 h-5 text-emerald-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Location
                </span>
                <p className="font-title text-title-md text-charcoal-text mt-0.5">
                  {location?.city}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {location?.address}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-start gap-3">
              <Users
                className="w-5 h-5 text-emerald-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Availability
                </span>
                <p className="font-title text-title-md text-charcoal-text mt-0.5 tabular-nums">
                  {bookedCount} of {capacity} spots filled
                </p>
                <p
                  className={`font-body text-body-sm font-medium ${
                    isFull ? 'text-light-error' : 'text-tertiary-20'
                  }`}
                >
                  {isFull ? 'Sold Out' : `${availableSlots} spots left`}
                </p>
              </div>
            </div>
          </div>

          {/* Booking Feedback Alert */}
          {feedback.message && (
            <div
              role="status"
              className={`p-4 rounded-lg text-body-md flex items-start gap-2.5 border ${
                feedback.type === 'success'
                  ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
                  : feedback.type === 'warning'
                  ? 'bg-tertiary-95 border-warm-amber/50 text-tertiary-20'
                  : 'bg-light-error-container border-light-error/30 text-light-on-error-container'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-deep-emerald shrink-0 mt-0.5" />
              ) : feedback.type === 'warning' ? (
                <Clock className="w-5 h-5 text-tertiary-20 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-light-error shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Description */}
          <section className="flex flex-col gap-1.5 sm:gap-2">
            <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text">
              About This Activity
            </h2>
            <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-variant text-pretty whitespace-pre-line">
              {description}
            </p>
          </section>

          {/* Desktop Booking Action Strip */}
          <section className="hidden sm:flex rounded-lg bg-sage-secondary border border-light-outline-variant p-5 flex-wrap items-center justify-between gap-4">
            <div>
              <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                Entry Fee
              </span>
              <p className="font-headline text-headline-md text-deep-emerald">
                {formatPrice(price)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isOwner ? (
                <Link href={`/organizer/events/${eventId}`}>
                  <Button variant="secondary" size="md">
                    Manage Event &amp; Check-In
                  </Button>
                </Link>
              ) : isPendingPayment ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-tertiary-95 border border-warm-amber/60 text-tertiary-20 font-label text-label-md">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    Payment Pending
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-light-surface-container border border-light-outline text-charcoal-text font-label text-label-md hover:bg-light-surface"
                  >
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    Payment Status
                  </button>
                  {canCancelBooking && (
                    <button
                      type="button"
                      disabled={bookingLoading}
                      onClick={handleCancelBooking}
                      className="px-4 py-2.5 rounded-md text-light-error hover:bg-light-error-container font-label text-label-md disabled:opacity-45"
                    >
                      {bookingLoading ? 'Cancelling...' : 'Cancel Reservation'}
                    </button>
                  )}
                </>
              ) : isConfirmedBooking ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-95 border border-emerald-primary text-deep-emerald font-label text-label-md">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Spot Confirmed
                  </span>
                  <Link href="/dashboard">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-light-surface-container border border-light-outline text-charcoal-text font-label text-label-md hover:bg-light-surface"
                    >
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                      View QR Ticket
                    </button>
                  </Link>
                  {hasEnded && existingBooking.checkedIn && (
                    <Link href={`/events/${eventId}/mixer`}>
                      <Button
                        variant={isMixerWindowActive ? 'primary' : 'outline'}
                        size="md"
                      >
                        <Clock className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        {isMixerWindowActive ? 'Open 24h Mixer' : 'Mixer Closed'}
                      </Button>
                    </Link>
                  )}
                  {hasEnded && !existingBooking.checkedIn && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-tertiary-95 border border-warm-amber/50 text-tertiary-20 font-label text-label-md">
                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      QR check-in required for 24h Mixer
                    </span>
                  )}
                  {canCancelBooking && (
                    <button
                      type="button"
                      disabled={bookingLoading}
                      onClick={handleCancelBooking}
                      className="px-4 py-2.5 rounded-md text-light-error hover:bg-light-error-container font-label text-label-md disabled:opacity-45"
                    >
                      {bookingLoading ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </>
              ) : isPast ? (
                <button
                  type="button"
                  disabled
                  className="px-6 py-3 rounded-md bg-light-surface-container border border-light-outline text-light-on-surface-variant cursor-not-allowed font-label text-label-lg"
                >
                  Activity Has Ended
                </button>
              ) : isFull ? (
                <button
                  type="button"
                  disabled
                  className="px-6 py-3 rounded-md bg-light-primary text-light-on-primary opacity-45 cursor-not-allowed font-label text-label-lg"
                >
                  Capacity Full
                </button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  loading={bookingLoading}
                  onClick={handleBookEvent}
                >
                  Book My Spot
                </Button>
              )}
            </div>
          </section>

          {/* Organizer Card — Mobile */}
          <section className="sm:hidden bg-light-surface-container border border-light-outline-variant rounded-lg p-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => organizer?._id && setHostProfileOpen(true)}
              className="flex items-center gap-3 min-w-0 text-left group"
            >
              {organizer?.profilePicture ? (
                <img
                  src={organizer.profilePicture}
                  alt={organizer.fullName}
                  className="w-10 h-10 rounded-full object-cover border border-emerald-primary shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center font-bold shrink-0">
                  {organizer?.fullName?.charAt(0).toUpperCase() || 'O'}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-title text-title-md text-charcoal-text group-hover:text-light-primary transition-colors truncate">
                  {organizer?.fullName || 'Event Organizer'}
                </p>
                <p className="text-body-sm text-deep-emerald">Verified Host · View profile</p>
              </div>
            </button>
            {!isOwner && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      router.push(`/login?redirect=/events/${eventId}`);
                      return;
                    }
                    setReportTarget({
                      targetType: 'event',
                      targetId: eventId,
                      targetLabel: title,
                    });
                  }}
                  className="text-label-sm text-light-on-surface-variant hover:text-light-error"
                >
                  Report
                </button>
              </div>
            )}
          </section>

          {/* Organizer Card — Desktop */}
          <section className="hidden sm:flex pt-4 border-t border-light-outline-variant flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => organizer?._id && setHostProfileOpen(true)}
              className="flex items-center gap-3 text-left group"
            >
              {organizer?.profilePicture ? (
                <img
                  src={organizer.profilePicture}
                  alt={organizer.fullName}
                  className="w-12 h-12 rounded-full object-cover border border-emerald-primary shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-sage-secondary text-deep-emerald border border-emerald-primary flex items-center justify-center font-headline text-title-md font-bold shrink-0">
                  {organizer?.fullName?.charAt(0).toUpperCase() || 'O'}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-title text-title-md text-charcoal-text group-hover:text-light-primary transition-colors">
                    {organizer?.fullName || 'Event Organizer'}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified Host
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Community Host · {organizer?.city || 'Club Member'} · View profile
                </p>
              </div>
            </button>

            {!isOwner && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      router.push(`/login?redirect=/events/${eventId}`);
                      return;
                    }
                    setReportTarget({
                      targetType: 'event',
                      targetId: eventId,
                      targetLabel: title,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-label-md text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                >
                  <Flag className="w-4 h-4" aria-hidden="true" />
                  Report Event
                </button>
                {organizer?._id && (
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-label-md text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container transition-colors"
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    Report Host
                  </button>
                )}
              </div>
            )}
          </section>

          <div id="feedback">
            <FeedbackPromptCard
              eventId={eventId}
              eventTitle={title}
              hasEnded={hasEnded}
              isAuthenticated={isAuthenticated}
            />
          </div>
        </div>
      </article>

      {/* Mobile Sticky Bottom Booking Strip matching EventDetailsMobile.html */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 bg-light-surface-container border-t border-light-outline-variant px-gutter-md py-3 flex items-center justify-between gap-3">
        <div>
          <span className="block text-label-sm text-light-on-surface-variant">Entry Fee</span>
          <span className="font-headline text-title-lg text-deep-emerald">
            {formatPrice(price)}
          </span>
        </div>

        {isOwner ? (
          <Link href={`/organizer/events/${eventId}`} className="flex-1">
            <Button variant="secondary" size="md" className="w-full">
              Manage Event
            </Button>
          </Link>
        ) : isPendingPayment ? (
          <div className="flex items-center gap-2 flex-1 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPaymentModalOpen(true)}
            >
              <Clock className="w-3.5 h-3.5 mr-1 text-tertiary-20" />
              Payment Pending
            </Button>
            {canCancelBooking && (
              <Button
                variant="danger"
                size="sm"
                loading={bookingLoading}
                onClick={handleCancelBooking}
              >
                Cancel
              </Button>
            )}
          </div>
        ) : isConfirmedBooking ? (
          <div className="flex items-center gap-2 flex-1 justify-end">
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                <QrCode className="w-3.5 h-3.5 mr-1" />
                QR Ticket
              </Button>
            </Link>
            {hasEnded && existingBooking.checkedIn ? (
              <Link href={`/events/${eventId}/mixer`}>
                <Button variant={isMixerWindowActive ? 'primary' : 'outline'} size="sm">
                  {isMixerWindowActive ? '24h Mixer' : 'Mixer Closed'}
                </Button>
              </Link>
            ) : canCancelBooking ? (
              <Button
                variant="danger"
                size="sm"
                loading={bookingLoading}
                onClick={handleCancelBooking}
              >
                Cancel
              </Button>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-primary-95 text-deep-emerald font-label text-label-sm">
                Confirmed
              </span>
            )}
          </div>
        ) : isPast ? (
          <button
            type="button"
            disabled
            className="flex-1 py-3 rounded-md bg-light-surface border border-light-outline text-light-on-surface-variant cursor-not-allowed font-label text-label-lg"
          >
            Activity Has Ended
          </button>
        ) : isFull ? (
          <button
            type="button"
            disabled
            className="flex-1 py-3 rounded-md bg-light-primary text-light-on-primary opacity-45 cursor-not-allowed font-label text-label-lg"
          >
            Capacity Full
          </button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            loading={bookingLoading}
            onClick={handleBookEvent}
            className="flex-1"
          >
            Book My Spot
          </Button>
        )}
      </div>

      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Payment Pending — Verification Required"
      >
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-lg bg-tertiary-95 border border-warm-amber/50 text-tertiary-20 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-body-sm space-y-1">
              <p className="font-semibold">Live payment processing is not configured</p>
              <p>
                {paymentCapabilities?.limitationReason ||
                  'Online payment processing is currently unavailable because no live payment gateway is connected. Your paid booking remains in Payment Pending status and is not confirmed or eligible for a QR ticket.'}
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 space-y-2 text-body-sm">
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Event</span>
              <span className="font-medium text-charcoal-text text-right">{title}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Amount Due</span>
              <span className="font-semibold text-deep-emerald">{formatPrice(price)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Booking Status</span>
              <span className="font-label text-tertiary-20">Payment Pending</span>
            </div>
            {existingBooking?.paymentExpiresAt && (
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">Temporary Hold Expires</span>
                <span className="font-medium text-charcoal-text">
                  {formatDateTime(existingBooking.paymentExpiresAt)}
                </span>
              </div>
            )}
            {pendingPayment?.providerOrderId && (
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">Order Reference</span>
                <span className="font-mono text-xs text-charcoal-text">
                  {pendingPayment.providerOrderId}
                </span>
              </div>
            )}
          </div>

          <p className="text-body-sm text-light-on-surface-variant">
            If you do not complete verified payment before the hold expires, your temporary
            reservation cancels automatically and the spot returns to the event capacity. You can
            also cancel now to release the spot immediately.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-light-outline-variant">
            {canCancelBooking && (
              <Button
                variant="danger"
                size="md"
                loading={bookingLoading}
                onClick={handleCancelBooking}
              >
                Cancel Reservation &amp; Release Spot
              </Button>
            )}
            <Link href="/dashboard">
              <Button variant="outline" size="md">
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
