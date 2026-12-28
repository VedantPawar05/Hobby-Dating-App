/**
 * In-app notification types and enumerations.
 */

export const NOTIFICATION_TYPES = {
  ACCOUNT_WELCOME: 'account_welcome',
  ORGANIZER_APPLICATION_SUBMITTED: 'organizer_application_submitted',
  ORGANIZER_APPLICATION_APPROVED: 'organizer_application_approved',
  ORGANIZER_APPLICATION_REJECTED: 'organizer_application_rejected',
  BOOKING_CONFIRMED: 'booking_confirmed',
  BOOKING_CANCELLED: 'booking_cancelled',
  CHECK_IN_VERIFIED: 'check_in_verified',
  MIXER_ACTIVE: 'mixer_active',
  EVENT_APPROVED: 'event_approved',
  EVENT_REJECTED: 'event_rejected',
  EVENT_CANCELLED: 'event_cancelled',
  EVENT_UPDATED: 'event_updated',
  WAITLIST_EVENT_MATCH: 'waitlist_event_match',
  MUTUAL_MATCH: 'mutual_match',
  CONNECTION_REQUEST: 'connection_request',
  CONNECTION_ACCEPTED: 'connection_accepted',
  NEW_MESSAGE: 'new_message',
  ADMIN_NEW_APPLICATION: 'admin_new_application',
  ADMIN_NEW_REPORT: 'admin_new_report',
  ADMIN_PENDING_EVENT: 'admin_pending_event',
};

export const ALLOWED_NOTIFICATION_TYPES = Object.values(NOTIFICATION_TYPES);

export const NOTIFICATION_ENTITY_TYPES = {
  EVENT: 'event',
  BOOKING: 'booking',
  MATCH: 'match',
  CONNECTION_REQUEST: 'connection_request',
  ORGANIZER_APPLICATION: 'organizer_application',
  REPORT: 'report',
  CONVERSATION: 'conversation',
  MESSAGE: 'message',
};

export const ALLOWED_NOTIFICATION_ENTITY_TYPES = Object.values(
  NOTIFICATION_ENTITY_TYPES
);

