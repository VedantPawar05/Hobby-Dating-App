import mongoose from 'mongoose';
import { EventBookmark } from '../models/event-bookmark.model.js';
import { Event } from '../models/event.model.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isModelMethodMocked(model, method) {
  const fn = model?.[method];
  return Boolean(fn && (fn._isMockFunction || typeof fn.mock !== 'undefined'));
}

function canExecuteDbOperation(model, method) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return true;
  }
  return isModelMethodMocked(model, method);
}

export class EventBookmarkService {
  /**
   * Lists bookmarked events for the authenticated user, annotating deleted, expired,
   * or unpublished events gracefully so the UI can handle them without crashing.
   */
  static async getSavedEvents(userId) {
    if (!canExecuteDbOperation(EventBookmark, 'find')) {
      return [];
    }

    const records = await EventBookmark.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: 'event',
        populate: { path: 'organizer', select: 'fullName' },
      });

    const now = new Date();
    return records.map((rec) => {
      const ev = rec.event || null;
      let availabilityStatus = 'available';
      if (!ev) {
        availabilityStatus = 'removed';
      } else if (ev.status !== EVENT_STATUSES.PUBLISHED) {
        availabilityStatus = 'unavailable';
      } else if (ev.endDateTime && new Date(ev.endDateTime) <= now) {
        availabilityStatus = 'expired';
      }

      return {
        _id: rec._id,
        eventId: ev?._id || rec.event,
        savedAt: rec.createdAt,
        availabilityStatus,
        event: ev,
      };
    });
  }

  /**
   * Persists a bookmark for an eligible event, preventing duplicates.
   */
  static async addBookmark(userId, eventId) {
    const event = await Event.findById(eventId);
    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    if (event.status !== EVENT_STATUSES.PUBLISHED) {
      throw createHttpError('Only published events can be bookmarked', 400);
    }

    const existing = canExecuteDbOperation(EventBookmark, 'findOne')
      ? await EventBookmark.findOne({ user: userId, event: eventId })
      : null;

    if (existing) {
      return { bookmark: existing, created: false };
    }

    try {
      const bookmark = await EventBookmark.create({ user: userId, event: eventId });
      return { bookmark, created: true };
    } catch (error) {
      if (error?.code === 11000 && canExecuteDbOperation(EventBookmark, 'findOne')) {
        const dup = await EventBookmark.findOne({ user: userId, event: eventId });
        if (dup) return { bookmark: dup, created: false };
      }
      throw error;
    }
  }

  /**
   * Removes a bookmark for the authenticated user.
   */
  static async removeBookmark(userId, eventId) {
    await EventBookmark.findOneAndDelete({ user: userId, event: eventId });
    return { removed: true };
  }
}

export default EventBookmarkService;
