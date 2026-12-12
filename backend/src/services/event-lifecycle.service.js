import mongoose from 'mongoose';
import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import { NotificationService } from './notification.service.js';
import { NOTIFICATION_TYPES } from '../constants/notification.constants.js';
import { BookingService } from './booking.service.js';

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

const DEFAULT_INTERVAL_MS = 60 * 1000;
let lifecycleTimer = null;

/**
 * Transitions published events whose endDateTime has elapsed to 'completed'.
 * Also dispatches idempotent mixer-activation notifications to verified checked-in attendees.
 * Cancelled, rejected, draft, pending, and active/upcoming events are untouched.
 *
 * @param {Date} [now=new Date()]
 */
export async function syncCompletedEvents(now = new Date()) {
  const result = await Event.updateMany(
    {
      status: EVENT_STATUSES.PUBLISHED,
      endDateTime: { $lte: now },
    },
    {
      $set: { status: EVENT_STATUSES.COMPLETED },
    }
  );

  const modifiedCount = result?.modifiedCount ?? 0;

  if (
    modifiedCount > 0 &&
    canExecuteDbOperation(Event, 'find') &&
    canExecuteDbOperation(Booking, 'find')
  ) {
    const windowCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const activeMixerEvents = await Event.find({
      status: EVENT_STATUSES.COMPLETED,
      endDateTime: { $lte: now, $gt: windowCutoff },
    }).select('_id title');

    for (const ev of activeMixerEvents || []) {
      const checkedInBookings = await Booking.find({
        event: ev._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      }).select('user');

      for (const b of checkedInBookings || []) {
        await NotificationService.safeCreate({
          recipient: b.user,
          title: 'Post-Event Mixer is Now Open!',
          message: `The 24-hour post-event mixer for "${ev.title}" is now active. Connect with attendees you met!`,
          type: NOTIFICATION_TYPES.MIXER_ACTIVE,
          entityType: 'event',
          entityId: ev._id,
          link: `/events/${ev._id}/mixer`,
          dedupeKey: `mixer_open:${ev._id}:${b.user}`,
        });
      }
    }
  }

  return {
    matchedCount: result?.matchedCount ?? 0,
    modifiedCount,
    checkedAt: now,
  };
}

/**
 * Runs lifecycle sync on demand only when Mongoose has an active database connection.
 * Prevents unmocked database calls from hanging isolated unit tests.
 */
export async function syncCompletedEventsIfConnected(now = new Date()) {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }
  await BookingService.releaseExpiredPendingBookings({ now });
  return syncCompletedEvents(now);
}

/**
 * Starts the periodic background event lifecycle scheduler.
 * @param {number} [intervalMs=60000]
 */
export function startEventLifecycleScheduler(intervalMs = DEFAULT_INTERVAL_MS) {
  if (lifecycleTimer) {
    return lifecycleTimer;
  }

  const runSync = async () => {
    try {
      const outcome = await syncCompletedEventsIfConnected(new Date());
      if (outcome && outcome.modifiedCount > 0) {
        console.log(
          `[Lifecycle] Marked ${outcome.modifiedCount} ended event(s) as completed`
        );
      }
    } catch (error) {
      console.error('[Lifecycle] Failed to sync completed events:', error.message);
    }
  };

  // Run an initial sweep right after server startup, then repeat on interval
  void runSync();

  lifecycleTimer = setInterval(runSync, intervalMs);
  if (typeof lifecycleTimer.unref === 'function') {
    lifecycleTimer.unref();
  }

  return lifecycleTimer;
}

/**
 * Stops the background event lifecycle scheduler cleanly during shutdown.
 */
export function stopEventLifecycleScheduler() {
  if (lifecycleTimer) {
    clearInterval(lifecycleTimer);
    lifecycleTimer = null;
  }
}
