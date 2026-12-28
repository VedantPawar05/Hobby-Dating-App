'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext.js';
import { eventService } from '../../../services/event.service.js';
import { paymentService } from '../../../services/payment.service.js';
import EventCard from '../../../components/events/EventCard.js';
import EventFilters from '../../../components/events/EventFilters.js';
import WaitlistNotifyModal from '../../../components/events/WaitlistNotifyModal.js';
import { EVENT_CATEGORIES } from '../../../constants/categories.js';
import { normalizeCityDisplay, cityMatchesFilter, getCityMatchTerms } from '../../../utils/city.js';
import LoadingState, { CardSkeleton } from '../../../components/common/LoadingState.js';
import { useDeferredLoading } from '../../../hooks/useDeferredLoading.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import Button from '../../../components/common/Button.js';
import BackButton from '../../../components/common/BackButton.js';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  X,
} from 'lucide-react';

const SAVED_CITY_STORAGE_KEY = 'vibemeet_explore_city';

function formatFilterDate(value) {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function EventsDiscoveryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const urlCityParam = normalizeCityDisplay(searchParams.get('city') || '');
  const nearMeRequested = searchParams.get('nearMe') === 'true';
  const [nearMeEnabled, setNearMeEnabled] = useState(nearMeRequested);
  const [nearMeStatus, setNearMeStatus] = useState('');
  const [cityHydrated, setCityHydrated] = useState(Boolean(urlCityParam));

  const [activeTab, setActiveTab] = useState(
    searchParams.get('view') === 'past' ? 'past' : 'upcoming'
  );

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    city: urlCityParam,
    activityType: searchParams.get('activityType') || '',
    priceType: searchParams.get('priceType') || 'all',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    availability: searchParams.get('availability') || 'all',
    startDate: searchParams.get('startDate') || '',
    endDate: searchParams.get('endDate') || '',
    sortBy: 'startDateTime',
    sortOrder: 'asc',
  });

  // Restore saved city preference when returning to Explore Events without an explicit URL city or nearMe intent
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!urlCityParam && !nearMeRequested) {
      const savedCity = normalizeCityDisplay(localStorage.getItem(SAVED_CITY_STORAGE_KEY) || '');
      if (savedCity) {
        setFilters((prev) => ({ ...prev, city: savedCity }));
      }
    }
    setCityHydrated(true);
  }, [urlCityParam, nearMeRequested]);

  // Persist selected city whenever changed explicitly
  useEffect(() => {
    if (!cityHydrated || typeof window === 'undefined') return;
    const trimmedCity = normalizeCityDisplay(filters.city || '');
    if (trimmedCity) {
      localStorage.setItem(SAVED_CITY_STORAGE_KEY, trimmedCity);
    } else {
      localStorage.removeItem(SAVED_CITY_STORAGE_KEY);
    }
  }, [filters.city, cityHydrated]);

  const [events, setEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const showSkeleton = useDeferredLoading(loading, 150);
  const [error, setError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [bookmarkBusyId, setBookmarkBusyId] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState(() => new Set());
  const [actionFeedback, setActionFeedback] = useState({ type: null, message: '' });
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);

  const mountedRef = useRef(true);
  const eventsFetchSeqRef = useRef(0);
  const bookingsFetchSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadBookings = useCallback(async () => {
    const seq = ++bookingsFetchSeqRef.current;
    if (!isAuthenticated) {
      setMyBookings([]);
      return;
    }
    try {
      const res = await eventService.getMyBookings({ limit: 100 });
      if (!mountedRef.current || seq !== bookingsFetchSeqRef.current) return;
      setMyBookings(res?.data?.bookings || []);
    } catch {
      // Keep event listing working even if booking summary lookup fails transiently
    }
  }, [isAuthenticated]);

  const fetchEvents = useCallback(
    async (currentPage = 1, currentFilters = filters, currentTab = activeTab) => {
      const seq = ++eventsFetchSeqRef.current;
      if (currentTab === 'joined') {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const isPastTab = currentTab === 'past';
        const userCity = isAuthenticated && user?.city ? normalizeCityDisplay(user.city) : '';
        const normalizedFilterCity = currentFilters.city
          ? normalizeCityDisplay(currentFilters.city)
          : '';
        const shouldFilterNearUser =
          nearMeEnabled &&
          Boolean(userCity) &&
          !normalizedFilterCity &&
          !isPastTab &&
          currentTab !== 'joined';

        const queryParams = {
          ...currentFilters,
          city: shouldFilterNearUser ? userCity : normalizedFilterCity,
          availability:
            currentTab === 'available'
              ? 'available'
              : currentFilters.availability && currentFilters.availability !== 'all'
                ? currentFilters.availability
                : undefined,
          minPrice:
            currentFilters.minPrice !== '' && !Number.isNaN(Number(currentFilters.minPrice))
              ? Number(currentFilters.minPrice)
              : undefined,
          maxPrice:
            currentFilters.maxPrice !== '' && !Number.isNaN(Number(currentFilters.maxPrice))
              ? Number(currentFilters.maxPrice)
              : undefined,
          timeframe: isPastTab ? 'past' : 'upcoming',
          sortBy:
            isPastTab && currentFilters.sortBy === 'startDateTime'
              ? 'endDateTime'
              : currentFilters.sortBy,
          sortOrder:
            isPastTab && currentFilters.sortBy === 'startDateTime' ? 'desc' : currentFilters.sortOrder,
          page: currentPage,
          limit: currentTab === 'available' ? 50 : pagination.limit,
        };

        let res = await eventService.getEvents(queryParams);
        if (!mountedRef.current || seq !== eventsFetchSeqRef.current) return;

        let fetchedEvents = res?.data?.events || [];

        if (shouldFilterNearUser && currentPage === 1 && fetchedEvents.length === 0) {
          res = await eventService.getEvents({ ...queryParams, city: '' });
          if (!mountedRef.current || seq !== eventsFetchSeqRef.current) return;

          fetchedEvents = res?.data?.events || [];
          setNearMeStatus(
            fetchedEvents.length > 0
              ? `No upcoming events in ${userCity} yet — showing events across all cities.`
              : ''
          );
        } else if (shouldFilterNearUser && fetchedEvents.length > 0) {
          setNearMeStatus(`Showing upcoming events near ${userCity}.`);
        } else {
          setNearMeStatus('');
        }

        if (res?.data) {
          setEvents(fetchedEvents);
          if (res.data.pagination) {
            setPagination(res.data.pagination);
          }
        }
      } catch (err) {
        if (!mountedRef.current || seq !== eventsFetchSeqRef.current) return;
        setError(
          err?.message ||
          'Failed to load activities. Please verify your connection or try again.'
        );
      } finally {
        if (mountedRef.current && seq === eventsFetchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [filters, activeTab, pagination.limit, isAuthenticated, user?.city, nearMeEnabled]
  );

  const loadBookmarks = useCallback(async () => {
    if (!isAuthenticated) {
      setBookmarkedIds(new Set());
      return;
    }
    try {
      const res = await eventService.getSavedEvents();
      if (!mountedRef.current) return;
      const saved = res?.data?.savedEvents || [];
      setBookmarkedIds(new Set(saved.map((item) => String(item.eventId))));
    } catch {
      // Keep event listing functional if saved-events lookup fails transiently
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleBookmarkSync = (event) => {
      const { eventId, bookmarked } = event?.detail || {};
      if (!eventId) return;
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (bookmarked) next.add(String(eventId));
        else next.delete(String(eventId));
        return next;
      });
    };
    window.addEventListener('vibemeet:bookmarks-changed', handleBookmarkSync);
    return () => window.removeEventListener('vibemeet:bookmarks-changed', handleBookmarkSync);
  }, []);

  const handleToggleBookmark = async (ev, currentlyBookmarked) => {
    if (!ev?._id || bookmarkBusyId) return;
    setBookmarkBusyId(ev._id);
    setActionFeedback({ type: null, message: '' });
    try {
      if (currentlyBookmarked) {
        await eventService.unbookmarkEvent(ev._id);
        setActionFeedback({
          type: 'success',
          message: `Removed "${ev.title}" from Saved Events.`,
        });
      } else {
        await eventService.bookmarkEvent(ev._id);
        setActionFeedback({
          type: 'success',
          message: `Saved "${ev.title}" to your Saved Events in My Hub.`,
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to update bookmark right now.',
      });
    } finally {
      setBookmarkBusyId(null);
    }
  };

  useEffect(() => {
    if (!cityHydrated || authLoading) return;
    fetchEvents(pagination.page, filters, activeTab);
  }, [authLoading, cityHydrated, fetchEvents, pagination.page, filters, activeTab]);

  useEffect(() => {
    if (!isAuthenticated && (activeTab === 'joined' || activeTab === 'available')) {
      setActiveTab('upcoming');
    }
  }, [isAuthenticated, activeTab]);

  const bookingsByEventId = useMemo(() => {
    const map = new Map();
    for (const b of myBookings) {
      const evId = b?.event?._id || b?.event;
      if (!evId) continue;
      if (b.status === 'confirmed' || b.status === 'pending_payment') {
        map.set(String(evId), b);
      }
    }
    return map;
  }, [myBookings]);

  const displayedEvents = useMemo(() => {
    const now = new Date();
    const q = filters.search.trim().toLowerCase();
    const cityQ = filters.city.trim();
    const searchCityTerms = q ? getCityMatchTerms(q) : [];

    if (activeTab === 'available') {
      return events.filter((ev) => {
        const booking = bookingsByEventId.get(String(ev._id));
        const available = Math.max(0, (ev.capacity || 0) - (ev.bookedCount || 0));
        return !booking && available > 0;
      });
    }

    if (activeTab === 'joined') {
      return myBookings
        .filter((b) => (b.status === 'confirmed' || b.status === 'pending_payment') && b.event)
        .filter((b) => {
          const ev = b.event;
          const notEnded = !ev.endDateTime || new Date(ev.endDateTime) >= now;
          if (!notEnded) return false;
          if (filters.category && ev.category !== filters.category) return false;
          if (cityQ && !cityMatchesFilter(ev.location?.city, cityQ)) return false;
          if (q) {
            const matchedText = `${ev.title || ''} ${ev.category || ''} ${ev.description || ''} ${ev.location?.city || ''}`
              .toLowerCase()
              .includes(q);
            const matchedCityAlias = searchCityTerms.some((term) =>
              (ev.location?.city || '').toLowerCase().includes(term)
            );
            if (!matchedText && !matchedCityAlias) return false;
          }
          return true;
        })
        .map((b) => b.event);
    }

    return events;
  }, [activeTab, events, bookingsByEventId, myBookings, filters]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleSortChange = (sortBy, sortOrder) => {
    setFilters((prev) => ({ ...prev, sortBy, sortOrder }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleResetFilters = () => {
    setNearMeEnabled(false);
    setNearMeStatus('');
    if (typeof window !== 'undefined') {
      localStorage.removeItem(SAVED_CITY_STORAGE_KEY);
    }
    setFilters({
      search: '',
      category: '',
      city: '',
      activityType: '',
      priceType: 'all',
      minPrice: '',
      maxPrice: '',
      availability: 'all',
      startDate: '',
      endDate: '',
      sortBy: 'startDateTime',
      sortOrder: 'asc',
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (filters.search?.trim()) {
      chips.push({ key: 'search', label: `Search: "${filters.search.trim()}"` });
    }
    if (filters.category) {
      chips.push({ key: 'category', label: `Category: ${filters.category}` });
    }
    if (filters.city?.trim()) {
      chips.push({ key: 'city', label: `City: ${normalizeCityDisplay(filters.city)}` });
    }
    if (filters.activityType?.trim()) {
      chips.push({ key: 'activityType', label: `Activity: ${filters.activityType.trim()}` });
    }
    if (filters.priceType && filters.priceType !== 'all') {
      chips.push({
        key: 'priceType',
        label: `Price: ${filters.priceType === 'free' ? 'Free Only' : 'Paid Only'}`,
      });
    }
    if (filters.minPrice !== '' && filters.minPrice !== undefined) {
      chips.push({ key: 'minPrice', label: `Min: ₹${filters.minPrice}` });
    }
    if (filters.maxPrice !== '' && filters.maxPrice !== undefined) {
      chips.push({ key: 'maxPrice', label: `Max: ₹${filters.maxPrice}` });
    }
    if (filters.availability && filters.availability !== 'all') {
      chips.push({
        key: 'availability',
        label:
          filters.availability === 'available'
            ? 'Availability: Spots Available'
            : 'Availability: Sold Out',
      });
    }
    if (filters.startDate) {
      chips.push({ key: 'startDate', label: `From: ${formatFilterDate(filters.startDate)}` });
    }
    if (filters.endDate) {
      chips.push({ key: 'endDate', label: `To: ${formatFilterDate(filters.endDate)}` });
    }
    return chips;
  }, [filters]);

  const handleRemoveChip = (chipKey) => {
    setFilters((prev) => ({
      ...prev,
      [chipKey]: chipKey === 'priceType' || chipKey === 'availability' ? 'all' : '',
    }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPagination((prev) => ({ ...prev, page: newPage }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleJoinEvent = async (ev) => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/events/${ev._id}`);
      return;
    }

    setActionBusyId(ev._id);
    setActionFeedback({ type: null, message: '' });

    try {
      const res = await eventService.bookEvent(ev._id);
      const booking = res?.data?.booking;
      const requiresPayment = Boolean(res?.data?.requiresPayment);

      if (requiresPayment || booking?.status === 'pending_payment') {
        setActionFeedback({
          type: 'warning',
          message: `Spot temporarily held for "${ev.title}" (Payment Pending). Complete payment verification on the event page before confirmation.`,
        });
      } else {
        setActionFeedback({
          type: 'success',
          message: `You joined "${ev.title}"! View your QR pass anytime in My Hub.`,
        });
      }

      await Promise.all([loadBookings(), fetchEvents(pagination.page, filters, activeTab)]);
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to join this event right now.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleLeaveEvent = async (booking, ev) => {
    if (!booking?._id) return;
    setActionBusyId(ev._id);
    setActionFeedback({ type: null, message: '' });

    try {
      if (booking.status === 'pending_payment') {
        const txRes = await paymentService
          .getMyTransactions({ bookingId: booking._id, status: 'created', limit: 1 })
          .catch(() => null);
        const txId = txRes?.data?.transactions?.[0]?._id;
        if (txId) {
          await paymentService.cancelPendingPayment(txId, 'Member left event from directory');
        } else {
          await eventService.cancelBooking(booking._id);
        }
      } else {
        await eventService.cancelBooking(booking._id);
      }

      setActionFeedback({
        type: 'success',
        message: `You left "${ev.title}". Your spot has been released.`,
      });
      await Promise.all([loadBookings(), fetchEvents(pagination.page, filters, activeTab)]);
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Could not leave this event.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const tabs = isAuthenticated
    ? [
      { value: 'upcoming', label: 'Upcoming Events' },
      { value: 'available', label: 'Available to Join' },
      { value: 'joined', label: `Joined (${Array.from(bookingsByEventId.values()).length})` },
      { value: 'past', label: 'Past Events' },
    ]
    : [
      { value: 'upcoming', label: 'Upcoming Events' },
      { value: 'past', label: 'Past Events' },
    ];

  const hasActiveFilters = activeFilterChips.length > 0 || nearMeEnabled;
  const displayUserCity = normalizeCityDisplay(user?.city || '');
  const suggestedCategories = useMemo(
    () =>
      EVENT_CATEGORIES.filter((cat) => cat !== 'All' && cat !== filters.category).slice(0, 4),
    [filters.category]
  );

  const emptyCopy = hasActiveFilters
    ? {
      title: 'No matching events found',
      description: `No ${activeTab === 'past' ? 'past' : activeTab === 'joined' ? 'joined' : 'upcoming'
        } activities matched your current search or filters. Clear active filters or try another category or location.`,
    }
    : {
      upcoming: {
        title: 'No upcoming meetups scheduled right now',
        description:
          'New local activities are published regularly. Browse past meetups or check back soon.',
      },
      available: {
        title: 'No open spots available right now',
        description: 'You may have already joined upcoming meetups or they are currently full.',
      },
      joined: {
        title: 'You have not joined any upcoming events yet',
        description: 'Explore Upcoming Events or Available to Join to reserve your next activity.',
      },
      past: {
        title: 'No past meetups recorded yet',
        description: 'Completed activities will appear here once events wrap up.',
      },
    }[activeTab];

  return (
    <div className="space-y-6 py-1 sm:py-3">
      {/* Header matching AI Studio InnerPageHeader */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <BackButton fallbackHref="/" />
          <div className="pt-1">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123524] tracking-tight">
              Explore Events
            </h1>
            <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
              Find vetted, activity-first meetups near you. Show up, scan your QR pass, and meet
              naturally.
            </p>
          </div>
        </div>

        {/* Pill Tab Switcher */}
        <div
          role="tablist"
          aria-label="Event views"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#123524]/12 self-start md:self-auto max-w-full overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.value);
                  setPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${active
                  ? 'bg-[#123524] text-[#F8F5EE]'
                  : 'text-[#123524]/75 hover:text-[#123524] hover:bg-[#F8F5EE]'
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Feedback Banner */}
      {actionFeedback.message && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-sm font-medium flex flex-wrap items-center justify-between gap-3 border ${actionFeedback.type === 'success'
            ? 'bg-[#C6E9D1] border-[#123524]/20 text-[#123524]'
            : actionFeedback.type === 'warning'
              ? 'bg-[#FDE69A] border-[#123524]/20 text-[#123524]'
              : 'bg-[#FEE2E2] border-[#BA1A1A]/30 text-[#991B1B]'
            }`}
        >
          <div className="flex items-center gap-2">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : actionFeedback.type === 'warning' ? (
              <Clock className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          {actionFeedback.type === 'success' && (
            <Link
              href="/dashboard"
              className="text-xs font-bold underline underline-offset-4 shrink-0"
            >
              Open My Hub / QR Pass
            </Link>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <EventFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        onSortChange={handleSortChange}
        onReset={handleResetFilters}
      />

      {/* Active Filter Chips & One-Click Reset All */}
      {activeFilterChips.length > 0 && (
        <div
          aria-label="Active filters"
          className="flex flex-wrap items-center gap-2 px-1"
        >
          {activeFilterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => handleRemoveChip(chip.key)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C6E9D1] text-[#123524] hover:bg-[#B2DFC1] text-xs font-semibold transition-colors cursor-pointer"
              aria-label={`Remove ${chip.label}`}
            >
              <span>{chip.label}</span>
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center px-3 py-1 rounded-full border border-[#123524]/20 bg-white text-[#123524] hover:bg-[#123524] hover:text-[#F8F5EE] text-xs font-bold transition-colors cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Near You Location Banner for Logged-In Members */}
      {isAuthenticated && displayUserCity && activeTab !== 'past' && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#C6E9D1]/45 border border-[#123524]/15 text-xs sm:text-sm text-[#123524]">
          <div className="flex items-center gap-2 font-medium">
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {nearMeStatus ||
                (nearMeEnabled
                  ? `Showing events near ${displayUserCity}`
                  : `Want events near ${displayUserCity}?`)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextState = !nearMeEnabled;
              setNearMeEnabled(nextState);
              if (nextState) {
                setFilters((prev) => ({ ...prev, city: '' }));
              }
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className="px-3.5 py-1.5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold transition-colors cursor-pointer"
          >
            {nearMeEnabled ? 'Show All Cities' : `Near ${displayUserCity}`}
          </button>
        </div>
      )}

      {/* Content State */}
      {loading && events.length === 0 ? (
        showSkeleton ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
        ) : (
          <div className="min-h-[380px]" aria-hidden="true" />
        )
      ) : error ? (
        <ErrorState
          title="Unable to load activities"
          message={error}
          onRetry={() => fetchEvents(pagination.page, filters, activeTab)}
        />
      ) : displayedEvents.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={emptyCopy.title}
          description={emptyCopy.description}
          action={
            <div className="flex flex-col items-center gap-4 w-full">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="lime"
                    size="md"
                    onClick={handleResetFilters}
                  >
                    Clear All Filters
                  </Button>
                )}
                {(activeTab === 'upcoming' || activeTab === 'available') && (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={() => setNotifyModalOpen(true)}
                  >
                    Notify Me
                  </Button>
                )}

                {(filters.city?.trim() || nearMeEnabled) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setNearMeEnabled(false);
                      setNearMeStatus('');
                      if (typeof window !== 'undefined') {
                        localStorage.removeItem(SAVED_CITY_STORAGE_KEY);
                      }
                      handleFilterChange('city', '');
                    }}
                  >
                    Explore All Cities
                  </Button>
                )}

                {activeTab === 'upcoming' ? (
                  <Button
                    type="button"
                    variant={hasActiveFilters ? 'outline' : 'primary'}
                    size="md"
                    onClick={() => {
                      setActiveTab('past');
                      setPagination((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    Browse Past Events
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setActiveTab('upcoming');
                      setPagination((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    Explore Upcoming Events
                  </Button>
                )}
              </div>

              <div className="pt-3 border-t border-[#123524]/10 w-full space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
                  Try another category
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {suggestedCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setNearMeEnabled(false);
                        setNearMeStatus('');
                        setFilters((prev) => ({
                          ...prev,
                          search: '',
                          city: '',
                          activityType: '',
                          startDate: '',
                          endDate: '',
                          priceType: 'all',
                          category: cat,
                        }));
                        setActiveTab('upcoming');
                        setPagination((prev) => ({ ...prev, page: 1 }));
                      }}
                      className="px-3 py-1 rounded-full bg-[#F8F5EE] border border-[#123524]/12 text-[#123524] hover:bg-[#C6E9D1] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          }
        />
      ) : (
        <section className="space-y-6">
          <div className="flex items-center justify-between text-sm text-[#123524]/70">
            <p>
              Showing{' '}
              <span className="font-bold text-[#123524] tabular-nums">
                {displayedEvents.length}
              </span>{' '}
              {activeTab === 'joined' || activeTab === 'available'
                ? `${activeTab === 'joined' ? 'joined' : 'available'} activities`
                : `of ${pagination.total} ${activeTab === 'past' ? 'past' : 'published'} activities`}
            </p>
            {activeTab !== 'joined' && activeTab !== 'available' && (
              <span className="tabular-nums font-medium">
                Page {pagination.page} of {pagination.totalPages}
              </span>
            )}
          </div>

          <div
            className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch transition-opacity duration-150 ${
              loading ? 'opacity-60 pointer-events-none' : 'opacity-100'
            }`}
          >
            {displayedEvents.map((event) => (
              <EventCard
                key={event._id}
                event={event}
                booking={bookingsByEventId.get(String(event._id)) || null}
                currentUserId={user?._id || null}
                isPast={activeTab === 'past'}
                onJoin={isAuthenticated && activeTab !== 'past' ? handleJoinEvent : null}
                onLeave={isAuthenticated && activeTab !== 'past' ? handleLeaveEvent : null}
                actionBusy={actionBusyId === event._id}
                isBookmarked={bookmarkedIds.has(String(event._id))}
                onToggleBookmark={handleToggleBookmark}
                bookmarkBusy={bookmarkBusyId === event._id}
              />
            ))}
          </div>

          {/* Pagination */}
          {activeTab !== 'joined' && activeTab !== 'available' && pagination.totalPages > 1 && (
            <div className="pt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>

              <span className="px-4 py-2 text-xs font-bold text-[#123524] bg-white border border-[#123524]/15 rounded-full tabular-nums">
                {pagination.page} / {pagination.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}
        </section>
      )}
      <WaitlistNotifyModal
        isOpen={notifyModalOpen}
        onClose={() => setNotifyModalOpen(false)}
        initialCity={filters.city || (nearMeEnabled ? user?.city : '')}
        initialCategory={filters.category || ''}
      />
    </div>
  );
}

export default function EventsDiscoveryPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading activities directory..." />}>
      <EventsDiscoveryContent />
    </Suspense>
  );
}
