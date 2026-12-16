'use client';

import React from 'react';
import { CONNECTION_PREFERENCE_OPTIONS } from '../../constants/categories.js';

export function ConnectionPreferenceSelector({
  value = 'Both',
  onChange,
  error = '',
  label = 'Connection Preference',
}) {
  const currentValue = value || 'Both';

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-[#123524]">{label}</span>

      <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label={label}>
        {CONNECTION_PREFERENCE_OPTIONS.map((option) => {
          const isSelected = currentValue === option.value;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(option.value)}
              className={`rounded-2xl p-3 text-center text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#B5F261] text-[#123524] border-2 border-[#123524]'
                  : 'bg-[#F8F5EE] text-[#123524]/80 border border-[#123524]/12 hover:bg-[#C6E9D1]/40'
              }`}
              title={option.description}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
          {error}
        </p>
      )}
    </div>
  );
}

export default ConnectionPreferenceSelector;
