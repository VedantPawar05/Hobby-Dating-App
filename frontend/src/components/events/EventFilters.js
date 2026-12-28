'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronUp, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  AVAILABILITY_OPTIONS,
  EVENT_CATEGORIES,
  PRICE_OPTIONS,
  SORT_OPTIONS,
} from '../../constants/categories.js';
import { normalizeCityDisplay } from '../../utils/city.js';

export function EventFilters({ filters, onFilterChange, onSortChange, onReset }) {
  const pathname = usePathname();
  const [localSearch, setLocalSearch] = useState(filters.search || '');
  const [localCity, setLocalCity] = useState(filters.city || '');
  const [localActivityType, setLocalActivityType] = useState(filters.activityType || '');
  const [localMinPrice, setLocalMinPrice] = useState(filters.minPrice || '');
  const [localMaxPrice, setLocalMaxPrice] = useState(filters.maxPrice || '');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const timersRef = useRef({});

  useEffect(() => {
    setMobileSheetOpen(false);
  }, [pathname]);

  useEffect(() => {
    setLocalSearch(filters.search || '');
  }, [filters.search]);

  useEffect(() => {
    setLocalCity(filters.city || '');
  }, [filters.city]);

  useEffect(() => {
    setLocalActivityType(filters.activityType || '');
  }, [filters.activityType]);

  useEffect(() => {
    setLocalMinPrice(filters.minPrice || '');
  }, [filters.minPrice]);

  useEffect(() => {
    setLocalMaxPrice(filters.maxPrice || '');
  }, [filters.maxPrice]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((t) => {
        if (t) clearTimeout(t);
      });
    };
  }, []);

  const scheduleDebouncedChange = (key, rawVal, delayMs = 350) => {
    if (timersRef.current[key]) {
      clearTimeout(timersRef.current[key]);
    }
    timersRef.current[key] = setTimeout(() => {
      onFilterChange(key, rawVal);
    }, delayMs);
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setLocalSearch(val);
    scheduleDebouncedChange('search', val.trim());
  };

  const handleClearSearch = () => {
    setLocalSearch('');
    if (timersRef.current.search) clearTimeout(timersRef.current.search);
    onFilterChange('search', '');
  };

  const handleCityChange = (e) => {
    const val = e.target.value;
    setLocalCity(val);
    scheduleDebouncedChange('city', val.trim(), 400);
  };

  const handleCityBlur = (e) => {
    if (timersRef.current.city) clearTimeout(timersRef.current.city);
    const normalized = normalizeCityDisplay(e.target.value);
    setLocalCity(normalized);
    if (normalized !== (filters.city || '')) {
      onFilterChange('city', normalized);
    }
  };

  const handleSortSelect = (value) => {
    const [sortBy, sortOrder] = value.split('_');
    if (typeof onSortChange === 'function') {
      onSortChange(sortBy, sortOrder);
    } else {
      onFilterChange('sortBy', sortBy);
      onFilterChange('sortOrder', sortOrder);
    }
  };

  const activeSecondaryCount = [
    filters.activityType,
    filters.priceType && filters.priceType !== 'all' ? filters.priceType : '',
    filters.minPrice,
    filters.maxPrice,
    filters.availability && filters.availability !== 'all' ? filters.availability : '',
    filters.startDate,
    filters.endDate,
  ].filter(Boolean).length;

  const activeAdvancedCount = [filters.city, ...Array(activeSecondaryCount).fill('x')].filter(
    Boolean
  ).length;

  return (
    <>
      {/* Desktop Rounded-3xl Search & Primary Filter Bar */}
      <section
        aria-label="Event filters"
        className="hidden md:flex bg-white rounded-3xl border border-[#123524]/12 shadow-[0_4px_20px_-6px_rgba(18,53,36,0.06)] p-4 sm:p-5 flex-col gap-3.5"
      >
        <div className="grid grid-cols-12 gap-3 items-center">
          <div className="col-span-5 relative flex items-center">
            <Search
              className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search event name, category, or city..."
              value={localSearch}
              onChange={handleSearchChange}
              className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] pl-10 pr-8 py-2.5 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
            {localSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 text-[#123524]/50 hover:text-[#123524] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="col-span-3 relative flex items-center">
            <MapPin
              className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="City (e.g., Bengaluru, Pune)"
              value={localCity}
              onChange={handleCityChange}
              onBlur={handleCityBlur}
              className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] pl-9 pr-3.5 py-2.5 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
          </div>

          <div className="col-span-2">
            <select
              value={`${filters.sortBy || 'startDateTime'}_${filters.sortOrder || 'asc'}`}
              onChange={(e) => handleSortSelect(e.target.value)}
              aria-label="Sort order"
              className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524] cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 flex justify-end">
            <button
              type="button"
              onClick={() => setMoreFiltersOpen((prev) => !prev)}
              aria-expanded={moreFiltersOpen}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                moreFiltersOpen || activeSecondaryCount > 0
                  ? 'bg-[#C6E9D1]/60 border-[#123524]/30 text-[#123524]'
                  : 'bg-[#F8F5EE] border-[#123524]/12 text-[#123524] hover:bg-[#C6E9D1]/35'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                More Filters{activeSecondaryCount > 0 ? ` (${activeSecondaryCount})` : ''}
              </span>
              {moreFiltersOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Secondary Filters */}
        {moreFiltersOpen && (
          <div className="grid grid-cols-12 gap-3 items-end pt-3 border-t border-[#123524]/10">
            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                Price Type
              </span>
              <select
                value={filters.priceType || 'all'}
                onChange={(e) => onFilterChange('priceType', e.target.value)}
                aria-label="Price filter"
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              >
                {PRICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                Min ₹
              </span>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={localMinPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocalMinPrice(val);
                  scheduleDebouncedChange('minPrice', val, 400);
                }}
                aria-label="Minimum price in INR"
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                Max ₹
              </span>
              <input
                type="number"
                min="0"
                placeholder="Any"
                value={localMaxPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocalMaxPrice(val);
                  scheduleDebouncedChange('maxPrice', val, 400);
                }}
                aria-label="Maximum price in INR"
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                Availability
              </span>
              <select
                value={filters.availability || 'all'}
                onChange={(e) => onFilterChange('availability', e.target.value)}
                aria-label="Availability filter"
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                From Date
              </span>
              <input
                type="date"
                aria-label="From date"
                value={filters.startDate || ''}
                onChange={(e) => onFilterChange('startDate', e.target.value)}
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                To Date
              </span>
              <input
                type="date"
                aria-label="To date"
                min={filters.startDate || undefined}
                value={filters.endDate || ''}
                onChange={(e) => onFilterChange('endDate', e.target.value)}
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3 py-2 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <label className="col-span-9 flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/60">
                Activity Type
              </span>
              <input
                type="text"
                placeholder="e.g., 5K Run, Board Games, Photography, Doubles..."
                value={localActivityType}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocalActivityType(val);
                  scheduleDebouncedChange('activityType', val.trim(), 350);
                }}
                className="w-full rounded-2xl border border-[#123524]/12 bg-[#F8F5EE] px-3.5 py-2 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
              />
            </label>

            <div className="col-span-3 flex items-end justify-end">
              <button
                type="button"
                onClick={onReset}
                className="w-full px-3.5 py-2 rounded-full border border-[#123524]/15 bg-[#F8F5EE] text-xs font-semibold text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}

        {/* Category Pill Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#123524]/10">
          {EVENT_CATEGORIES.map((cat) => {
            const isSelected = filters.category === cat || (!filters.category && cat === 'All');
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onFilterChange('category', cat === 'All' ? '' : cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#123524] text-[#F8F5EE]'
                    : 'bg-[#F8F5EE] text-[#123524] hover:bg-[#C6E9D1]/60'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Compact Search + Category Chips + Bottom Filter Sheet */}
      <div className="md:hidden flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search
              className="w-4 h-4 text-[#123524]/45 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search name, category, city..."
              value={localSearch}
              onChange={handleSearchChange}
              className="w-full rounded-2xl border border-[#123524]/15 bg-white pl-10 pr-8 py-2.5 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524]"
            />
            {localSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 text-[#123524]/50"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#123524] border border-[#123524]/15 text-xs font-semibold shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}</span>
          </button>
        </div>

        {/* Horizontal Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {EVENT_CATEGORIES.map((cat) => {
            const isSelected = filters.category === cat || (!filters.category && cat === 'All');
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onFilterChange('category', cat === 'All' ? '' : cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#123524] text-[#F8F5EE]'
                    : 'bg-white border border-[#123524]/12 text-[#123524]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Filter Sheet Modal */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter events"
          className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-[#0D261A]/60"
        >
          <div className="bg-white rounded-t-[28px] p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#123524]/10 pb-3">
              <h2 className="font-display text-lg font-bold text-[#123524]">Filter Activities</h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-full text-[#123524]/60 hover:bg-[#F8F5EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#123524]">City</span>
                <input
                  type="text"
                  placeholder="e.g., Bengaluru, Pune, Mumbai"
                  value={localCity}
                  onChange={handleCityChange}
                  onBlur={handleCityBlur}
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3.5 py-2.5 text-sm text-[#123524]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#123524]">Activity Type</span>
                <input
                  type="text"
                  placeholder="e.g., 5K Run, Doubles..."
                  value={localActivityType}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocalActivityType(val);
                    scheduleDebouncedChange('activityType', val.trim(), 350);
                  }}
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3.5 py-2.5 text-sm text-[#123524]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">Price Type</span>
                  <select
                    value={filters.priceType || 'all'}
                    onChange={(e) => onFilterChange('priceType', e.target.value)}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  >
                    {PRICE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">Availability</span>
                  <select
                    value={filters.availability || 'all'}
                    onChange={(e) => onFilterChange('availability', e.target.value)}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  >
                    {AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">Min Price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={localMinPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalMinPrice(val);
                      scheduleDebouncedChange('minPrice', val, 400);
                    }}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">Max Price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="Any"
                    value={localMaxPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalMaxPrice(val);
                      scheduleDebouncedChange('maxPrice', val, 400);
                    }}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#123524]">Sort</span>
                <select
                  value={`${filters.sortBy || 'startDateTime'}_${filters.sortOrder || 'asc'}`}
                  onChange={(e) => handleSortSelect(e.target.value)}
                  className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">From Date</span>
                  <input
                    type="date"
                    value={filters.startDate || ''}
                    onChange={(e) => onFilterChange('startDate', e.target.value)}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#123524]">To Date</span>
                  <input
                    type="date"
                    min={filters.startDate || undefined}
                    value={filters.endDate || ''}
                    onChange={(e) => onFilterChange('endDate', e.target.value)}
                    className="rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-3 py-2.5 text-sm text-[#123524]"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-[#123524]/10">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setMobileSheetOpen(false);
                }}
                className="flex-1 py-2.5 rounded-full border border-[#123524]/20 text-xs font-semibold text-[#123524]"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="flex-1 py-2.5 rounded-full bg-[#B5F261] text-xs font-bold text-[#123524]"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default EventFilters;
