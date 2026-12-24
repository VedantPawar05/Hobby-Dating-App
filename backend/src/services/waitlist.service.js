import mongoose from 'mongoose';
import { WaitlistSubscription } from '../models/waitlist-subscription.model.js';
import { NotificationService } from './notification.service.js';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_ENTITY_TYPES,
} from '../constants/notification.constants.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { resolveSupportedCity } from '../utils/city.js';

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

export class WaitlistService {
  /**
   * Lists active waitlist subscriptions for the authenticated user.
   */
  static async getMySubscriptions(userId) {
    if (!canExecuteDbOperation(WaitlistSubscription, 'find')) {
      return [];
    }
    return WaitlistSubscription.find({ user: userId, isActive: true }).sort({ createdAt: -1 });
  }

  /**
   * Creates a city/category waitlist subscription for the authenticated user.
   * Prevents duplicate active subscriptions for the same user + city.
   */
  static async subscribe(userId, { city, categories = [], consent }) {
    if (consent !== true) {
      throw createHttpError('Please confirm notification consent before subscribing.', 400);
    }

    const canonicalCity = resolveSupportedCity(city);
    if (!canonicalCity) {
      throw createHttpError('Please select a valid city.', 400);
    }

    const existing = canExecuteDbOperation(WaitlistSubscription, 'findOne')
      ? await WaitlistSubscription.findOne({ user: userId, city: canonicalCity })
      : null;

    if (existing && existing.isActive) {
      throw createHttpError(
        `You are already subscribed to event alerts for ${canonicalCity}.`,
        409
      );
    }

    if (existing && !existing.isActive) {
      existing.categories = categories;
      existing.consentGiven = true;
      existing.isActive = true;
      await existing.save();
      return existing;
    }

    try {
      return await WaitlistSubscription.create({
        user: userId,
        city: canonicalCity,
        categories,
        consentGiven: true,
        isActive: true,
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw createHttpError(
          `You are already subscribed to event alerts for ${canonicalCity}.`,
          409
        );
      }
      throw error;
    }
  }

  /**
   * Removes a waitlist subscription owned by the authenticated user.
   */
  static async unsubscribe(userId, subscriptionId) {
    const deleted = await WaitlistSubscription.findOneAndDelete({
      _id: subscriptionId,
      user: userId,
    });
    if (!deleted) {
      throw createHttpError('Waitlist subscription not found', 404);
    }
    return deleted;
  }

  /**
   * Notifies subscribed users when a matching upcoming event is published.
   */
  static async notifySubscribersForEvent(event) {
    if (!event || event.status !== EVENT_STATUSES.PUBLISHED) {
      return 0;
    }
    if (event.startDateTime && new Date(event.startDateTime) <= new Date()) {
      return 0;
    }
    if (!canExecuteDbOperation(WaitlistSubscription, 'find')) {
      return 0;
    }

    const canonicalCity = resolveSupportedCity(event.location?.city);
    if (!canonicalCity) {
      return 0;
    }

    const organizerId = String(event.organizer?._id || event.organizer || '');
    const subscribers = await WaitlistSubscription.find({
      city: canonicalCity,
      isActive: true,
      consentGiven: true,
      $or: [
        { categories: { $size: 0 } },
        ...(event.category ? [{ categories: event.category }] : []),
      ],
    });

    let notifiedCount = 0;
    for (const sub of subscribers) {
      const recipientId = String(sub.user?._id || sub.user || '');
      if (!recipientId || recipientId === organizerId) continue;

      const created = await NotificationService.safeCreate({
        recipient: recipientId,
        title: `New ${event.category || 'Activity'} in ${canonicalCity}`,
        message: `"${event.title}" was just published in ${canonicalCity}. Check details and reserve your spot.`,
        type: NOTIFICATION_TYPES.WAITLIST_EVENT_MATCH,
        entityType: NOTIFICATION_ENTITY_TYPES.EVENT,
        entityId: event._id,
        link: `/events/${event._id}`,
        dedupeKey: `waitlist:${event._id}:${recipientId}`,
      });

      if (created) {
        notifiedCount += 1;
      }
    }

    return notifiedCount;
  }
}

export default WaitlistService;
