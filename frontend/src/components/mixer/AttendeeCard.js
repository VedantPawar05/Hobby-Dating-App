'use client';

import React from 'react';
import { Sparkles, Check, Lock, Flag, ShieldBan } from 'lucide-react';

export function AttendeeCard({ attendee, tagging, disabled, onTag, onReport, onBlock, onViewProfile }) {
  const {
    _id,
    fullName,
    city,
    bio,
    interests = [],
    profilePicture,
    taggedByMe,
  } = attendee;

  const initials = fullName
    ? fullName
        .split(' ')
        .map((n) => n.charAt(0))
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'M';

  return (
    <article
      className={`bg-light-surface-container rounded-lg p-4 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 shadow-sm h-full border ${
        taggedByMe ? 'border-emerald-primary' : 'border-light-outline-variant'
      }`}
    >
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => onViewProfile?.(attendee)}
          className="flex items-center gap-3 text-left group"
        >
          {profilePicture ? (
            <img
              src={profilePicture}
              alt={fullName}
              className="w-12 h-12 rounded-full object-cover border border-light-outline-variant shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-coral-95 text-coral-20 border border-coral-match flex items-center justify-center font-headline text-title-md font-bold shrink-0">
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <h2 className="font-title text-title-md sm:text-title-lg text-charcoal-text group-hover:text-light-primary transition-colors truncate">
              {fullName}
            </h2>
            <p className="text-body-sm text-light-on-surface-variant truncate">
              {city || 'City hidden by privacy'}
            </p>
          </div>
        </button>

        <p className="font-body text-body-sm sm:text-body-md text-charcoal-text line-clamp-3">
          {bio || 'Joined this activity to meet fellow enthusiasts in person.'}
        </p>

        {interests.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {interests.slice(0, 4).map((interest) => (
              <span
                key={interest}
                className="px-2.5 py-0.5 rounded-full bg-sage-secondary text-deep-emerald text-label-sm capitalize"
              >
                {interest}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-body-sm text-light-on-surface-variant italic">
            No public interests listed
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 pt-1">
        {taggedByMe ? (
          <button
            type="button"
            disabled
            className="w-full py-2.5 rounded-md bg-sage-secondary text-deep-emerald border border-emerald-primary font-label text-label-md inline-flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Already Tagged</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled || tagging}
            onClick={() => onTag(_id)}
            className="w-full py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-deep-emerald font-label text-label-md inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{tagging ? 'Saving...' : 'Privately Tag'}</span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 text-[11px] text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>One-way tags stay secret</span>
          </span>
          <div className="flex items-center gap-2.5">
            {onReport && (
              <button
                type="button"
                onClick={() => onReport(attendee)}
                className="inline-flex items-center gap-1 hover:text-light-error transition-colors font-medium"
              >
                <Flag className="w-3 h-3" aria-hidden="true" />
                <span>Report</span>
              </button>
            )}
            {onBlock && (
              <button
                type="button"
                onClick={() => onBlock(attendee)}
                className="inline-flex items-center gap-1 hover:text-light-error transition-colors font-medium"
              >
                <ShieldBan className="w-3 h-3" aria-hidden="true" />
                <span>Block</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default AttendeeCard;
