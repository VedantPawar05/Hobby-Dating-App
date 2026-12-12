'use client';

import React from 'react';
import { CONNECTION_PREFERENCE_OPTIONS } from '../../constants/categories.js';

/**
 * Single-select connection preference selector supporting exact backend enum values:
 * Friendship, Dating, Both.
 */
export function ConnectionPreferenceSelector({
  value = 'Both',
  onChange,
  error = '',
  label = 'Connection Preference',
}) {
  const currentValue = value || 'Both';

  return (
    <div className="flex flex-col gap-2">
      <span className="font-label text-label-md text-charcoal-text">{label}</span>

      <div className="grid grid-cols-3 gap-2 sm:gap-2.5" role="radiogroup" aria-label={label}>
        {CONNECTION_PREFERENCE_OPTIONS.map((option) => {
          const isSelected = currentValue === option.value;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(option.value)}
              className={`rounded-md p-2.5 sm:p-3 text-center font-label text-label-md sm:text-label-lg transition-colors cursor-pointer ${
                isSelected
                  ? 'border-2 border-emerald-primary bg-sage-secondary text-deep-emerald'
                  : 'border border-light-outline-variant bg-light-surface-container text-charcoal-text hover:border-emerald-primary/60 hover:bg-sage-secondary/40'
              }`}
              title={option.description}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-body-sm text-light-error">
          {error}
        </p>
      )}
    </div>
  );
}

export default ConnectionPreferenceSelector;
