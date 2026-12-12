'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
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

export function EventCard({ event, imageHeightClass = 'h-40 sm:h-44' }) {
  const {
    _id,
    title,
    category,
    coverImage,
    location,
    startDateTime,
    capacity,
    bookedCount = 0,
    price = 0,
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

  return (
    <Link
      href={`/events/${_id}`}
      className="group flex flex-col bg-light-surface-container border border-light-outline-variant hover:border-light-outline rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-all h-full"
    >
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

        {/* Top-right scarcity & desktop price pill */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {isSoldOut ? (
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
          <span className="hidden sm:inline-flex items-center gap-1 font-label text-label-md text-light-primary">
            Details
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default EventCard;
