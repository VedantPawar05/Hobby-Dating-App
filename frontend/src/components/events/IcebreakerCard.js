'use client';

import React, { useState } from 'react';
import { MessageCircle, RefreshCw, SkipForward, X } from 'lucide-react';
import { getIcebreakersForCategory } from '../../constants/icebreakers.js';

/**
 * Optional, lightweight conversation icebreaker card for meetup participants.
 * Users can cycle/skip prompts or dismiss the card at any time.
 */
export function IcebreakerCard({ category = 'Other', title = 'Conversation Icebreaker' }) {
  const prompts = getIcebreakersForCategory(category);
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || prompts.length === 0) {
    return null;
  }

  const currentPrompt = prompts[index % prompts.length];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % prompts.length);
  };

  return (
    <aside
      aria-label={title}
      className="rounded-3xl bg-white border border-[#123524]/12 p-5 sm:p-6 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-[#123524]">{title}</p>
            <p className="text-[11px] text-[#123524]/60">
              Optional · {category || 'Activity'} conversation starter ({(index % prompts.length) + 1}
              /{prompts.length})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Hide icebreaker"
          className="p-1.5 rounded-full text-[#123524]/50 hover:text-[#123524] hover:bg-[#F8F5EE] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-sm sm:text-base font-medium text-[#123524] bg-[#F8F5EE] rounded-2xl px-4 py-3 leading-relaxed">
        &ldquo;{currentPrompt}&rdquo;
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#123524]/60">
          Use this at the meetup or in post-event chat—completely optional.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8F5EE] border border-[#123524]/15 text-xs font-semibold text-[#123524] hover:bg-[#C6E9D1]/50 transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skip / Next</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-[#123524]/65 hover:text-[#123524] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 hidden" aria-hidden="true" />
            <span>Ignore</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export default IcebreakerCard;
