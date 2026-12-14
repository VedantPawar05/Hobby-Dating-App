'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Star, MessageSquareHeart, Users, Filter } from 'lucide-react';
import adminService from '../../../services/admin.service.js';
import Card, { CardBody } from '../../../components/common/Card.js';
import LoadingState from '../../../components/common/LoadingState.js';
import ErrorState from '../../../components/common/ErrorState.js';
import EmptyState from '../../../components/common/EmptyState.js';
import PaginationBar from '../../../components/admin/PaginationBar.js';
import { formatDateTime } from '../../../utils/formatters.js';

export default function AdminFeedbackPage() {
  const [feedbackItems, setFeedbackItems] = useState([]);
  const [eventsList, setEventsList] = useState([]);
  const [summary, setSummary] = useState({
    totalReviews: 0,
    averageRating: null,
    averageHelpfulness: null,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ eventId: '', rating: '', page: 1 });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getEvents({ limit: 50, page: 1 })
      .then((res) => setEventsList(res?.data?.events || []))
      .catch(() => {});
  }, []);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getFeedback({
        eventId: filters.eventId || undefined,
        rating: filters.rating || undefined,
        page: filters.page,
        limit: 15,
      });
      setFeedbackItems(res?.data?.feedback || []);
      setSummary(
        res?.data?.summary || { totalReviews: 0, averageRating: null, averageHelpfulness: null }
      );
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      setError(err?.message || 'Unable to load meetup feedback.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-primary-20">
          Post-Meetup Feedback &amp; Ratings
        </h1>
        <p className="text-sm text-primary-30 mt-1">
          Private attendee ratings, connection helpfulness scores, and improvement suggestions across
          completed gatherings.
        </p>
      </div>

      {/* Aggregated Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-light-surface-container border-light-outline-variant">
          <CardBody className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary-40">
                Total Reviews
              </p>
              <p className="font-display text-2xl font-extrabold text-primary-20 mt-1 tabular-nums">
                {summary.totalReviews ?? 0}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sage-secondary text-deep-emerald flex items-center justify-center">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
          </CardBody>
        </Card>

        <Card className="bg-light-surface-container border-light-outline-variant">
          <CardBody className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary-40">
                Avg. Experience Rating
              </p>
              <p className="font-display text-2xl font-extrabold text-primary-20 mt-1 tabular-nums">
                {summary.averageRating != null ? `${summary.averageRating} / 5` : '—'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-tertiary-95 text-tertiary-20 flex items-center justify-center">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
            </div>
          </CardBody>
        </Card>

        <Card className="bg-light-surface-container border-light-outline-variant">
          <CardBody className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary-40">
                Avg. Connection Helpfulness
              </p>
              <p className="font-display text-2xl font-extrabold text-primary-20 mt-1 tabular-nums">
                {summary.averageHelpfulness != null ? `${summary.averageHelpfulness} / 5` : '—'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-95 text-deep-emerald flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 bg-light-surface-container border-light-outline-variant">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="sm:col-span-2 flex items-center gap-2">
            <Filter className="w-4 h-4 text-primary-40 shrink-0" />
            <select
              aria-label="Filter feedback by event"
              value={filters.eventId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, eventId: e.target.value, page: 1 }))
              }
              className="w-full px-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 focus:outline-none focus:border-emerald-primary"
            >
              <option value="">All Events</option>
              {eventsList.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title} ({ev.location?.city || 'Event'})
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter feedback by rating"
            value={filters.rating}
            onChange={(e) => setFilters((prev) => ({ ...prev, rating: e.target.value, page: 1 }))}
            className="w-full px-3 py-2 text-sm bg-light-surface border border-light-outline-variant rounded-xl text-primary-20 focus:outline-none focus:border-emerald-primary"
          >
            <option value="">All Star Ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={String(r)}>
                {r} Star{r > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Feedback List */}
      <Card className="p-4 sm:p-5 bg-light-surface-container border-light-outline-variant">
        {loading ? (
          <LoadingState message="Loading attendee feedback..." />
        ) : error ? (
          <ErrorState title="Could not load feedback" message={error} onRetry={fetchFeedback} />
        ) : feedbackItems.length === 0 ? (
          <EmptyState
            icon={MessageSquareHeart}
            title="No feedback matches your filters"
            description="Checked-in attendees can submit private ratings after their meetup ends."
            actionLabel={filters.eventId || filters.rating ? 'Reset Filters' : undefined}
            onAction={
              filters.eventId || filters.rating
                ? () => setFilters({ eventId: '', rating: '', page: 1 })
                : undefined
            }
          />
        ) : (
          <div className="space-y-3">
            {feedbackItems.map((fb) => (
              <div
                key={fb._id}
                className="p-4 rounded-xl border border-light-outline-variant bg-light-surface space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-primary-20">
                      {fb.event?.title || 'Event Feedback'}
                    </p>
                    <p className="text-xs text-primary-40">
                      {fb.user?.fullName || 'Verified Attendee'}
                      {fb.user?.city ? ` (${fb.user.city})` : ''} ·{' '}
                      {formatDateTime(fb.submittedAt || fb.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-95 text-tertiary-20 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      Meetup: {fb.rating}/5
                    </span>
                    {fb.connectionHelpfulness > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-95 text-deep-emerald font-bold">
                        <Users className="w-3.5 h-3.5" />
                        Connecting: {fb.connectionHelpfulness}/5
                      </span>
                    )}
                  </div>
                </div>

                {fb.comment && (
                  <p className="text-sm text-primary-20 bg-white border border-light-outline-variant rounded-lg px-3.5 py-2.5">
                    {fb.comment}
                  </p>
                )}

                {fb.improvementSuggestion && (
                  <p className="text-xs text-primary-30 bg-white/80 border border-light-outline-variant rounded-lg px-3.5 py-2">
                    <span className="font-bold text-primary-20">Suggestion:</span>{' '}
                    {fb.improvementSuggestion}
                  </p>
                )}
              </div>
            ))}

            <PaginationBar
              pagination={pagination}
              onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
