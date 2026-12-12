import mongoose from 'mongoose';
import crypto from 'crypto';
import {
  BOOKING_STATUSES,
  ALLOWED_BOOKING_STATUSES,
} from '../constants/booking.constants.js';
import {
  BOOKING_PAYMENT_STATUSES,
  ALLOWED_BOOKING_PAYMENT_STATUSES,
  BOOKING_REFUND_STATUSES,
  ALLOWED_BOOKING_REFUND_STATUSES,
  DEFAULT_PAYMENT_CURRENCY,
} from '../constants/payment.constants.js';

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ALLOWED_BOOKING_STATUSES,
        message: '{VALUE} is not a valid booking status',
      },
      default: BOOKING_STATUSES.CONFIRMED,
      index: true,
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    checkedIn: {
      type: Boolean,
      default: false,
      index: true,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    checkInCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      default: () => crypto.randomBytes(8).toString('hex').toUpperCase(),
    },
    paymentStatus: {
      type: String,
      enum: {
        values: ALLOWED_BOOKING_PAYMENT_STATUSES,
        message: '{VALUE} is not a valid booking payment status',
      },
      default: BOOKING_PAYMENT_STATUSES.NOT_REQUIRED,
      index: true,
    },
    paymentProvider: {
      type: String,
      default: null,
      trim: true,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: [0, 'Amount paid cannot be negative'],
    },
    currency: {
      type: String,
      default: DEFAULT_PAYMENT_CURRENCY,
      trim: true,
      uppercase: true,
    },
    paymentTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentTransaction',
      default: null,
    },
    paymentExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    paymentReference: {
      type: String,
      default: null,
      trim: true,
    },
    refundStatus: {
      type: String,
      enum: {
        values: ALLOWED_BOOKING_REFUND_STATUSES,
        message: '{VALUE} is not a valid refund status',
      },
      default: BOOKING_REFUND_STATUSES.NONE,
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: [0, 'Refund amount cannot be negative'],
    },
    refundReference: {
      type: String,
      default: null,
      trim: true,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound unique index to prevent duplicate bookings for the same user and event
bookingSchema.index({ user: 1, event: 1 }, { unique: true });

// Unique index enforcing unique QR checkInCode across all bookings
bookingSchema.index({ checkInCode: 1 }, { name: 'uniq_booking_checkInCode', unique: true });

// Compound index for attendee queries & check-in lookups
bookingSchema.index({ event: 1, status: 1, checkedIn: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
