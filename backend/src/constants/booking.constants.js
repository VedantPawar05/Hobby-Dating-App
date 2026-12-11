/**
 * Booking-related enumerations and constants.
 */

export const BOOKING_STATUSES = {
  PENDING_PAYMENT: 'pending_payment',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
};

export const ALLOWED_BOOKING_STATUSES = Object.values(BOOKING_STATUSES);
