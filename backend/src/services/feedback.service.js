import mongoose from 'mongoose';
import { Feedback } from '../models/feedback.model.js';
import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export class FeedbackService {
  /**
   * Submits post-meetup rating and optional comment for an event.
   * Strictly enforces: event has ended, caller has a confirmed & checked-in booking,
   * and no duplicate feedback exists for (user, event).
   */
  static async submitFeedback(
    userId,
    eventId,
    { rating, connectionHelpfulness = null, comment = '', improvementSuggestion = '' }
  ) {
    const event = await Event.findById(eventId).select(
      '_id title status startDateTime endDateTime'
    );
    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    if (![EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.COMPLETED].includes(event.status)) {
      throw createHttpError('Feedback is unavailable for this event', 400);
    }

    if (!event.endDateTime || new Date(event.endDateTime) > new Date()) {
      throw createHttpError('Feedback can only be submitted after the event has ended', 400);
    }

    const booking = await Booking.findOne({ event: eventId, user: userId });
    if (
      !booking ||
      booking.status !== BOOKING_STATUSES.CONFIRMED ||
      booking.checkedIn !== true
    ) {
      throw createHttpError(
        'Forbidden: Only checked-in attendees can submit post-event feedback',
        403
      );
    }

    const existing = await Feedback.findOne({ event: eventId, user: userId });
    if (existing) {
      throw createHttpError('You have already submitted feedback for this event', 409);
    }

    try {
      const feedback = await Feedback.create({
        user: userId,
        event: eventId,
        booking: booking._id,
        rating,
        connectionHelpfulness: connectionHelpfulness ?? null,
        comment: String(comment || '').trim(),
        improvementSuggestion: String(improvementSuggestion || '').trim(),
        submittedAt: new Date(),
      });

      return {
        _id: feedback._id,
        event: feedback.event,
        rating: feedback.rating,
        connectionHelpfulness: feedback.connectionHelpfulness ?? null,
        comment: feedback.comment,
        improvementSuggestion: feedback.improvementSuggestion || '',
        submittedAt: feedback.submittedAt,
      };
    } catch (err) {
      if (err?.code === 11000) {
        throw createHttpError('You have already submitted feedback for this event', 409);
      }
      throw err;
    }
  }

  /**
   * Returns the authenticated caller's feedback eligibility and own submission (if any) for an event.
   */
  static async getMyEventFeedbackStatus(userId, eventId) {
    const event = await Event.findById(eventId).select(
      '_id title status startDateTime endDateTime'
    );
    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const hasEnded = Boolean(event.endDateTime && new Date(event.endDateTime) <= new Date());
    const [booking, existing] = await Promise.all([
      Booking.findOne({ event: eventId, user: userId }).select('_id status checkedIn'),
      Feedback.findOne({ event: eventId, user: userId }).select(
        '_id event rating connectionHelpfulness comment improvementSuggestion submittedAt'
      ),
    ]);

    const attended = Boolean(
      booking &&
        booking.status === BOOKING_STATUSES.CONFIRMED &&
        booking.checkedIn === true
    );
    const submitted = Boolean(existing);
    const eligible = Boolean(
      hasEnded &&
        attended &&
        !submitted &&
        [EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.COMPLETED].includes(event.status)
    );

    return {
      hasEnded,
      attended,
      eligible,
      submitted,
      feedback: existing || null,
    };
  }

  /**
   * Admin-only retrieval of feedback records with aggregate summary.
   */
  static async listFeedbackForAdmin({ eventId, rating, page = 1, limit = 20 } = {}) {
    const query = {};
    if (eventId) {
      query.event = new mongoose.Types.ObjectId(eventId);
    }
    if (rating) {
      query.rating = Number(rating);
    }

    const skip = (page - 1) * limit;

    const summaryPipeline = [
      { $match: query },
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          averageRating: { $avg: '$rating' },
          averageHelpfulness: { $avg: '$connectionHelpfulness' },
        },
      },
    ];

    const [items, total, summaryRows] = await Promise.all([
      Feedback.find(query)
        .sort({ submittedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'fullName city')
        .populate('event', 'title category startDateTime endDateTime'),
      Feedback.countDocuments(query),
      typeof Feedback.aggregate === 'function'
        ? Feedback.aggregate(summaryPipeline)
        : Promise.resolve([]),
    ]);

    const summaryRow = Array.isArray(summaryRows) ? summaryRows[0] : null;
    const totalReviews = summaryRow?.totalReviews ?? total ?? 0;
    const averageRating =
      summaryRow?.averageRating != null
        ? Math.round(summaryRow.averageRating * 10) / 10
        : null;
    const averageHelpfulness =
      summaryRow?.averageHelpfulness != null
        ? Math.round(summaryRow.averageHelpfulness * 10) / 10
        : null;

    return {
      feedback: items,
      summary: {
        totalReviews,
        averageRating,
        averageHelpfulness,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}

export default FeedbackService;
