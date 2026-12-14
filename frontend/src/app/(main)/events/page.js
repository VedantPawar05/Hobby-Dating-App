'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext.js';
import { eventService } from '../../../services/event.service.js';
import { paymentService } from '../../../services/payment.service.js';
import EventCard from '../../../components/events/EventCard.js';
import EventFilters from '../../../components/events/EventFilters.js';
import LoadingState, { CardSkeleton } from '../../../components/common/LoadingState.js';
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
} from 'lucide-react';

function EventsDiscoveryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState(
    searchParams.get('view') === 'past' ? 'past' : 'upcoming'
  ); // 'upcoming' | 'available' | 'joined' | 'past'

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    city: searchParams.get('city') || '',
    activityType: searchParams.get('activityType') || '',
    priceType: searchParams.get('priceType') || 'all',
    startDate: searchParams.get('startDate') || '',
    endDate: searchParams.get('endDate') || '',
    sortBy: 'startDateTime',
    sortOrder: 'asc',
  });

  const [events, setEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState({ type: null, message: '' });

  const loadBookings = useCallback(async () => {
    if (!isAuthenticated) {
      setMyBookings([]);
      return;
    }
    try {
      const res = await eventService.getMyBookings({ limit: 100 });
      setMyBookings(res?.data?.bookings || []);
    } catch {
      // Keep event listing working even if booking summary lookup fails transiently
    }
  }, [isAuthenticated]);

  const fetchEvents = useCallback(
    async (currentPage = 1, currentFilters = filters, currentTab = activeTab) => {
      if (currentTab === 'joined') {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const isPastTab = currentTab === 'past';
        const queryParams = {
          ...currentFilters,
          timeframe: isPastTab ? 'past' : 'upcoming',
          sortBy: isPastTab && currentFilters.sortBy === 'startDateTime' ? 'endDateTime' : currentFilters.sortBy,
          sortOrder: isPastTab && currentFilters.sortBy === 'startDateTime' ? 'desc' : currentFilters.sortOrder,
          page: currentPage,
          limit: currentTab === 'available' ? 50 : pagination.limit,
        };

        const res = await eventService.getEvents(queryParams);
        if (res?.data) {
          setEvents(res.data.events || []);
          if (res.data.pagination) {
            setPagination(res.data.pagination);
          }
        }
      } catch (err) {
        setError(
          err?.message ||
            'Failed to load activities. Please verify your connection or try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [filters, activeTab, pagination.limit]
  );

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    fetchEvents(pagination.page, filters, activeTab);
  }, [fetchEvents, pagination.page, filters, activeTab]);

  // If user logs out while on an auth-only tab, fall back cleanly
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
    const cityQ = filters.city.trim().toLowerCase();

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
          if (cityQ && !ev.location?.city?.toLowerCase().includes(cityQ)) return false;
          if (
            q &&
            !`${ev.title || ''} ${ev.description || ''} ${ev.location?.city || ''}`
              .toLowerCase()
              .includes(q)
          ) {
            return false;
          }
          return true;
        })
        .map((b) => b.event);
    }

    return events;
  }, [activeTab, events, bookingsByEventId, myBookings, filters]);

  const handleFilterChange = (key, value) => {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      category: '',
      city: '',
      activityType: '',
      priceType: 'all',
      startDate: '',
      endDate: '',
      sortBy: 'startDateTime',
      sortOrder: 'asc',
    });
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

  const emptyCopy = {
    upcoming: {
      title: 'No upcoming meetups right now — check Past Events or clear filters!',
      description: 'Try clearing your filters or switching to Past Events to browse completed meetups.',
    },
    available: {
      title: 'No open spots match your filters right now',
      description: 'You may have already joined the matching meetups or they are currently full.',
    },
    joined: {
      title: 'You have not joined any upcoming events yet',
      description: 'Explore Upcoming Events or Available to Join to reserve your next activity.',
    },
    past: {
      title: 'No past meetups match your filters',
      description: 'Try clearing your search or category filters.',
    },
  }[activeTab];

  return (
    <div className="flex flex-col gap-4 md:gap-gutter-lg">
      {/* Header matching ExploreEventsDesktop & ExploreEventsMobile */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-2">
            <BackButton fallbackHref="/" />
          </div>
          <h1 className="font-headline text-headline-md md:text-headline-lg text-charcoal-text">
            <span className="md:hidden">Explore Events</span>
            <span className="hidden md:inline">Discover Real-World Activities</span>
          </h1>
        </div>

        {/* Clear View Tabs distinguishing Upcoming / Available / Joined / Past */}
        <div
          role="tablist"
          aria-label="Event views"
          className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-light-surface-container border border-light-outline-variant"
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
                className={`px-3 py-1.5 rounded-md font-label text-label-sm sm:text-label-md transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary/60'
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
          className={`p-3.5 rounded-lg text-body-md flex flex-wrap items-center justify-between gap-3 border ${
            actionFeedback.type === 'success'
              ? 'bg-primary-95 border-emerald-primary/40 text-deep-emerald'
              : actionFeedback.type === 'warning'
              ? 'bg-tertiary-95 border-warm-amber/50 text-tertiary-20'
              : 'bg-light-error-container border-light-error/30 text-light-on-error-container'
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
              className="text-xs font-bold underline hover:no-underline shrink-0"
            >
              Open My Hub / QR Pass
            </Link>
          )}
        </div>
      )}

      {/* Filter Toolbar */}
      <EventFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {/* Content State */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-gutter-lg">
          {Array.from({ length: 6 }).map((_, idx) => (
            <CardSkeleton key={idx} />
          ))}
        </div>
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
          actionLabel={activeTab === 'upcoming' ? 'Browse Past Events' : 'Reset Filters'}
          onAction={() => {
            if (activeTab === 'upcoming') {
              setActiveTab('past');
              setPagination((prev) => ({ ...prev, page: 1 }));
            } else {
              handleResetFilters();
              setActiveTab('upcoming');
            }
          }}
        />
      ) : (
        <section className="flex flex-col gap-gutter-md">
          <div className="hidden sm:flex items-center justify-between text-body-sm text-light-on-surface-variant">
            <span>
              {activeTab === 'joined' || activeTab === 'available'
                ? `Showing ${displayedEvents.length} matching ${
                    activeTab === 'joined' ? 'joined' : 'available'
                  } activities`
                : `Showing ${displayedEvents.length} of ${pagination.total} ${
                    activeTab === 'past' ? 'past' : 'published'
                  } activities`}
            </span>
            {activeTab !== 'joined' && activeTab !== 'available' && (
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-gutter-lg items-stretch">
            {displayedEvents.map((event) => (
              <EventCard
                key={event._id}
                event={event}
                imageHeightClass="h-40 sm:h-44"
                booking={bookingsByEventId.get(String(event._id)) || null}
                currentUserId={user?._id || null}
                isPast={activeTab === 'past'}
                onJoin={isAuthenticated && activeTab !== 'past' ? handleJoinEvent : null}
                onLeave={isAuthenticated && activeTab !== 'past' ? handleLeaveEvent : null}
                actionBusy={actionBusyId === event._id}
              />
            ))}
          </div>

          {/* Pagination Controls */}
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

              <span className="font-label text-label-md px-4 py-2 text-charcoal-text bg-light-surface-container border border-light-outline-variant rounded-md tabular-nums">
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
