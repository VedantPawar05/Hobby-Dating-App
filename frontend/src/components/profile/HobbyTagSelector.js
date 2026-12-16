'use client';

import React from 'react';
import {
  SUPPORTED_INTEREST_OPTIONS,
  MAX_INTEREST_SELECTIONS,
} from '../../constants/categories.js';

export function HobbyTagSelector({
  value = [],
  onChange,
  error = '',
  label = 'Interests & Hobbies',
  helperText = '',
}) {
  const normalizedSelected = Array.from(
    new Set(
      (Array.isArray(value) ? value : [])
        .map((v) => String(v).trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const selectedSet = new Set(normalizedSelected);
  const atLimit = normalizedSelected.length >= MAX_INTEREST_SELECTIONS;

  const toggleTag = (tagValue) => {
    const normalizedTag = tagValue.trim().toLowerCase();
    if (selectedSet.has(normalizedTag)) {
      onChange(normalizedSelected.filter((item) => item !== normalizedTag));
      return;
    }
    if (normalizedSelected.length >= MAX_INTEREST_SELECTIONS) {
      return;
    }
    onChange([...normalizedSelected, normalizedTag]);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#123524]">{label}</span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
            atLimit ? 'bg-[#FDE69A] text-[#123524]' : 'bg-[#C6E9D1] text-[#123524]'
          }`}
        >
          {normalizedSelected.length}/{MAX_INTEREST_SELECTIONS} selected
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUPPORTED_INTEREST_OPTIONS.map((option) => {
          const isSelected = selectedSet.has(option.value);
          const isDisabled = !isSelected && atLimit;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => toggleTag(option.value)}
              disabled={isDisabled}
              aria-pressed={isSelected}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer select-none ${
                isSelected
                  ? 'bg-[#123524] text-[#F8F5EE]'
                  : isDisabled
                  ? 'bg-[#F8F5EE] text-[#123524]/40 border border-[#123524]/10 cursor-not-allowed'
                  : 'bg-[#F8F5EE] text-[#123524] border border-[#123524]/12 hover:bg-[#C6E9D1]/60'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {atLimit && !error && (
        <p className="text-xs font-medium text-[#9A5114]">
          Maximum limit of {MAX_INTEREST_SELECTIONS} interests reached. Deselect one to choose another.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
          {error}
        </p>
      )}
      {helperText && !error && !atLimit && (
        <p className="text-xs text-[#123524]/65">{helperText}</p>
      )}
    </div>
  );
}

export default HobbyTagSelector;
