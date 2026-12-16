'use client';

import React from 'react';
import { Sparkles, Check, Lock, Flag, ShieldBan } from 'lucide-react';
import AvatarPhoto from '../common/AvatarPhoto.js';

export function AttendeeCard({
  attendee,
  tagging,
  disabled,
  onTag,
  onReport,
  onBlock,
  onViewProfile,
}) {
  const {
    _id,
    fullName,
    city,
    bio,
    interests = [],
    profilePicture,
    taggedByMe,
  } = attendee;

  return (
    <article
      className={`bg-white rounded-3xl p-6 flex flex-col justify-between gap-5 h-full border transition-all ${
        taggedByMe
          ? 'border-[#123524] ring-1 ring-[#B5F261]'
          : 'border-[#123524]/12 hover:border-[#123524]/25'
      }`}
    >
      <div className="space-y-3.5">
        <button
          type="button"
          onClick={() => onViewProfile?.(attendee)}
          className="flex items-center gap-3.5 text-left group cursor-pointer w-full"
        >
          <AvatarPhoto
            src={profilePicture}
            name={fullName}
            sizeClass="w-12 h-12 text-sm"
            shapeClass="rounded-2xl"
            fallbackBgClass="bg-[#C4BFF8] text-[#123524]"
          />

          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#123524] group-hover:underline truncate">
              {fullName}
            </h2>
            <p className="text-xs text-[#123524]/65 truncate">
              {city || 'City hidden by privacy'} · QR Checked In
            </p>
          </div>
        </button>

        <p className="text-sm text-[#123524]/80 leading-relaxed line-clamp-3">
          {bio || 'Joined this activity to meet fellow enthusiasts in person.'}
        </p>

        {interests.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {interests.slice(0, 4).map((interest) => (
              <span
                key={interest}
                className="px-3 py-1 rounded-full bg-[#F8F5EE] text-[#123524] text-xs font-semibold capitalize"
              >
                {interest}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#123524]/50 italic">No public interests listed</p>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-[#123524]/10">
        {taggedByMe ? (
          <button
            type="button"
            disabled
            className="w-full py-2.5 px-4 rounded-full bg-[#C6E9D1] text-[#123524] font-bold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Privately Tagged</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled || tagging}
            onClick={() => onTag(_id)}
            className="w-full py-2.5 px-4 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
            <span>{tagging ? 'Saving...' : 'Privately Tag'}</span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 text-[11px] text-[#123524]/60">
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>One-way tags stay secret</span>
          </span>
          <div className="flex items-center gap-3">
            {onReport && (
              <button
                type="button"
                onClick={() => onReport(attendee)}
                className="inline-flex items-center gap-1 hover:text-[#991B1B] transition-colors font-semibold cursor-pointer"
              >
                <Flag className="w-3 h-3" aria-hidden="true" />
                <span>Report</span>
              </button>
            )}
            {onBlock && (
              <button
                type="button"
                onClick={() => onBlock(attendee)}
                className="inline-flex items-center gap-1 hover:text-[#991B1B] transition-colors font-semibold cursor-pointer"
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
