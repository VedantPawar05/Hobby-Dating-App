/**
 * Payment provider, transaction status, and simulated payment outcome enumerations.
 * Designed so real providers (e.g., Razorpay) can plug in later without rewriting booking logic.
 */

export const PAYMENT_PROVIDERS = {
  DUMMY: 'dummy_simulator',
};

export const ALLOWED_PAYMENT_PROVIDERS = Object.values(PAYMENT_PROVIDERS);

export const PAYMENT_STATUSES = {
  CREATED: 'created',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
};

export const ALLOWED_PAYMENT_STATUSES = Object.values(PAYMENT_STATUSES);

export const BOOKING_PAYMENT_STATUSES = {
  NOT_REQUIRED: 'not_required',
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
};

export const ALLOWED_BOOKING_PAYMENT_STATUSES = Object.values(BOOKING_PAYMENT_STATUSES);

export const BOOKING_REFUND_STATUSES = {
  NONE: 'none',
  REFUNDED: 'refunded',
};

export const ALLOWED_BOOKING_REFUND_STATUSES = Object.values(BOOKING_REFUND_STATUSES);

export const DUMMY_PAYMENT_OUTCOMES = {
  SUCCESS: 'success',
  FAILURE: 'failure',
  CANCEL: 'cancel',
};

export const ALLOWED_DUMMY_PAYMENT_OUTCOMES = Object.values(DUMMY_PAYMENT_OUTCOMES);

export const DEFAULT_PAYMENT_CURRENCY = 'INR';

export const PENDING_PAYMENT_HOLD_MINUTES = 15;
export const PENDING_PAYMENT_HOLD_MS = PENDING_PAYMENT_HOLD_MINUTES * 60 * 1000;
