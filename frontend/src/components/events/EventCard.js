'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import Modal from '../common/Modal.js';
import { formatDateTime, formatPrice, getAvailableSlots } from '../../utils/formatters.js';
import { getCategoryFallbackImage } from '../../constants/media.js';
import { normalizeCityDisplay } from '../../utils/city.js';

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
  imageHeightClass = 'h-48',
  booking = null,
  currentUserId = null,
  isPast = false,
  onJoin = null,
  onLeave = null,
  actionBusy = false,
  isBookmarked = false,
  onToggleBookmark = null,
  bookmarkBusy = false,
}) {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const {
    _id,
    title,
    category,
    coverImage,
    location,
    startDateTime,
    endDateTime,
    capacity = 0,
    bookedCount = 0,
    price = 0,
    priceLabel,
    isPreview = false,
    status,
    organizer,
  } = event;

  const [useFallback, setUseFallback] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);

  useEffect(() => {
    setUseFallback(false);
    setFallbackFailed(false);
  }, [coverImage, category]);

  useEffect(() => {
    if (isAuthenticated && !isPreview) {
      setLoginPromptOpen(false);
    }
  }, [isAuthenticated, isPreview]);

  useEffect(() => {
    setLoginPromptOpen(false);
  }, [_id]);

  const availableSlots = getAvailableSlots(bookedCount, capacity);
  const fillPercent = capacity > 0 ? Math.min(100, Math.round((bookedCount / capacity) * 100)) : 0;
  const isSoldOut = capacity > 0 && availableSlots === 0;
  const isAlmostFull = !isSoldOut && availableSlots > 0 && availableSlots <= 3;
  const bgGradient = CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.Other;
  const fallbackSrc = getCategoryFallbackImage(category);
  const activeSrc = coverImage && !useFallback ? coverImage : fallbackSrc;

  const organizerId = organizer?._id || organizer;
  const organizerName =
    typeof organizer === 'object' && typeof organizer?.fullName === 'string'
      ? organizer.fullName.trim()
      : '';
  const organizerInitial = organizerName ? organizerName.charAt(0).toUpperCase() : '';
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

  const requireGuestLogin = (!authLoading && !isAuthenticated) || Boolean(isPreview);
  const displayPrice = priceLabel || formatPrice(price);

  const handleCardNavigation = (e) => {
    if (requireGuestLogin) {
      e.preventDefault();
      setLoginPromptOpen(true);
    }
  };

  return (
    <>
      <article className="group bg-white rounded-3xl border border-[#123524]/12 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:border-[#123524]/30 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(18,53,36,0.08)] h-full">
        <Link
          href={`/events/${_id}`}
          onClick={handleCardNavigation}
          className="flex flex-col flex-1 min-w-0"
        >
          {/* Media Header */}
          <div className={`relative ${imageHeightClass} w-full overflow-hidden bg-[#123524]/10 shrink-0`}>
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
                className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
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

            {/* Top-left Category Pill */}
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#F8F5EE]/95 text-[#123524] text-xs font-semibold shadow-sm">
              {category}
            </span>

            {/* Top-right Price Pill */}
            <span
              className={`absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold tabular-nums shadow-sm ${
                Number(price) === 0
                  ? 'bg-[#B5F261] text-[#123524]'
                  : 'bg-white/95 text-[#123524]'
              }`}
            >
              {displayPrice}
            </span>
          </div>

          {/* Body Content */}
          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-[#123524] leading-snug line-clamp-2 group-hover:underline decoration-[#123524]/30 underline-offset-4">
                {title}
              </h3>

              <p className="text-xs text-[#123524]/75 inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isPreview
                    ? event.scheduleLabel || 'Featured Weekend Format'
                    : formatDateTime(startDateTime)}
                </span>
              </p>

              {(location?.address || location?.city) && (
                <p className="text-xs text-[#123524]/65 flex items-center gap-1.5 truncate">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {location?.address ? `${location.address}, ` : ''}
                    {normalizeCityDisplay(location?.city || '')}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-3">
              {/* Availability & Status Row */}
              {isPreview ? (
                <div className="flex items-center justify-between text-xs text-[#123524]/75">
                  <span className="font-semibold text-[#123524]">
                    Small-group format · Up to {capacity || 12} spots
                  </span>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    {isSoldOut ? (
                      <span className="font-bold text-[#991B1B]">Event Full</span>
                    ) : isAlmostFull ? (
                      <span className="font-bold text-[#B45309] tabular-nums">
                        {availableSlots} {availableSlots === 1 ? 'spot' : 'spots'} left
                      </span>
                    ) : (
                      <span className="font-semibold text-[#123524] tabular-nums">
                        {bookedCount} of {capacity || '∞'} spots filled
                      </span>
                    )}

                    {isConfirmedBooking ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#123524]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#123524]" aria-hidden="true" />
                        {hasCheckedIn ? 'Checked In' : 'Joined'}
                      </span>
                    ) : isPendingPayment ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Payment Hold
                      </span>
                    ) : hasEnded ? (
                      <span className="text-[11px] font-semibold text-[#123524]/60">
                        Completed
                      </span>
                    ) : null}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F8F5EE] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isAlmostFull || isSoldOut ? 'bg-[#F7BA89]' : 'bg-[#123524]'
                      }`}
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Host & Bookmark Footer Row */}
              {(organizerName && !isPreview) || (onToggleBookmark && !isPreview) ? (
                <div className="pt-2.5 border-t border-[#123524]/10 flex items-center justify-between gap-2 text-xs text-[#123524]/75">
                  {organizerName && !isPreview ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#123524] text-[#B5F261] text-[10px] font-bold flex items-center justify-center shrink-0">
                        {organizerInitial}
                      </span>
                      <span className="truncate font-medium">Hosted by {organizerName}</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#123524]/60 shrink-0" aria-hidden="true" />
                    </div>
                  ) : (
                    <span />
                  )}

                  {onToggleBookmark && !isPreview && (
                    <button
                      type="button"
                      disabled={bookmarkBusy}
                      aria-pressed={isBookmarked}
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Save event'}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!authLoading && !isAuthenticated) {
                          setLoginPromptOpen(true);
                          return;
                        }
                        onToggleBookmark(event, isBookmarked);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                        isBookmarked
                          ? 'bg-[#B5F261]/55 border-[#123524]/30 text-[#123524]'
                          : 'bg-[#F8F5EE] border-[#123524]/15 text-[#123524]/75 hover:bg-[#C6E9D1]/40 hover:text-[#123524]'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </Link>

        {/* Footer CTA / Member Controls */}
        {showMemberControls ? (
          <div className="px-6 pb-5 pt-3 border-t border-[#123524]/10 bg-[#F8F5EE]/50 flex flex-wrap items-center justify-between gap-2">
            {isConfirmedBooking ? (
              <>
                <div className="flex items-center gap-2">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C6E9D1] text-[#123524] hover:bg-[#B2DFC1] text-xs font-bold transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>QR Pass</span>
                  </Link>
                  {hasEnded && hasCheckedIn && (
                    <Link
                      href={`/events/${_id}#feedback`}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors"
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
                    className="px-3.5 py-2 rounded-full text-[#991B1B] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {actionBusy ? 'Leaving...' : 'Leave Event'}
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-[#123524]/60">
                    {hasCheckedIn ? 'Checked in' : hasEnded ? 'Past meetup' : 'Started'}
                  </span>
                )}
              </>
            ) : isPendingPayment ? (
              <>
                <Link
                  href={`/events/${_id}`}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold"
                >
                  Payment Pending
                </Link>
                {canLeave && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => onLeave(booking, event)}
                    className="px-3.5 py-2 rounded-full text-[#991B1B] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {actionBusy ? 'Cancelling...' : 'Cancel Hold'}
                  </button>
                )}
              </>
            ) : canJoin ? (
              <>
                <Link
                  href={`/events/${_id}`}
                  onClick={handleCardNavigation}
                  className="text-xs font-bold text-[#123524] hover:underline"
                >
                  Details
                </Link>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onJoin(event)}
                  className="px-4 py-2 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {actionBusy ? 'Joining...' : Number(price) > 0 ? 'Reserve Spot' : 'Join Event'}
                </button>
              </>
            ) : isOwner ? (
              <Link
                href={`/organizer/events/${_id}`}
                className="w-full py-2.5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold text-center transition-colors"
              >
                Manage Host Event
              </Link>
            ) : (
              <Link
                href={`/events/${_id}`}
                onClick={handleCardNavigation}
                className="w-full py-2.5 rounded-full border border-[#123524]/20 text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] text-xs font-bold text-center transition-colors"
              >
                {hasEnded ? 'View Recap' : isSoldOut ? 'Sold Out · Details' : 'View Details'}
              </Link>
            )}
          </div>
        ) : (
          <div className="px-5 pb-5">
            <Link
              href={isPreview ? '/events?nearMe=true' : `/events/${_id}`}
              onClick={handleCardNavigation}
              className="block w-full py-2.5 px-4 rounded-full text-xs font-bold text-center transition-colors bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35]"
            >
              View Details
            </Link>
          </div>
        )}
      </article>

      {/* Guest Click Login Prompt Modal */}
      <GuestEventLoginModal
        isOpen={loginPromptOpen}
        onClose={() => setLoginPromptOpen(false)}
        event={event}
      />
    </>
  );
}

export function GuestEventLoginModal({ isOpen, onClose, event }) {
  const router = useRouter();
  if (!event) return null;

  const displayPrice = event.priceLabel || formatPrice(event.price);
  const postAuthTarget = event.isPreview ? '/events?nearMe=true' : `/events/${event._id}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sign in to view events near you"
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-4 space-y-1.5">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-[11px] font-bold">
            {event.category || 'Activity'} · {displayPrice}
          </span>
          <h4 className="font-display text-base font-bold text-[#123524]">{event.title}</h4>
          <p className="text-xs text-[#123524]/70">
            {event.isPreview
              ? event.scheduleLabel || 'Featured Weekend Format'
              : formatDateTime(event.startDateTime)}
            {event.location?.city ? ` · ${normalizeCityDisplay(event.location.city)}` : ''}
          </p>
        </div>

        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#123524]/80 leading-relaxed">
          <Lock className="w-4 h-4 text-[#123524] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            {event.isPreview
              ? 'Please log in or create a free VibeMeet account to discover real upcoming events near you, view full venue details, and reserve a spot.'
              : 'Please log in or create a free VibeMeet account to inspect full venue details, host profiles, and reserve your spot.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push(`/login?redirect=${encodeURIComponent(postAuthTarget)}`);
            }}
            className="flex-1 py-3 px-5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer"
          >
            Log In to Continue
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push('/register');
            }}
            className="flex-1 py-3 px-5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold transition-colors cursor-pointer"
          >
            Join Free
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default EventCard;
