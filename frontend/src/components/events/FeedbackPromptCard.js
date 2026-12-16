'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Star, CheckCircle2, AlertCircle, MessageSquareHeart, Loader2, Sparkles } from 'lucide-react';
import { feedbackService } from '../../services/feedback.service.js';
import Button from '../common/Button.js';
import { formatDateTime } from '../../utils/formatters.js';

const EXPERIENCE_LABELS = {
  1: 'Needs work',
  2: 'Okay',
  3: 'Good',
  4: 'Great',
  5: 'Loved it',
};

const HELPFUL_LABELS = {
  1: 'Not helpful',
  2: 'Slightly helpful',
  3: 'Somewhat helpful',
  4: 'Very helpful',
  5: 'Super helpful',
};

function StarRatingInput({ label, value, onChange, labels, disabled, groupName }) {
  const [hover, setHover] = useState(0);
  const active = hover || value;

  return (
    <div>
      <label className="block text-xs font-bold uppercase tracking-wider text-[#123524] mb-2">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="radiogroup" aria-label={groupName}>
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= active;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={value === star}
                aria-label={`${groupName}: ${star} out of 5 - ${labels[star]}`}
                disabled={disabled}
                onMouseEnter={() => setHover(star)}
                onMouseLeave={() => setHover(0)}
                onClick={() => onChange(star)}
                className="p-1 rounded-xl transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#123524] disabled:opacity-50 cursor-pointer"
              >
                <Star
                  className={`h-6 w-6 sm:h-7 sm:w-7 transition-colors ${
                    filled ? 'fill-amber-400 text-amber-400' : 'text-[#123524]/25'
                  }`}
                />
              </button>
            );
          })}
        </div>
        {active > 0 && (
          <span className="px-3 py-0.5 rounded-full bg-[#B5F261] text-[#123524] text-xs font-bold">
            {labels[active]}
          </span>
        )}
      </div>
    </div>
  );
}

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
  const [connectionHelpfulness, setConnectionHelpfulness] = useState(0);
  const [comment, setComment] = useState('');
  const [improvementSuggestion, setImprovementSuggestion] = useState('');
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
        className={`rounded-3xl border border-[#123524]/12 bg-white p-5 flex items-center gap-3 text-sm text-[#123524]/70 ${className}`}
      >
        <Loader2 className="h-4 w-4 animate-spin text-[#123524]" />
        <span>Checking your meetup feedback eligibility...</span>
      </div>
    );
  }

  if (statusError) {
    return (
      <div
        className={`rounded-3xl bg-[#FDE69A] p-4 text-sm text-[#123524] flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{statusError}</span>
        </div>
        <button
          type="button"
          onClick={loadStatus}
          className="text-xs font-bold underline hover:no-underline shrink-0 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!statusData || !statusData.attended) {
    return null;
  }

  const submittedFeedback = statusData.feedback;

  if (statusData.submitted && submittedFeedback) {
    return (
      <div
        className={`rounded-3xl bg-[#C6E9D1]/65 border border-[#123524]/15 ${
          compact ? 'p-4' : 'p-6'
        } space-y-3 ${className}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#123524] text-[#B5F261] flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#123524]">
                {justSubmitted ? 'Thank you for sharing your feedback!' : 'Feedback Recorded'}
              </h3>
              <p className="text-xs text-[#123524]/70 mt-0.5">
                {eventTitle ? `Your review for ${eventTitle}` : 'Your review for this meetup'} was saved
                {submittedFeedback.submittedAt
                  ? ` on ${formatDateTime(submittedFeedback.submittedAt)}`
                  : '.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1" aria-label={`Experience rated ${submittedFeedback.rating} out of 5`}>
              <span className="font-bold text-[#123524]">Meetup:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3.5 w-3.5 ${
                    star <= submittedFeedback.rating
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[#123524]/25'
                  }`}
                />
              ))}
            </div>
            {submittedFeedback.connectionHelpfulness > 0 && (
              <div
                className="flex items-center gap-1"
                aria-label={`Connecting rated ${submittedFeedback.connectionHelpfulness} out of 5`}
              >
                <span className="font-bold text-[#123524]">Connecting:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-3.5 w-3.5 ${
                      star <= submittedFeedback.connectionHelpfulness
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-[#123524]/25'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {submittedFeedback.comment && (
          <p className="rounded-2xl bg-white/85 px-4 py-3 text-sm text-[#123524]">
            &ldquo;{submittedFeedback.comment}&rdquo;
          </p>
        )}
        {submittedFeedback.improvementSuggestion && (
          <p className="rounded-2xl bg-white/70 px-4 py-2.5 text-xs text-[#123524]/80">
            <span className="font-bold text-[#123524]">Suggestion:</span>{' '}
            {submittedFeedback.improvementSuggestion}
          </p>
        )}
      </div>
    );
  }

  if (!statusData.eligible) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!rating || rating < 1 || rating > 5) {
      setSubmitError('Please rate your overall meetup experience (1 to 5 stars).');
      return;
    }

    if (!connectionHelpfulness || connectionHelpfulness < 1 || connectionHelpfulness > 5) {
      setSubmitError('Please rate how helpful VibeMeet was for meeting people (1 to 5 stars).');
      return;
    }

    setSubmitting(true);
    try {
      const response = await feedbackService.submitEventFeedback(eventId, {
        rating,
        connectionHelpfulness,
        comment: comment.trim() || undefined,
        improvementSuggestion: improvementSuggestion.trim() || undefined,
      });
      const created = response?.data?.feedback;
      setStatusData({
        ...statusData,
        eligible: false,
        submitted: true,
        feedback: created || {
          event: eventId,
          rating,
          connectionHelpfulness,
          comment: comment.trim() || '',
          improvementSuggestion: improvementSuggestion.trim() || '',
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
      className={`rounded-3xl border border-[#123524]/12 bg-white ${
        compact ? 'p-5' : 'p-6 sm:p-7'
      } space-y-5 ${className}`}
    >
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-[#FDE69A] text-[#123524] flex items-center justify-center shrink-0">
          <MessageSquareHeart className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#123524]/60 mb-0.5">
            <Sparkles className="h-3 w-3" />
            <span>Private Post-Meetup Check-In</span>
          </div>
          <h3 className="font-display text-lg font-bold text-[#123524]">
            How was {eventTitle ? `"${eventTitle}"` : 'this meetup'}?
          </h3>
          <p className="text-xs text-[#123524]/70 mt-0.5">
            Your feedback stays private with the VibeMeet team to help improve future gatherings.
          </p>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-5 pt-1`}>
        <StarRatingInput
          label="1. Overall Meetup Experience *"
          groupName="Overall meetup experience"
          value={rating}
          onChange={(val) => {
            setRating(val);
            setSubmitError('');
          }}
          labels={EXPERIENCE_LABELS}
          disabled={submitting}
        />

        <StarRatingInput
          label="2. Helpful for Meeting People? *"
          groupName="Connection helpfulness"
          value={connectionHelpfulness}
          onChange={(val) => {
            setConnectionHelpfulness(val);
            setSubmitError('');
          }}
          labels={HELPFUL_LABELS}
          disabled={submitting}
        />
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={`feedback-comment-${eventId}`}
              className="text-xs font-bold uppercase tracking-wider text-[#123524]"
            >
              Written Feedback (Optional)
            </label>
            <span className="text-[11px] text-[#123524]/55">{comment.length}/1000</span>
          </div>
          <textarea
            id={`feedback-comment-${eventId}`}
            rows={compact ? 2 : 3}
            maxLength={1000}
            disabled={submitting}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What worked well with the activity, host, or group energy?"
            className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524] disabled:opacity-60"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={`feedback-suggestion-${eventId}`}
              className="text-xs font-bold uppercase tracking-wider text-[#123524]"
            >
              Suggestion for Improvement (Optional)
            </label>
            <span className="text-[11px] text-[#123524]/55">
              {improvementSuggestion.length}/1000
            </span>
          </div>
          <textarea
            id={`feedback-suggestion-${eventId}`}
            rows={compact ? 2 : 3}
            maxLength={1000}
            disabled={submitting}
            value={improvementSuggestion}
            onChange={(e) => setImprovementSuggestion(e.target.value)}
            placeholder="Anything we can make smoother next time (venue, timing, icebreakers)?"
            className="w-full rounded-2xl border border-[#123524]/15 bg-[#F8F5EE] px-4 py-3 text-sm text-[#123524] placeholder:text-[#123524]/45 focus:outline-none focus:ring-2 focus:ring-[#123524] disabled:opacity-60"
          />
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#991B1B] flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="lime"
          size={compact ? 'sm' : 'md'}
          loading={submitting}
          disabled={submitting}
        >
          Submit Feedback
        </Button>
      </div>
    </form>
  );
}
