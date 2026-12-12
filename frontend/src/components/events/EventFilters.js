'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { EVENT_CATEGORIES, SORT_OPTIONS, PRICE_OPTIONS } from '../../constants/categories.js';

export function EventFilters({ filters, onFilterChange, onReset }) {
  const [localSearch, setLocalSearch] = useState(filters.search || '');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    setLocalSearch(filters.search || '');
  }, [filters.search]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setLocalSearch(val);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      onFilterChange('search', val.trim());
    }, 350);
  };

  const handleClearSearch = () => {
    setLocalSearch('');
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    onFilterChange('search', '');
  };

  const activeAdvancedCount = [
    filters.city,
    filters.activityType,
    filters.priceType && filters.priceType !== 'all' ? filters.priceType : '',
    filters.startDate,
    filters.endDate,
  ].filter(Boolean).length;

  return (
    <>
      {/* Desktop Filter Card matching ExploreEventsDesktop.html */}
      <section
        aria-label="Event filters"
        className="hidden md:flex bg-light-surface-container border border-light-outline-variant rounded-lg p-5 flex-col gap-4"
      >
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-5 relative flex items-center">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search activities, titles, or keywords..."
              value={localSearch}
              onChange={handleSearchChange}
              className="w-full rounded border border-light-outline bg-light-surface-container pl-10 pr-8 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
            />
            {localSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 text-light-on-surface-variant hover:text-charcoal-text"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="col-span-3">
            <input
              type="text"
              placeholder="City (e.g. Mumbai)"
              value={filters.city || ''}
              onChange={(e) => onFilterChange('city', e.target.value)}
              className="w-full rounded border border-light-outline bg-light-surface-container px-3.5 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:ring-2 focus:ring-sage-secondary focus:outline-none"
            />
          </div>

          <div className="col-span-2">
            <select
              value={filters.priceType || 'all'}
              onChange={(e) => onFilterChange('priceType', e.target.value)}
              aria-label="Price filter"
              className="w-full rounded border border-light-outline bg-light-surface-container px-3 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              {PRICE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2">
            <select
              value={`${filters.sortBy || 'startDateTime'}_${filters.sortOrder || 'asc'}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split('_');
                onFilterChange('sortBy', sortBy);
                onFilterChange('sortOrder', sortOrder);
              }}
              aria-label="Sort order"
              className="w-full rounded border border-light-outline bg-light-surface-container px-3 py-2.5 text-body-md text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 items-end">
          <label className="col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Activity Type
            </span>
            <input
              type="text"
              placeholder="e.g. Trail, Doubles..."
              value={filters.activityType || ''}
              onChange={(e) => onFilterChange('activityType', e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            />
          </label>

          <label className="col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              From Date
            </span>
            <input
              type="date"
              aria-label="From date"
              value={filters.startDate || ''}
              onChange={(e) => onFilterChange('startDate', e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            />
          </label>

          <label className="col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">To Date</span>
            <input
              type="date"
              aria-label="To date"
              min={filters.startDate || undefined}
              value={filters.endDate || ''}
              onChange={(e) => onFilterChange('endDate', e.target.value)}
              className="w-full rounded border border-light-outline px-3 py-2 text-body-md text-charcoal-text focus:border-emerald-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-primary"
            />
          </label>

          <div className="col-span-3 flex items-end">
            <button
              type="button"
              onClick={onReset}
              className="px-4 py-2.5 rounded-md border border-light-outline text-charcoal-text hover:bg-sage-secondary font-label text-label-md transition-colors"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {/* Category Pill Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-light-outline-variant">
          {EVENT_CATEGORIES.map((cat) => {
            const isSelected = filters.category === cat || (!filters.category && cat === 'All');
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onFilterChange('category', cat === 'All' ? '' : cat)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-sage-secondary text-charcoal-text border border-light-outline-variant hover:border-emerald-primary'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Compact Search + Scrollable Pills + Bottom Sheet matching ExploreEventsMobile.html */}
      <div className="md:hidden flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search activities..."
              value={localSearch}
              onChange={handleSearchChange}
              className="w-full rounded border border-light-outline bg-light-surface-container pl-10 pr-8 py-2.5 text-body-md text-charcoal-text placeholder:text-light-on-surface-variant focus:border-emerald-primary focus:outline-none"
            />
            {localSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 text-light-on-surface-variant"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-sage-secondary text-deep-emerald border border-light-outline-variant font-label text-label-md shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}</span>
          </button>
        </div>

        {/* Horizontal Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {EVENT_CATEGORIES.map((cat) => {
            const isSelected = filters.category === cat || (!filters.category && cat === 'All');
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onFilterChange('category', cat === 'All' ? '' : cat)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-sage-secondary text-charcoal-text'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {mobileSheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-charcoal-text/40"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Activities"
            className="relative z-10 bg-light-surface-container border-t border-light-outline-variant rounded-t-xl shadow-xl p-5 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-charcoal-text">Filter Activities</h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-full hover:bg-sage-secondary text-charcoal-text"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">City</span>
                <input
                  type="text"
                  placeholder="City..."
                  value={filters.city || ''}
                  onChange={(e) => onFilterChange('city', e.target.value)}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Price</span>
                <select
                  value={filters.priceType || 'all'}
                  onChange={(e) => onFilterChange('priceType', e.target.value)}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                >
                  {PRICE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Sort</span>
                <select
                  value={`${filters.sortBy || 'startDateTime'}_${filters.sortOrder || 'asc'}`}
                  onChange={(e) => {
                    const [sortBy, sortOrder] = e.target.value.split('_');
                    onFilterChange('sortBy', sortBy);
                    onFilterChange('sortOrder', sortOrder);
                  }}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Activity Type
                </span>
                <input
                  type="text"
                  placeholder="Trail, Doubles..."
                  value={filters.activityType || ''}
                  onChange={(e) => onFilterChange('activityType', e.target.value)}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  From Date
                </span>
                <input
                  type="date"
                  value={filters.startDate || ''}
                  onChange={(e) => onFilterChange('startDate', e.target.value)}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  To Date
                </span>
                <input
                  type="date"
                  min={filters.startDate || undefined}
                  value={filters.endDate || ''}
                  onChange={(e) => onFilterChange('endDate', e.target.value)}
                  className="w-full rounded border border-light-outline px-3 py-2 text-body-sm text-charcoal-text"
                />
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setMobileSheetOpen(false);
                }}
                className="flex-1 py-2.5 rounded-md border border-light-outline text-charcoal-text font-label text-label-md"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="flex-1 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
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
