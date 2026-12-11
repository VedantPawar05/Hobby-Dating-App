import mongoose from 'mongoose';
import {
  PAYMENT_PROVIDERS,
  ALLOWED_PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  ALLOWED_PAYMENT_STATUSES,
  DEFAULT_PAYMENT_CURRENCY,
} from '../constants/payment.constants.js';

const paymentTransactionSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking ID is required'],
      index: true,
    },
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
    provider: {
      type: String,
      enum: {
        values: ALLOWED_PAYMENT_PROVIDERS,
        message: '{VALUE} is not a supported payment provider',
      },
      default: PAYMENT_PROVIDERS.DUMMY,
      required: true,
    },
    isSimulated: {
      type: Boolean,
      default: true,
      required: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment amount cannot be negative'],
    },
    currency: {
      type: String,
      default: DEFAULT_PAYMENT_CURRENCY,
      trim: true,
      uppercase: true,
      required: true,
    },
    status: {
      type: String,
      enum: {
        values: ALLOWED_PAYMENT_STATUSES,
        message: '{VALUE} is not a valid payment status',
      },
      default: PAYMENT_STATUSES.CREATED,
      index: true,
    },
    providerOrderId: {
      type: String,
      required: [true, 'Provider order ID is required'],
      trim: true,
    },
    providerPaymentId: {
      type: String,
      default: null,
      trim: true,
    },
    providerRefundId: {
      type: String,
      default: null,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
      trim: true,
      maxlength: [120, 'Idempotency key cannot exceed 120 characters'],
    },
    failureReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: [500, 'Failure reason cannot exceed 500 characters'],
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: [0, 'Refund amount cannot be negative'],
    },
    paidAt: {
      type: Date,
      default: null,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

paymentTransactionSchema.index(
  { providerOrderId: 1 },
  { name: 'uniq_payment_providerOrderId', unique: true }
);

// Prevent multiple successful payments for the exact same booking at DB level
paymentTransactionSchema.index(
  { booking: 1 },
  {
    name: 'uniq_succeeded_payment_per_booking',
    unique: true,
    partialFilterExpression: { status: PAYMENT_STATUSES.SUCCEEDED },
  }
);

// Idempotency key scoping per user (ignored when idempotencyKey is null)
paymentTransactionSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    name: 'uniq_payment_user_idempotency',
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

paymentTransactionSchema.index({ user: 1, createdAt: -1 });
paymentTransactionSchema.index({ booking: 1, createdAt: -1 });

export const PaymentTransaction = mongoose.model(
  'PaymentTransaction',
  paymentTransactionSchema
);
export default PaymentTransaction;
