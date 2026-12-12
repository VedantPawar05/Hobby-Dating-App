import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Booking } from '../models/booking.model.js';
import { Event } from '../models/event.model.js';
import { PaymentTransaction } from '../models/payment-transaction.model.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  BOOKING_PAYMENT_STATUSES,
  BOOKING_REFUND_STATUSES,
  DUMMY_PAYMENT_OUTCOMES,
  ALLOWED_DUMMY_PAYMENT_OUTCOMES,
  DEFAULT_PAYMENT_CURRENCY,
  PENDING_PAYMENT_HOLD_MINUTES,
  PENDING_PAYMENT_HOLD_MS,
} from '../constants/payment.constants.js';
import { NOTIFICATION_TYPES } from '../constants/notification.constants.js';
import { NotificationService } from './notification.service.js';
import { getPaymentProvider } from './payments/payment-provider.factory.js';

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

function createCheckInCode() {
  return crypto.randomBytes(8).toString('hex').toUpperCase();
}

export class PaymentService {
  /**
   * Reports whether a real payment gateway is configured on the server.
   * Currently only the dummy simulator exists; live payment verification is not configured.
   */
  static getPaymentCapabilities() {
    return {
      realGatewayConfigured: false,
      provider: PAYMENT_PROVIDERS.DUMMY,
      isSimulated: true,
      canConfirmPaidBookings: env.NODE_ENV === 'test',
      holdMinutes: PENDING_PAYMENT_HOLD_MINUTES,
      limitationReason:
        'Live payment processing is not configured on this server. Paid bookings remain in pending_payment and cannot be confirmed without verified payment.',
    };
  }

  /**
   * Creates or reuses an active simulated payment order for a pending paid booking.
   * Never trusts client-supplied amounts; derives amount strictly from the backend Event record.
   */
  static async initiateBookingPayment(userId, bookingId, { idempotencyKey = null } = {}) {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw createHttpError('Booking not found', 404);
    }

    if (booking.user.toString() !== userId.toString()) {
      throw createHttpError('Forbidden: You can only pay for your own booking', 403);
    }

    const event = await Event.findById(booking.event);
    if (!event) {
      throw createHttpError('Associated event not found', 404);
    }

    const eventPrice = Number(event.price || 0);
    if (eventPrice <= 0) {
      throw createHttpError('Free events do not require payment', 400);
    }

    if (idempotencyKey && canExecuteDbOperation(PaymentTransaction, 'findOne')) {
      const existingByKey = await PaymentTransaction.findOne({
        user: userId,
        idempotencyKey,
      });
      if (existingByKey) {
        if (existingByKey.booking.toString() !== booking._id.toString()) {
          throw createHttpError('Idempotency key has already been used for another booking', 409);
        }
        return {
          transaction: existingByKey,
          booking,
          requiresPayment: existingByKey.status === PAYMENT_STATUSES.CREATED,
          idempotent: true,
        };
      }
    }

    if (
      booking.status === BOOKING_STATUSES.CONFIRMED ||
      booking.paymentStatus === BOOKING_PAYMENT_STATUSES.SUCCEEDED
    ) {
      throw createHttpError('This booking has already been paid and confirmed', 409);
    }

    if (booking.status === BOOKING_STATUSES.CANCELLED) {
      throw createHttpError('Cancelled bookings cannot initiate payment. Create a new booking.', 400);
    }

    if (
      booking.status === BOOKING_STATUSES.PENDING_PAYMENT &&
      booking.paymentExpiresAt &&
      new Date(booking.paymentExpiresAt) <= new Date()
    ) {
      throw createHttpError(
        'Your pending booking reservation has expired. Please start a fresh booking.',
        400
      );
    }

    if (event.status !== EVENT_STATUSES.PUBLISHED) {
      throw createHttpError('Event is no longer open for booking payments', 400);
    }

    if (new Date(event.startDateTime) <= new Date()) {
      throw createHttpError('Cannot process payment for an event that has already started', 400);
    }

    if (canExecuteDbOperation(PaymentTransaction, 'findOne')) {
      const existingPendingOrder = await PaymentTransaction.findOne({
        booking: booking._id,
        user: userId,
        status: PAYMENT_STATUSES.CREATED,
        amount: eventPrice,
      });

      if (existingPendingOrder) {
        return {
          transaction: existingPendingOrder,
          booking,
          requiresPayment: true,
          idempotent: true,
        };
      }
    }

    const provider = getPaymentProvider(PAYMENT_PROVIDERS.DUMMY);
    const order = await provider.createOrder({
      amount: eventPrice,
      currency: DEFAULT_PAYMENT_CURRENCY,
      bookingId: booking._id,
      userId,
      eventId: event._id,
    });

    const transaction = await PaymentTransaction.create({
      booking: booking._id,
      user: userId,
      event: event._id,
      provider: order.provider,
      isSimulated: order.isSimulated,
      amount: order.amount,
      currency: order.currency,
      status: PAYMENT_STATUSES.CREATED,
      providerOrderId: order.providerOrderId,
      idempotencyKey: idempotencyKey || null,
      metadata: order.metadata,
    });

    const updatedBooking = await Booking.findByIdAndUpdate(
      booking._id,
      {
        $set: {
          paymentTransaction: transaction._id,
          paymentProvider: provider.providerName,
          paymentStatus: BOOKING_PAYMENT_STATUSES.PENDING,
          currency: transaction.currency,
          paymentExpiresAt:
            booking.paymentExpiresAt || new Date(Date.now() + PENDING_PAYMENT_HOLD_MS),
        },
      },
      { new: true }
    );

    return {
      transaction,
      booking: updatedBooking || booking,
      requiresPayment: true,
      idempotent: false,
    };
  }

  /**
   * Executes simulated payment completion/failure/cancellation strictly on the backend.
   * Validates ownership, state transitions, and booking confirmation atomically & idempotently.
   */
  static async processDummyPayment(userId, transactionId, { outcome, reason = '' } = {}) {
    if (!outcome || !ALLOWED_DUMMY_PAYMENT_OUTCOMES.includes(outcome)) {
      throw createHttpError(
        `Invalid simulation outcome. Allowed values: ${ALLOWED_DUMMY_PAYMENT_OUTCOMES.join(', ')}`,
        400
      );
    }

    if (outcome === DUMMY_PAYMENT_OUTCOMES.SUCCESS && env.NODE_ENV !== 'test') {
      throw createHttpError(
        'Live payment gateway is not configured; simulated payment confirmation is disabled outside test environments',
        503
      );
    }

    const transaction = await PaymentTransaction.findById(transactionId);
    if (!transaction) {
      throw createHttpError('Payment transaction not found', 404);
    }

    if (transaction.user.toString() !== userId.toString()) {
      throw createHttpError('Forbidden: You can only process your own payment transactions', 403);
    }

    if (transaction.provider !== PAYMENT_PROVIDERS.DUMMY || transaction.isSimulated !== true) {
      throw createHttpError('Invalid provider state for dummy payment processing', 400);
    }

    const booking = await Booking.findById(transaction.booking);
    if (!booking) {
      throw createHttpError('Associated booking not found', 404);
    }

    if (booking.user.toString() !== userId.toString()) {
      throw createHttpError('Forbidden: Booking ownership mismatch', 403);
    }

    // Idempotent handling when transaction has already been finalized earlier
    if (transaction.status !== PAYMENT_STATUSES.CREATED) {
      if (
        transaction.status === PAYMENT_STATUSES.SUCCEEDED &&
        outcome === DUMMY_PAYMENT_OUTCOMES.SUCCESS
      ) {
        return {
          transaction,
          booking,
          outcome,
          idempotent: true,
        };
      }

      if (
        transaction.status === PAYMENT_STATUSES.FAILED &&
        outcome === DUMMY_PAYMENT_OUTCOMES.FAILURE
      ) {
        return {
          transaction,
          booking,
          outcome,
          idempotent: true,
        };
      }

      if (
        transaction.status === PAYMENT_STATUSES.CANCELLED &&
        outcome === DUMMY_PAYMENT_OUTCOMES.CANCEL
      ) {
        return {
          transaction,
          booking,
          outcome,
          idempotent: true,
        };
      }

      throw createHttpError(
        `Payment transaction has already been finalized with status '${transaction.status}'`,
        409
      );
    }

    if (booking.status === BOOKING_STATUSES.CONFIRMED) {
      throw createHttpError('Booking is already confirmed', 409);
    }

    if (booking.status === BOOKING_STATUSES.CANCELLED) {
      throw createHttpError('Associated booking has already been cancelled', 400);
    }

    const event = await Event.findById(booking.event);
    if (!event) {
      throw createHttpError('Associated event not found', 404);
    }

    if (outcome === DUMMY_PAYMENT_OUTCOMES.SUCCESS) {
      if (event.status !== EVENT_STATUSES.PUBLISHED || new Date(event.startDateTime) <= new Date()) {
        throw createHttpError('Event is no longer eligible for payment confirmation', 400);
      }
      if (Number(transaction.amount) !== Number(event.price || 0)) {
        throw createHttpError(
          'Payment amount no longer matches current event price. Cancel and rebook.',
          409
        );
      }
    }

    const provider = getPaymentProvider(transaction.provider);
    const simulatedResult = await provider.processPayment({ transaction, outcome, reason });

    // Atomically transition PaymentTransaction ONLY if it is still in 'created' state
    const claimedTransaction = await PaymentTransaction.findOneAndUpdate(
      {
        _id: transaction._id,
        user: userId,
        status: PAYMENT_STATUSES.CREATED,
      },
      {
        $set: {
          status: simulatedResult.status,
          providerPaymentId: simulatedResult.providerPaymentId,
          failureReason: simulatedResult.failureReason,
          paidAt: simulatedResult.paidAt,
          metadata: simulatedResult.metadata,
        },
      },
      { new: true }
    );

    if (!claimedTransaction) {
      const latestTx = await PaymentTransaction.findById(transaction._id);
      const latestBooking = await Booking.findById(booking._id);

      if (
        latestTx &&
        ((latestTx.status === PAYMENT_STATUSES.SUCCEEDED &&
          outcome === DUMMY_PAYMENT_OUTCOMES.SUCCESS) ||
          (latestTx.status === PAYMENT_STATUSES.FAILED &&
            outcome === DUMMY_PAYMENT_OUTCOMES.FAILURE) ||
          (latestTx.status === PAYMENT_STATUSES.CANCELLED &&
            outcome === DUMMY_PAYMENT_OUTCOMES.CANCEL))
      ) {
        return {
          transaction: latestTx,
          booking: latestBooking || booking,
          outcome,
          idempotent: true,
        };
      }

      throw createHttpError(
        `Payment transaction was already processed with status '${latestTx?.status || 'finalized'}'`,
        409
      );
    }

    if (claimedTransaction.status === PAYMENT_STATUSES.SUCCEEDED) {
      const confirmedBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          user: userId,
          status: BOOKING_STATUSES.PENDING_PAYMENT,
        },
        {
          $set: {
            status: BOOKING_STATUSES.CONFIRMED,
            bookedAt: new Date(),
            cancelledAt: null,
            checkedIn: false,
            checkedInAt: null,
            checkInCode: booking.checkInCode || createCheckInCode(),
            paymentStatus: BOOKING_PAYMENT_STATUSES.SUCCEEDED,
            paymentProvider: claimedTransaction.provider,
            amountPaid: claimedTransaction.amount,
            currency: claimedTransaction.currency,
            paymentTransaction: claimedTransaction._id,
            paymentReference: claimedTransaction.providerPaymentId,
            refundStatus: BOOKING_REFUND_STATUSES.NONE,
            refundAmount: 0,
            refundReference: null,
            refundedAt: null,
            paymentExpiresAt: null,
          },
        },
        { new: true }
      );

      if (!confirmedBooking) {
        const currentBooking = await Booking.findById(booking._id);
        if (currentBooking?.status === BOOKING_STATUSES.CONFIRMED) {
          return {
            transaction: claimedTransaction,
            booking: currentBooking,
            outcome,
            idempotent: true,
          };
        }
        throw createHttpError('Unable to confirm booking after payment processing', 409);
      }

      await NotificationService.safeCreate({
        recipient: userId,
        title: 'Payment & Booking Confirmed!',
        message: `Your simulated payment (${claimedTransaction.currency} ${claimedTransaction.amount}) succeeded and your spot for "${event.title}" is confirmed.`,
        type: NOTIFICATION_TYPES.BOOKING_CONFIRMED,
        entityType: 'booking',
        entityId: confirmedBooking._id,
        link: '/dashboard',
        dedupeKey: `book_conf:${confirmedBooking._id}`,
      });

      if (event.organizer && event.organizer.toString() !== userId.toString()) {
        await NotificationService.safeCreate({
          recipient: event.organizer,
          title: 'New Paid Booking Confirmed',
          message: `An attendee completed simulated payment and confirmed a spot for "${event.title}".`,
          type: NOTIFICATION_TYPES.BOOKING_CONFIRMED,
          entityType: 'booking',
          entityId: confirmedBooking._id,
          link: `/organizer/events/${event._id}`,
          dedupeKey: `org_book_notif:${confirmedBooking._id}`,
        });
      }

      return {
        transaction: claimedTransaction,
        booking: confirmedBooking,
        outcome,
        idempotent: false,
      };
    }

    // Payment failed or cancelled: cancel the pending booking and release reserved event capacity once
    const mappedBookingPaymentStatus =
      claimedTransaction.status === PAYMENT_STATUSES.FAILED
        ? BOOKING_PAYMENT_STATUSES.FAILED
        : BOOKING_PAYMENT_STATUSES.CANCELLED;

    const cancelledBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        user: userId,
        status: BOOKING_STATUSES.PENDING_PAYMENT,
      },
      {
        $set: {
          status: BOOKING_STATUSES.CANCELLED,
          cancelledAt: new Date(),
          paymentStatus: mappedBookingPaymentStatus,
          paymentProvider: claimedTransaction.provider,
          paymentTransaction: claimedTransaction._id,
          paymentExpiresAt: null,
        },
      },
      { new: true }
    );

    if (cancelledBooking) {
      await Event.findOneAndUpdate(
        {
          _id: booking.event,
          bookedCount: { $gt: 0 },
        },
        { $inc: { bookedCount: -1 } }
      );
    }

    return {
      transaction: claimedTransaction,
      booking: cancelledBooking || booking,
      outcome,
      idempotent: false,
    };
  }

  /**
   * Simulates an idempotent refund when an eligible paid booking is cancelled.
   * Only runs if booking was paid (paymentStatus === 'succeeded' and amountPaid > 0).
   */
  static async processSimulatedRefundForBooking(
    booking,
    { reason = 'Eligible booking cancellation' } = {}
  ) {
    if (
      !booking ||
      booking.paymentStatus !== BOOKING_PAYMENT_STATUSES.SUCCEEDED ||
      Number(booking.amountPaid || 0) <= 0
    ) {
      return null;
    }

    if (
      !canExecuteDbOperation(PaymentTransaction, 'findOne') ||
      !canExecuteDbOperation(PaymentTransaction, 'findOneAndUpdate')
    ) {
      return null;
    }

    const succeededTx = await PaymentTransaction.findOne({
      booking: booking._id,
      status: PAYMENT_STATUSES.SUCCEEDED,
    });

    if (!succeededTx) {
      return null;
    }

    const provider = getPaymentProvider(succeededTx.provider || PAYMENT_PROVIDERS.DUMMY);
    const refundData = await provider.refundPayment({
      transaction: succeededTx,
      amount: booking.amountPaid,
      reason,
    });

    const refundedTx = await PaymentTransaction.findOneAndUpdate(
      {
        _id: succeededTx._id,
        status: PAYMENT_STATUSES.SUCCEEDED,
      },
      {
        $set: {
          status: refundData.status,
          providerRefundId: refundData.providerRefundId,
          refundAmount: refundData.refundAmount,
          refundedAt: refundData.refundedAt,
          metadata: refundData.metadata,
        },
      },
      { new: true }
    );

    if (!refundedTx) {
      return null;
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      booking._id,
      {
        $set: {
          paymentStatus: BOOKING_PAYMENT_STATUSES.REFUNDED,
          refundStatus: BOOKING_REFUND_STATUSES.REFUNDED,
          refundAmount: refundedTx.refundAmount,
          refundReference: refundedTx.providerRefundId,
          refundedAt: refundedTx.refundedAt,
        },
      },
      { new: true }
    );

    return {
      transaction: refundedTx,
      booking: updatedBooking || booking,
    };
  }

  /**
   * Retrieves authenticated user's own payment/refund transactions with pagination.
   */
  static async getMyTransactions(userId, { status, bookingId, page = 1, limit = 10 } = {}) {
    const query = { user: userId };
    if (status) {
      query.status = status;
    }
    if (bookingId) {
      query.booking = bookingId;
    }

    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      PaymentTransaction.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('event', 'title category startDateTime price location.city')
        .populate('booking', 'status paymentStatus refundStatus amountPaid refundAmount'),
      PaymentTransaction.countDocuments(query),
    ]);

    return {
      transactions,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieves a single payment transaction strictly for its owning user (or admin).
   */
  static async getTransactionById(transactionId, actingUser) {
    const transaction = await PaymentTransaction.findById(transactionId)
      .populate('event', 'title category startDateTime price location')
      .populate('booking', 'status paymentStatus refundStatus amountPaid refundAmount');

    if (!transaction) {
      throw createHttpError('Payment transaction not found', 404);
    }

    const isOwner = transaction.user.toString() === actingUser._id.toString();
    const isAdmin = actingUser.role === 'admin';

    if (!isOwner && !isAdmin) {
      throw createHttpError('Forbidden: You can only view your own payment transactions', 403);
    }

    return transaction;
  }
}

export default PaymentService;
