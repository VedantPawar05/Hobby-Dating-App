'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import { ChevronDown, MapPin, X } from 'lucide-react';
import {
  SUPPORTED_CITIES,
  filterSupportedCities,
  resolveSupportedCity,
} from '../../utils/city.js';

/**
 * Searchable, keyboard-accessible city combobox backed by the supported city dataset.
 */
export default function CityAutocomplete({
  value = '',
  onChange,
  onBlur,
  cities = SUPPORTED_CITIES,
  error = '',
  disabled = false,
  placeholder = 'Search & select a supported city (e.g., Bengaluru, Pune, Mumbai)',
}) {
  const listboxId = useId();
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const filteredCities = filterSupportedCities(value, cities);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectCity = (cityName) => {
    onChange(cityName);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleInputChange = (e) => {
    onChange(e.target.value);
    setOpen(true);
    setActiveIndex(0);
  };

  const handleBlur = () => {
    const resolved = resolveSupportedCity(value, cities);
    if (resolved && resolved !== value) {
      onChange(resolved);
    }
    if (onBlur) onBlur(resolved || value);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (filteredCities.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredCities.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filteredCities.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? filteredCities.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter' && open) {
      if (activeIndex >= 0 && activeIndex < filteredCities.length) {
        e.preventDefault();
        selectCity(filteredCities[activeIndex]);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <label htmlFor={`${listboxId}-input`} className="text-xs font-semibold text-[#123524]">
        City *
      </label>
      <div className="relative flex items-center">
        <MapPin
          className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={`${listboxId}-input`}
          type="text"
          name="city"
          role="combobox"
          autoComplete="off"
          required
          disabled={disabled}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 && filteredCities[activeIndex]
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          aria-invalid={Boolean(error)}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full rounded-2xl border bg-[#F8F5EE] pl-10 pr-14 py-2.5 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 ${
            error
              ? 'border-[#BA1A1A] focus:ring-[#BA1A1A]/30'
              : 'border-[#123524]/15 focus:ring-[#123524]'
          }`}
        />
        <div className="absolute right-2.5 flex items-center gap-1">
          {value && !disabled && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange('');
                setOpen(true);
                setActiveIndex(-1);
              }}
              aria-label="Clear city"
              className="p-1 text-[#123524]/50 hover:text-[#123524] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              setOpen((prev) => !prev);
            }}
            aria-label="Toggle city list"
            className="p-1 text-[#123524]/60 hover:text-[#123524] cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Supported cities"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-52 overflow-y-auto rounded-2xl border border-[#123524]/15 bg-white py-1.5 shadow-xl"
        >
          {filteredCities.length === 0 ? (
            <li className="px-4 py-2.5 text-xs text-[#123524]/65">
              No matching supported city found.
            </li>
          ) : (
            filteredCities.map((city, idx) => {
              const isSelected = value.trim().toLowerCase() === city.toLowerCase();
              const isActive = idx === activeIndex;
              return (
                <li
                  key={city}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectCity(city);
                  }}
                  className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#C6E9D1] text-[#123524] font-semibold'
                      : isSelected
                      ? 'bg-[#F8F5EE] text-[#123524] font-semibold'
                      : 'text-[#123524] hover:bg-[#F8F5EE]'
                  }`}
                >
                  {city}
                </li>
              );
            })
          )}
        </ul>
      )}

      {error && (
        <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
          {error}
        </span>
      )}
    </div>
  );
}
