'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Star, CheckCircle2, AlertCircle, MessageSquareHeart, Loader2 } from 'lucide-react';
import { feedbackService } from '../../services/feedback.service.js';
import Button from '../common/Button.js';
import { formatDateTime } from '../../utils/formatters.js';

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Loved it',
};

export default function FeedbackPromptCard({
  eventId,
  eventTitle,
  hasEnded = false,
  isAuthenticated = false,
  compact = false,
  className = '',
  onSubmitted,
}) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusData, setStatusData] = useState(null);

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [justSubmitted, setJustSubmitted] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!eventId || !isAuthenticated || !hasEnded) return;
    setStatusLoading(true);
    setStatusError('');
    try {
      const response = await feedbackService.getMyEventFeedbackStatus(eventId);
      setStatusData(response?.data || null);
    } catch (err) {
      setStatusError(err?.message || 'Unable to load meetup feedback status.');
    } finally {
      setStatusLoading(false);
    }
  }, [eventId, isAuthenticated, hasEnded]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  if (!isAuthenticated || !hasEnded || !eventId) {
    return null;
  }

  if (statusLoading) {
    return (
      <div
        className={`rounded-2xl border border-[#EFEAE4] bg-white p-5 shadow-sm flex items-center gap-3 text-sm text-[#786D67] ${className}`}
      >
        <Loader2 className="h-4 w-4 animate-spin text-[#EF5A2A]" />
        <span>Checking your meetup feedback eligibility...</span>
      </div>
    );
  }

  if (statusError) {
    return (
      <div
        className={`rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-800 flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{statusError}</span>
        </div>
        <button
          type="button"
          onClick={loadStatus}
          className="text-xs font-bold underline hover:no-underline shrink-0"
        >
          Retry
        </button>
      </div>
    );
  }

  // Non-attendees must not see or access the feedback submission flow.
  if (!statusData || !statusData.attended) {
    return null;
  }

  const submittedFeedback = statusData.feedback;

  if (statusData.submitted && submittedFeedback) {
    return (
      <div
        className={`rounded-2xl border border-emerald-200 bg-emerald-50/60 ${
          compact ? 'p-4' : 'p-6'
        } shadow-sm ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1A1614]">
                {justSubmitted ? 'Thank you for your feedback!' : 'Feedback Submitted'}
              </h3>
              <p className="text-xs text-[#6B5E57] mt-0.5">
                {eventTitle ? `Your review for ${eventTitle}` : 'Your review for this meetup'} was recorded
                {submittedFeedback.submittedAt
                  ? ` on ${formatDateTime(submittedFeedback.submittedAt)}`
                  : '.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0" aria-label={`Rated ${submittedFeedback.rating} out of 5`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-4 w-4 ${
                  star <= submittedFeedback.rating
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-[#D6CEC7]'
                }`}
              />
            ))}
          </div>
        </div>

        {submittedFeedback.comment && (
          <p className="mt-3 rounded-xl bg-white/90 border border-emerald-100 px-3.5 py-2.5 text-sm text-[#3F3632]">
            &ldquo;{submittedFeedback.comment}&rdquo;
          </p>
        )}
      </div>
    );
  }

  if (!statusData.eligible) {
    return null;
  }

  const activeRating = hoverRating || rating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!rating || rating < 1 || rating > 5) {
      setSubmitError('Please choose a rating from 1 to 5 stars.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await feedbackService.submitEventFeedback(eventId, {
        rating,
        comment: comment.trim() || undefined,
      });
      const created = response?.data?.feedback;
      setStatusData({
        ...statusData,
        eligible: false,
        submitted: true,
        feedback: created || {
          event: eventId,
          rating,
          comment: comment.trim() || null,
          submittedAt: new Date().toISOString(),
        },
      });
      setJustSubmitted(true);
      if (typeof onSubmitted === 'function') {
        onSubmitted(created);
      }
    } catch (err) {
      setSubmitError(err?.message || 'Unable to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-[#F3D8CC] bg-[#FFF8F4] ${
        compact ? 'p-4' : 'p-6'
      } shadow-sm ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-[#FBE5D8] text-[#D84315] flex items-center justify-center shrink-0">
          <MessageSquareHeart className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-bold text-[#1A1614]">
            How was {eventTitle ? `"${eventTitle}"` : 'the meetup'}?
          </h3>
          <p className="text-xs text-[#6B5E57] mt-0.5">
            Your check-in was verified. Share a private post-meetup rating to help keep VibeMeet great.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <label className="block text-xs font-bold uppercase tracking-wider text-[#6B5E57] mb-2">
          Overall Rating
        </label>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Meetup rating">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeRating;
              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} star${star > 1 ? 's' : ''} - ${RATING_LABELS[star]}`}
                  disabled={submitting}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => {
                    setRating(star);
                    setSubmitError('');
                  }}
                  className="p-1 rounded-lg transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#EF5A2A] disabled:opacity-50"
                >
                  <Star
                    className={`h-7 w-7 transition-colors ${
                      filled ? 'fill-amber-400 text-amber-400' : 'text-[#D6CEC7]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          {activeRating > 0 && (
            <span className="text-sm font-semibold text-[#D84315]">
              {RATING_LABELS[activeRating]}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor={`feedback-comment-${eventId}`}
            className="text-xs font-bold uppercase tracking-wider text-[#6B5E57]"
          >
            Optional Note
          </label>
          <span className="text-[11px] text-[#8E817A]">{comment.length}/1000</span>
        </div>
        <textarea
          id={`feedback-comment-${eventId}`}
          rows={compact ? 2 : 3}
          maxLength={1000}
          disabled={submitting}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="What stood out about the host, group vibe, or venue?"
          className="w-full rounded-xl border border-[#E5DDD5] bg-white px-3.5 py-2.5 text-sm text-[#1A1614] placeholder:text-[#A39890] focus:border-[#EF5A2A] focus:outline-none focus:ring-2 focus:ring-[#EF5A2A]/20 disabled:opacity-60"
        />
      </div>

      {submitError && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button type="submit" isLoading={submitting} disabled={submitting || rating === 0}>
          Submit Feedback
        </Button>
      </div>
    </form>
  );
}
