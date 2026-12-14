'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Clock, QrCode } from 'lucide-react';
import { formatDateTime, formatPrice, getAvailableSlots } from '../../utils/formatters.js';
import { getCategoryFallbackImage } from '../../constants/media.js';

const CATEGORY_GRADIENTS = {
  Running: 'from-emerald-700 to-teal-900',
  Hiking: 'from-amber-700 to-stone-900',
  Badminton: 'from-blue-700 to-indigo-900',
  Football: 'from-green-700 to-emerald-950',
  Cricket: 'from-teal-700 to-slate-900',
  Cycling: 'from-cyan-700 to-blue-900',
  Padel: 'from-purple-700 to-indigo-900',
  Climbing: 'from-orange-700 to-amber-900',
  Cooking: 'from-rose-700 to-red-900',
  Other: 'from-slate-700 to-slate-900',
};

export function EventCard({
  event,
  imageHeightClass = 'h-40 sm:h-44',
  booking = null,
  currentUserId = null,
  isPast = false,
  onJoin = null,
  onLeave = null,
  actionBusy = false,
}) {
  const {
    _id,
    title,
    category,
    coverImage,
    location,
    startDateTime,
    endDateTime,
    capacity,
    bookedCount = 0,
    price = 0,
    status,
    organizer,
  } = event;

  const [useFallback, setUseFallback] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setUseFallback(false);
    setFallbackFailed(false);
  }, [coverImage, category]);

  const availableSlots = getAvailableSlots(bookedCount, capacity);
  const isSoldOut = capacity > 0 && availableSlots === 0;
  const isLowAvailability = !isSoldOut && availableSlots <= 5;
  const bgGradient = CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.Other;
  const fallbackSrc = getCategoryFallbackImage(category);
  const activeSrc = coverImage && !useFallback ? coverImage : fallbackSrc;

  const organizerId = organizer?._id || organizer;
  const isOwner = Boolean(currentUserId && organizerId && String(organizerId) === String(currentUserId));
  const isConfirmedBooking = booking?.status === 'confirmed';
  const isPendingPayment = booking?.status === 'pending_payment';
  const hasCheckedIn = Boolean(booking?.checkedIn);
  const hasStarted = Boolean(startDateTime && new Date(startDateTime) <= new Date());
  const hasEnded =
    isPast ||
    status === 'completed' ||
    Boolean(endDateTime && new Date(endDateTime) <= new Date());

  const showMemberControls = Boolean(onJoin || onLeave || booking);
  const canJoin = Boolean(
    onJoin && !booking && !isOwner && !isSoldOut && !hasStarted && !hasEnded && status === 'published'
  );
  const canLeave = Boolean(
    onLeave && booking && (isConfirmedBooking || isPendingPayment) && !hasCheckedIn && !hasStarted && !hasEnded
  );

  return (
    <article className="group flex flex-col bg-light-surface-container border border-light-outline-variant hover:border-light-outline rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-all h-full">
      <Link href={`/events/${_id}`} className="flex flex-col flex-1 min-w-0">
        {/* Cover Visual */}
        <div className={`relative ${imageHeightClass} overflow-hidden bg-sage-secondary shrink-0`}>
          {!fallbackFailed ? (
            <img
              src={activeSrc}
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
            <div
              className={`w-full h-full bg-gradient-to-br ${bgGradient} flex items-end p-4 text-white relative`}
            >
              <span className="text-2xl opacity-20 font-black absolute top-3 right-4 uppercase tracking-widest select-none">
                {category}
              </span>
            </div>
          )}

          {/* Top-left category pill */}
          <span className="absolute top-3 left-3 px-2.5 py-0.5 sm:py-1 rounded-full bg-light-surface-container text-charcoal-text font-label text-label-sm">
            {category}
          </span>

          {/* Top-right status / scarcity & price pills */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {isConfirmedBooking ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-primary-95 text-deep-emerald font-label text-label-sm border border-emerald-primary/30">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {hasCheckedIn ? 'Checked In' : 'Joined'}
              </span>
            ) : isPendingPayment ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm border border-warm-amber/50">
                <Clock className="w-3 h-3" aria-hidden="true" />
                Payment Pending
              </span>
            ) : hasEnded ? (
              <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-light-surface text-light-on-surface-variant font-label text-label-sm">
                Completed
              </span>
            ) : isSoldOut ? (
              <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                Full
              </span>
            ) : isLowAvailability ? (
              <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-tertiary-95 text-tertiary-20 font-label text-label-sm">
                {availableSlots} {availableSlots === 1 ? 'spot' : 'spots'} left
              </span>
            ) : null}

            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
              {formatPrice(price)}
            </span>
          </div>
        </div>

        {/* Card Body matching Stitch Explore & Homepage EventCard */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
          <div>
            <h3 className="font-title text-title-md sm:text-title-lg text-charcoal-text group-hover:text-light-primary transition-colors line-clamp-1">
              {title}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1 sm:mt-1.5 truncate">
              {formatDateTime(startDateTime)}
              {location?.city ? ` · ${location.city}` : ''}
              {location?.address ? `, ${location.address}` : ''}
            </p>
          </div>

          <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-light-outline-variant">
            <span className="font-body text-body-sm text-charcoal-text font-medium tabular-nums">
              {bookedCount} of {capacity} spots filled
            </span>
            <span className="sm:hidden px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald font-label text-label-sm">
              {formatPrice(price)}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 font-label text-label-md text-light-primary group-hover:underline">
              <span>View Details</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>

      {showMemberControls && (
        <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-2 bg-light-surface/40">
          {isConfirmedBooking ? (
            <>
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sage-secondary text-deep-emerald hover:bg-secondary-90 font-label text-label-sm transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>QR Pass</span>
                </Link>
                {hasEnded && hasCheckedIn && (
                  <Link
                    href={`/events/${_id}#feedback`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary-95 text-deep-emerald border border-emerald-primary/30 hover:bg-sage-secondary font-label text-label-sm transition-colors"
                  >
                    <span>Share Feedback</span>
                  </Link>
                )}
              </div>
              {canLeave ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onLeave(booking, event)}
                  className="px-3 py-1.5 rounded-md text-light-error hover:bg-light-error-container font-label text-label-sm disabled:opacity-50 transition-colors"
                >
                  {actionBusy ? 'Leaving...' : 'Leave Event'}
                </button>
              ) : (
                <span className="text-[11px] text-light-on-surface-variant">
                  {hasCheckedIn ? 'Checked in' : hasEnded ? 'Past meetup' : 'Started'}
                </span>
              )}
            </>
          ) : isPendingPayment ? (
            <>
              <Link
                href={`/events/${_id}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-tertiary-95 text-tertiary-20 border border-warm-amber/50 font-label text-label-sm"
              >
                Payment Pending
              </Link>
              {canLeave && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onLeave(booking, event)}
                  className="px-3 py-1.5 rounded-md text-light-error hover:bg-light-error-container font-label text-label-sm disabled:opacity-50 transition-colors"
                >
                  {actionBusy ? 'Cancelling...' : 'Cancel Hold'}
                </button>
              )}
            </>
          ) : canJoin ? (
            <>
              <span className="text-xs text-deep-emerald font-medium tabular-nums">
                {availableSlots} {availableSlots === 1 ? 'spot' : 'spots'} available
              </span>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => onJoin(event)}
                className="px-3.5 py-1.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-sm disabled:opacity-50 transition-colors"
              >
                {actionBusy ? 'Joining...' : Number(price) > 0 ? 'Reserve Spot' : 'Join Event'}
              </button>
            </>
          ) : isOwner ? (
            <Link
              href={`/organizer/events/${_id}`}
              className="text-xs font-semibold text-light-primary hover:underline"
            >
              Manage Host Event
            </Link>
          ) : (
            <Link
              href={`/events/${_id}`}
              className="text-xs font-medium text-light-on-surface-variant hover:text-charcoal-text"
            >
              {hasEnded ? 'View Recap' : isSoldOut ? 'Sold Out · Details' : 'View Event'}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

export default EventCard;
