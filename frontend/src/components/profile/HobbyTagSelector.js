'use client';

import React from 'react';
import {
  SUPPORTED_INTEREST_OPTIONS,
  MAX_INTEREST_SELECTIONS,
} from '../../constants/categories.js';

/**
 * Interactive multi-select chip grid for supported hobbies & interests.
 * Prevents duplicate entries and enforces backend max of 20 selections.
 */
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
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-charcoal-text">{label}</span>
        <span
          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
            atLimit
              ? 'bg-tertiary-95 text-tertiary-20'
              : 'bg-sage-secondary text-deep-emerald'
          }`}
        >
          {normalizedSelected.length}/{MAX_INTEREST_SELECTIONS} selected
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 sm:gap-2">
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
              className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors cursor-pointer select-none ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary'
                  : isDisabled
                  ? 'bg-neutral-95 text-muted-text border border-light-outline-variant opacity-60 cursor-not-allowed'
                  : 'bg-sage-secondary text-charcoal-text border border-light-outline-variant hover:border-emerald-primary'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {atLimit && !error && (
        <p className="text-body-sm text-tertiary-20">
          Maximum limit of {MAX_INTEREST_SELECTIONS} interests reached. Deselect one to choose another.
        </p>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-light-error">
          {error}
        </p>
      )}
      {helperText && !error && !atLimit && (
        <p className="text-body-sm text-light-on-surface-variant">{helperText}</p>
      )}
    </div>
  );
}

export default HobbyTagSelector;
