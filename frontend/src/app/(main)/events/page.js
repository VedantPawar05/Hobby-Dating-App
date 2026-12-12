'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { eventService } from '../../../services/event.service.js';
import EventCard from '../../../components/events/EventCard.js';
import EventFilters from '../../../components/events/EventFilters.js';
import LoadingState, { CardSkeleton } from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import Button from '../../../components/common/Button.js';
import BackButton from '../../../components/common/BackButton.js';
import { ChevronLeft, ChevronRight, Compass } from 'lucide-react';

function EventsDiscoveryContent() {
  const searchParams = useSearchParams();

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
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchEvents = useCallback(
    async (currentPage = 1, currentFilters = filters) => {
      setLoading(true);
      setError(null);

      try {
        const queryParams = {
          ...currentFilters,
          page: currentPage,
          limit: pagination.limit,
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
          err.message ||
            'Failed to load activities. Please verify your connection or try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [filters, pagination.limit]
  );

  useEffect(() => {
    fetchEvents(pagination.page, filters);
  }, [fetchEvents, pagination.page, filters]);

  const handleFilterChange = (key, value) => {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleResetFilters = () => {
    const reset = {
      search: '',
      category: '',
      city: '',
      activityType: '',
      priceType: 'all',
      startDate: '',
      endDate: '',
      sortBy: 'startDateTime',
      sortOrder: 'asc',
    };
    setFilters(reset);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPagination((prev) => ({ ...prev, page: newPage }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="flex flex-col gap-4 md:gap-gutter-lg">
      {/* Header matching ExploreEventsDesktop & ExploreEventsMobile */}
      <div>
        <div className="hidden md:block mb-2">
          <BackButton fallbackHref="/" />
        </div>
        <h1 className="font-headline text-headline-md md:text-headline-lg text-charcoal-text">
          <span className="md:hidden">Explore Events</span>
          <span className="hidden md:inline">Discover Real-World Activities</span>
        </h1>
      </div>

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
          onRetry={() => fetchEvents(pagination.page, filters)}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No meetups in your area right now — new events coming soon!"
          description="Try clearing your filters or checking another nearby city."
          actionLabel="Reset Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <section className="flex flex-col gap-gutter-md">
          <div className="hidden sm:flex items-center justify-between text-body-sm text-light-on-surface-variant">
            <span>
              Showing {events.length} of {pagination.total} published activities
            </span>
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-gutter-lg items-stretch">
            {events.map((event) => (
              <EventCard key={event._id} event={event} imageHeightClass="h-40 sm:h-44" />
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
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
