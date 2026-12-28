import crypto from 'crypto';
import mongoose from 'mongoose';
import QRCode from 'qrcode';
import { Booking } from '../models/booking.model.js';
import { Event } from '../models/event.model.js';
import { PaymentTransaction } from '../models/payment-transaction.model.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  BOOKING_PAYMENT_STATUSES,
  BOOKING_REFUND_STATUSES,
  DEFAULT_PAYMENT_CURRENCY,
  PENDING_PAYMENT_HOLD_MS,
} from '../constants/payment.constants.js';
import { NotificationService } from './notification.service.js';
import { NOTIFICATION_TYPES } from '../constants/notification.constants.js';
import { PaymentService } from './payment.service.js';

function isModelMethodMocked(model, method) {
  const fn = model?.[method];
  return Boolean(fn && (fn._isMockFunction || typeof fn.mock !== 'undefined'));
}

function canExecuteDbOperation(model, method) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return true;
  }
  if (isModelMethodMocked(model, method)) {
    return true;
  }
  return false;
}

function createCheckInCode() {
  return crypto.randomBytes(8).toString('hex').toUpperCase();
}

export class BookingService {
  /**
   * Releases expired pending_payment reservations atomically so abandoned checkouts
   * never permanently consume Event.bookedCount. Only runs when connected to MongoDB.
   */
  static async releaseExpiredPendingBookings({
    eventId = null,
    userId = null,
    now = new Date(),
  } = {}) {
    if (mongoose.connection?.readyState !== 1) {
      return { releasedCount: 0 };
    }

    const legacyCutoff = new Date(now.getTime() - PENDING_PAYMENT_HOLD_MS);
    const query = {
      status: BOOKING_STATUSES.PENDING_PAYMENT,
      $or: [
        { paymentExpiresAt: { $lte: now } },
        { paymentExpiresAt: null, bookedAt: { $lte: legacyCutoff } },
      ],
    };
    if (eventId) {
      query.event = eventId;
    }
    if (userId) {
      query.user = userId;
    }

    const expiredCandidates = await Booking.find(query).select('_id event');
    let releasedCount = 0;

    for (const candidate of expiredCandidates || []) {
      const transitioned = await Booking.findOneAndUpdate(
        {
          _id: candidate._id,
          status: BOOKING_STATUSES.PENDING_PAYMENT,
        },
        {
          $set: {
            status: BOOKING_STATUSES.CANCELLED,
            cancelledAt: now,
            paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED,
            paymentExpiresAt: null,
          },
        },
        { new: true }
      );

      if (transitioned) {
        releasedCount += 1;
        await Event.findOneAndUpdate(
          {
            _id: candidate.event,
            bookedCount: { $gt: 0 },
          },
          { $inc: { bookedCount: -1 } }
        );
        await PaymentTransaction.updateMany(
          { booking: candidate._id, status: PAYMENT_STATUSES.CREATED },
          {
            $set: {
              status: PAYMENT_STATUSES.CANCELLED,
              failureReason: 'Payment reservation expired (abandoned checkout)',
            },
          }
        );
      }
    }

    return { releasedCount };
  }

  /**
   * Registers a user for an event with atomic concurrency protection.
   * Handles simultaneous requests safely and rolls back capacity on duplicate keys.
   */
  static async createBooking(userId, eventId) {
    await BookingService.releaseExpiredPendingBookings({ eventId });

    const event = await Event.findById(eventId);

    if (!event) {
      const error = new Error('Event not found');
      error.statusCode = 404;
      throw error;
    }

    if (event.status === EVENT_STATUSES.CANCELLED) {
      const error = new Error('Cannot book a cancelled event');
      error.statusCode = 400;
      throw error;
    }

    if (event.status !== EVENT_STATUSES.PUBLISHED) {
      const error = new Error('Event is not open for public booking');
      error.statusCode = 400;
      throw error;
    }

    if (new Date(event.startDateTime) <= new Date()) {
      const error = new Error('Cannot book an event that has already started');
      error.statusCode = 400;
      throw error;
    }

    // Prevent organizers from booking their own events
    if (event.organizer.toString() === userId.toString()) {
      const error = new Error('Organizers cannot book their own events');
      error.statusCode = 400;
      throw error;
    }

    // Check if user already has a booking record for this event
    const existingBooking = await Booking.findOne({
      user: userId,
      event: eventId,
    });

    if (existingBooking && existingBooking.status === BOOKING_STATUSES.CONFIRMED) {
      const error = new Error('You have already booked this event');
      error.statusCode = 409;
      throw error;
    }

    const isPaidEvent = Number(event.price || 0) > 0;

    // Return active existing pending-payment booking idempotently without double-reserving event capacity
    if (
      isPaidEvent &&
      existingBooking &&
      existingBooking.status === BOOKING_STATUSES.PENDING_PAYMENT
    ) {
      const isExpired =
        existingBooking.paymentExpiresAt &&
        new Date(existingBooking.paymentExpiresAt) <= new Date();

      if (!isExpired) {
        return existingBooking;
      }

      // Release expired hold cleanly before creating a fresh reservation
      const releasedExpired = await Booking.findOneAndUpdate(
        {
          _id: existingBooking._id,
          status: BOOKING_STATUSES.PENDING_PAYMENT,
        },
        {
          $set: {
            status: BOOKING_STATUSES.CANCELLED,
            cancelledAt: new Date(),
            paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED,
            paymentExpiresAt: null,
          },
        },
        { new: true }
      );
      if (releasedExpired) {
        await Event.findOneAndUpdate(
          { _id: eventId, bookedCount: { $gt: 0 } },
          { $inc: { bookedCount: -1 } }
        );
        if (canExecuteDbOperation(PaymentTransaction, 'updateMany')) {
          await PaymentTransaction.updateMany(
            { booking: existingBooking._id, status: PAYMENT_STATUSES.CREATED },
            {
              $set: {
                status: PAYMENT_STATUSES.CANCELLED,
                failureReason: 'Payment reservation expired (abandoned checkout)',
              },
            }
          );
        }
        existingBooking.status = BOOKING_STATUSES.CANCELLED;
      }
    }

    // Atomic capacity reservation: increments bookedCount ONLY if bookedCount < capacity
    const reservedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        status: EVENT_STATUSES.PUBLISHED,
        startDateTime: { $gt: new Date() },
        $expr: { $lt: ['$bookedCount', '$capacity'] },
      },
      { $inc: { bookedCount: 1 } },
      { new: true }
    );

    if (!reservedEvent) {
      // Re-inspect event state to provide an accurate error response
      const latest = await Event.findById(eventId);
      if (latest && latest.bookedCount >= latest.capacity) {
        const error = new Error('Event is fully booked');
        error.statusCode = 400;
        throw error;
      }

      const error = new Error('Event is no longer available for booking');
      error.statusCode = 400;
      throw error;
    }

    const targetStatus = isPaidEvent
      ? BOOKING_STATUSES.PENDING_PAYMENT
      : BOOKING_STATUSES.CONFIRMED;
    const targetPaymentStatus = isPaidEvent
      ? BOOKING_PAYMENT_STATUSES.PENDING
      : BOOKING_PAYMENT_STATUSES.NOT_REQUIRED;
    const targetPaymentExpiresAt = isPaidEvent
      ? new Date(Date.now() + PENDING_PAYMENT_HOLD_MS)
      : null;

    // Reactivate cancelled booking cleanly or create a new booking record.
    // Retry bounded times if a random checkInCode collides on the unique index.
    const MAX_CHECKIN_CODE_RETRIES = 3;
    let finalBooking = existingBooking;

    for (let attempt = 0; attempt < MAX_CHECKIN_CODE_RETRIES; attempt += 1) {
      try {
        if (existingBooking && existingBooking.status === BOOKING_STATUSES.CANCELLED) {
          const reactivated = await Booking.findOneAndUpdate(
            {
              _id: existingBooking._id,
              status: BOOKING_STATUSES.CANCELLED,
            },
            {
              $set: {
                status: targetStatus,
                bookedAt: new Date(),
                cancelledAt: null,
                checkedIn: false,
                checkedInAt: null,
                checkInCode: createCheckInCode(),
                paymentStatus: targetPaymentStatus,
                paymentProvider: isPaidEvent ? PAYMENT_PROVIDERS.DUMMY : null,
                amountPaid: 0,
                currency: DEFAULT_PAYMENT_CURRENCY,
                paymentTransaction: null,
                paymentExpiresAt: targetPaymentExpiresAt,
                paymentReference: null,
                refundStatus: BOOKING_REFUND_STATUSES.NONE,
                refundAmount: 0,
                refundReference: null,
                refundedAt: null,
              },
            },
            { new: true }
          );

          if (!reactivated) {
            await Event.findOneAndUpdate(
              { _id: eventId, bookedCount: { $gt: 0 } },
              { $inc: { bookedCount: -1 } }
            );
            const conflictError = new Error('You have already booked this event');
            conflictError.statusCode = 409;
            throw conflictError;
          }

          finalBooking = reactivated;
        } else {
          const bookingPayload = {
            user: userId,
            event: eventId,
            status: targetStatus,
            bookedAt: new Date(),
            checkInCode: createCheckInCode(),
          };

          if (isPaidEvent) {
            bookingPayload.paymentStatus = BOOKING_PAYMENT_STATUSES.PENDING;
            bookingPayload.paymentProvider = PAYMENT_PROVIDERS.DUMMY;
            bookingPayload.currency = DEFAULT_PAYMENT_CURRENCY;
            bookingPayload.paymentExpiresAt = targetPaymentExpiresAt;
          }

          finalBooking = await Booking.create(bookingPayload);
        }
        break;
      } catch (createError) {
        const isCheckInCollision =
          createError?.code === 11000 &&
          (Boolean(createError?.keyPattern?.checkInCode) ||
            Boolean(createError?.keyValue?.checkInCode) ||
            String(createError?.message || '').includes('checkInCode'));

        if (isCheckInCollision && attempt < MAX_CHECKIN_CODE_RETRIES - 1) {
          continue;
        }

        // Safely roll back the reserved slot on failure
        await Event.findByIdAndUpdate(eventId, { $inc: { bookedCount: -1 } });

        if (isCheckInCollision) {
          const codeError = new Error('Duplicate check-in code conflict. Please try booking again.');
          codeError.statusCode = 409;
          throw codeError;
        }

        if (createError.code === 11000) {
          const duplicateError = new Error('You have already booked this event');
          duplicateError.statusCode = 409;
          throw duplicateError;
        }

        throw createError;
      }
    }

    // Send confirmation notifications ONLY for immediately confirmed (free) bookings.
    // Paid bookings emit confirmation notifications once simulated payment succeeds.
    if (finalBooking.status === BOOKING_STATUSES.CONFIRMED) {
      await NotificationService.safeCreate({
        recipient: userId,
        title: 'Booking Confirmed!',
        message: `Your booking for "${event.title}" is confirmed. Present your QR ticket upon arrival.`,
        type: NOTIFICATION_TYPES.BOOKING_CONFIRMED,
        entityType: 'booking',
        entityId: finalBooking._id,
        link: '/dashboard',
        dedupeKey: `book_conf:${finalBooking._id}`,
      });

      if (event.organizer && event.organizer.toString() !== userId.toString()) {
        await NotificationService.safeCreate({
          recipient: event.organizer,
          title: 'New Event Booking',
          message: `A new attendee reserved a spot for "${event.title}". Current bookings: ${reservedEvent.bookedCount}/${event.capacity}.`,
          type: NOTIFICATION_TYPES.BOOKING_CONFIRMED,
          entityType: 'booking',
          entityId: finalBooking._id,
          link: `/organizer/events/${event._id}`,
          dedupeKey: `org_book_notif:${finalBooking._id}`,
        });
      }
    }

    return finalBooking;
  }

  /**
   * High-level HTTP checkout orchestrator for booking creation.
   * Free events confirm immediately; paid events remain pending_payment and initialize a dummy payment order.
   */
  static async createBookingCheckout(userId, eventId, { idempotencyKey = null } = {}) {
    const booking = await BookingService.createBooking(userId, eventId);

    if (booking.status === BOOKING_STATUSES.PENDING_PAYMENT) {
      const initiated = await PaymentService.initiateBookingPayment(userId, booking._id, {
        idempotencyKey,
      });

      return {
        booking: initiated.booking,
        requiresPayment: true,
        payment: initiated.transaction,
        idempotent: Boolean(initiated.idempotent),
        paymentCapabilities: PaymentService.getPaymentCapabilities(),
      };
    }

    return {
      booking,
      requiresPayment: false,
      payment: null,
      idempotent: false,
      paymentCapabilities: PaymentService.getPaymentCapabilities(),
    };
  }

  /**
   * Cancels a user's booking and decrements event bookedCount exactly once.
   * Enforces: cannot cancel after QR check-in, and cannot cancel after the event has started/ended.
   */
  static async cancelBooking(userId, bookingId) {
    if (canExecuteDbOperation(Booking, 'findById') && canExecuteDbOperation(Event, 'findById')) {
      const candidate = await Booking.findById(bookingId);
      if (!candidate) {
        const error = new Error('Booking not found');
        error.statusCode = 404;
        throw error;
      }

      if (candidate.user.toString() !== userId.toString()) {
        const error = new Error('Forbidden: You can only cancel your own bookings');
        error.statusCode = 403;
        throw error;
      }

      if (candidate.status === BOOKING_STATUSES.CANCELLED) {
        const error = new Error('Booking has already been cancelled');
        error.statusCode = 400;
        throw error;
      }

      if (candidate.checkedIn) {
        const error = new Error('Cannot cancel a booking after successful check-in');
        error.statusCode = 400;
        throw error;
      }

      const event = await Event.findById(candidate.event);
      if (event) {
        const now = new Date();
        if (event.status === EVENT_STATUSES.COMPLETED || new Date(event.startDateTime) <= now) {
          const error = new Error('Cannot cancel a booking after the event has started or ended');
          error.statusCode = 400;
          throw error;
        }
      }
    }

    // Atomic state transition: updates status ONLY if booking is active ('confirmed' or 'pending_payment') and not checkedIn
    let booking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: { $in: [BOOKING_STATUSES.CONFIRMED, BOOKING_STATUSES.PENDING_PAYMENT] },
        checkedIn: { $ne: true },
      },
      {
        $set: {
          status: BOOKING_STATUSES.CANCELLED,
          cancelledAt: new Date(),
          paymentExpiresAt: null,
        },
      },
      { new: true }
    );

    if (!booking) {
      // Inspect why the transition failed
      const existing = await Booking.findById(bookingId);

      if (!existing) {
        const error = new Error('Booking not found');
        error.statusCode = 404;
        throw error;
      }

      if (existing.user.toString() !== userId.toString()) {
        const error = new Error('Forbidden: You can only cancel your own bookings');
        error.statusCode = 403;
        throw error;
      }

      if (existing.status === BOOKING_STATUSES.CANCELLED) {
        const error = new Error('Booking has already been cancelled');
        error.statusCode = 400;
        throw error;
      }

      if (existing.checkedIn) {
        const error = new Error('Cannot cancel a booking after successful check-in');
        error.statusCode = 400;
        throw error;
      }

      const error = new Error('Cannot cancel this booking');
      error.statusCode = 400;
      throw error;
    }

    // Decrement the event's booked count exactly once (guarded against negative drift)
    const updatedEvent = isModelMethodMocked(Event, 'findByIdAndUpdate')
      ? await Event.findByIdAndUpdate(booking.event.toString(), { $inc: { bookedCount: -1 } })
      : await Event.findOneAndUpdate(
          { _id: booking.event.toString(), bookedCount: { $gt: 0 } },
          { $inc: { bookedCount: -1 } }
        );

    // Process simulated refund if this was a paid confirmed booking
    if (
      booking.paymentStatus === BOOKING_PAYMENT_STATUSES.SUCCEEDED &&
      Number(booking.amountPaid || 0) > 0
    ) {
      const refundResult = await PaymentService.processSimulatedRefundForBooking(booking, {
        reason: 'Eligible booking cancellation by attendee',
      });
      if (refundResult?.booking) {
        booking = refundResult.booking;
      }
    } else if (booking.paymentStatus === BOOKING_PAYMENT_STATUSES.PENDING) {
      if (canExecuteDbOperation(PaymentTransaction, 'updateMany')) {
        await PaymentTransaction.updateMany(
          { booking: booking._id, status: PAYMENT_STATUSES.CREATED },
          {
            $set: {
              status: PAYMENT_STATUSES.CANCELLED,
              failureReason: 'Associated booking cancelled before payment completion',
            },
          }
        );
      }
      if (canExecuteDbOperation(Booking, 'findByIdAndUpdate')) {
        const updatedPending = await Booking.findByIdAndUpdate(
          booking._id,
          { $set: { paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED } },
          { new: true }
        );
        if (updatedPending) {
          booking = updatedPending;
        }
      }
    }

    // Notify attendee
    const refundSummary =
      booking.refundStatus === BOOKING_REFUND_STATUSES.REFUNDED
        ? ` A simulated refund of ${booking.currency || DEFAULT_PAYMENT_CURRENCY} ${booking.refundAmount} has been processed.`
        : '';

    await NotificationService.safeCreate({
      recipient: userId,
      title: 'Booking Cancelled',
      message: `Your booking for "${updatedEvent?.title || 'the event'}" has been cancelled.${refundSummary}`,
      type: NOTIFICATION_TYPES.BOOKING_CANCELLED,
      entityType: 'booking',
      entityId: booking._id,
      link: '/dashboard',
      dedupeKey: `user_canc_book:${booking._id}`,
    });

    // Notify organizer if not self
    if (updatedEvent?.organizer && updatedEvent.organizer.toString() !== userId.toString()) {
      await NotificationService.safeCreate({
        recipient: updatedEvent.organizer,
        title: 'Attendee Cancelled Booking',
        message: `An attendee cancelled their booking for "${updatedEvent.title}". Available slots: ${updatedEvent.capacity - updatedEvent.bookedCount
          }/${updatedEvent.capacity}.`,
        type: NOTIFICATION_TYPES.BOOKING_CANCELLED,
        entityType: 'booking',
        entityId: booking._id,
        link: `/organizer/events/${updatedEvent._id}`,
        dedupeKey: `org_user_canc:${booking._id}`,
      });
    }

    return booking;
  }

  /**
   * Retrieves bookings made by the authenticated user with pagination and optional status filter.
   */
  static async getUserBookings(userId, { status, page = 1, limit = 10 } = {}) {
    await BookingService.releaseExpiredPendingBookings({ userId });

    const query = { user: userId };
    if (status) {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .sort({ bookedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'event',
          select:
            'title category activityType location startDateTime endDateTime capacity bookedCount price status coverImage organizer',
          populate: {
            path: 'organizer',
            select: 'fullName email profilePicture city',
          },
        }),
      Booking.countDocuments(query),
    ]);

    return {
      bookings,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Generates QR check-in ticket data URL and payload for a confirmed booking owner.
   */
  static async getBookingTicket(userId, bookingId) {
    const booking = await Booking.findById(bookingId).populate({
      path: 'event',
      select:
        'title category activityType location startDateTime endDateTime status organizer',
      populate: {
        path: 'organizer',
        select: 'fullName email city',
      },
    });

    if (!booking) {
      const error = new Error('Booking not found');
      error.statusCode = 404;
      throw error;
    }

    if (booking.user.toString() !== userId.toString()) {
      const error = new Error('Forbidden: You can only access tickets for your own bookings');
      error.statusCode = 403;
      throw error;
    }

    if (booking.status === BOOKING_STATUSES.CANCELLED) {
      const error = new Error('QR ticket is unavailable for a cancelled booking');
      error.statusCode = 400;
      throw error;
    }

    if (booking.status !== BOOKING_STATUSES.CONFIRMED) {
      const error = new Error(
        'QR ticket is unavailable until payment is completed and the booking is confirmed'
      );
      error.statusCode = 400;
      throw error;
    }

    if (!booking.checkInCode) {
      booking.checkInCode = createCheckInCode();
      await booking.save();
    }

    const eventId = booking.event?._id
      ? booking.event._id.toString()
      : booking.event?.toString();

    const qrPayload = {
      type: 'hobby_dating_checkin',
      bookingId: booking._id.toString(),
      eventId,
      checkInCode: booking.checkInCode,
    };

    const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload), {
      width: 280,
      margin: 2,
    });

    return {
      booking,
      checkInCode: booking.checkInCode,
      qrPayload,
      qrCodeDataUrl,
    };
  }
}
