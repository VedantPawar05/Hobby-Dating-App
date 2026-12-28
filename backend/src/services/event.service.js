import mongoose from 'mongoose';
import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { EVENT_CATEGORIES, EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import { USER_ROLES } from '../constants/user.constants.js';
import { escapeRegex } from '../utils/regex.js';
import { buildCitySearchRegex, resolveSupportedCity } from '../utils/city.js';
import { syncCompletedEventsIfConnected } from './event-lifecycle.service.js';
import { NotificationService } from './notification.service.js';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_ENTITY_TYPES,
} from '../constants/notification.constants.js';
import { PaymentTransaction } from '../models/payment-transaction.model.js';
import { BOOKING_PAYMENT_STATUSES, PAYMENT_STATUSES } from '../constants/payment.constants.js';

let lastDiscoverLifecycleSyncAt = 0;
const DISCOVER_SYNC_THROTTLE_MS = 30 * 1000;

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

/**
 * Extracts normalized check-in code and optional payload metadata from either a
 * JSON-encoded QR payload or a manually entered code string.
 */
function parseCheckInInput({ qrData, checkInCode }) {
  const raw = (qrData || checkInCode || '').trim();
  if (!raw) {
    throw createHttpError('Check-in code or QR payload is required', 400);
  }

  if (qrData && raw.startsWith('{')) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw createHttpError('Invalid QR ticket format', 400);
    }

    const rawCode = parsed && typeof parsed === 'object' ? parsed.checkInCode || parsed.code : null;
    if (!parsed || typeof parsed !== 'object' || !rawCode) {
      throw createHttpError('Invalid QR ticket payload', 400);
    }

    if (parsed.type && !['hobby_dating_checkin', 'ricoz-checkin'].includes(parsed.type)) {
      throw createHttpError('Unrecognized QR ticket type', 400);
    }

    return {
      normalizedCode: String(rawCode).trim().toUpperCase(),
      qrEventId: parsed.eventId ? String(parsed.eventId).trim() : null,
      qrBookingId: parsed.bookingId ? String(parsed.bookingId).trim() : null,
    };
  }

  return {
    normalizedCode: raw.toUpperCase(),
    qrEventId: null,
    qrBookingId: null,
  };
}

export class EventService {
  /**
   * Creates a new event with the authenticated user as the organizer.
   * Organizers cannot bypass moderation by publishing directly.
   */
  static async createEvent(organizerId, eventData, actingUser = null) {
    const requestedStatus = eventData?.status;
    if (requestedStatus === EVENT_STATUSES.PUBLISHED) {
      const error = new Error(
        'Forbidden: Events cannot be published directly. Submit as pending for admin approval.'
      );
      error.statusCode = 403;
      throw error;
    }

    const safeStatus =
      requestedStatus && [EVENT_STATUSES.DRAFT, EVENT_STATUSES.PENDING].includes(requestedStatus)
        ? requestedStatus
        : EVENT_STATUSES.DRAFT;

    const start = eventData?.startDateTime ? new Date(eventData.startDateTime) : null;
    const end = eventData?.endDateTime ? new Date(eventData.endDateTime) : null;
    if (!start || isNaN(start.getTime()) || start.getTime() <= Date.now()) {
      throw createHttpError('Event start date and time must be in the future.', 400);
    }
    if (!end || isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
      throw createHttpError('Event end date and time must be after the start date and time.', 400);
    }

    const resolvedCity = resolveSupportedCity(eventData?.location?.city);
    if (!resolvedCity) {
      throw createHttpError('Please select a valid city.', 400);
    }

    const event = await Event.create({
      ...eventData,
      location: {
        ...eventData.location,
        city: resolvedCity,
      },
      status: safeStatus,
      organizer: organizerId,
      bookedCount: 0,
    });

    if (event.status === EVENT_STATUSES.PENDING) {
      const hostLabel = actingUser?.fullName || 'An organizer';
      const cityLabel = event.location?.city ? ` in ${event.location.city}` : '';
      await NotificationService.safeNotifyAdmins({
        title: 'New Event Pending Approval',
        message: `${hostLabel} submitted "${event.title}"${cityLabel} for moderation review.`,
        type: NOTIFICATION_TYPES.ADMIN_PENDING_EVENT,
        entityType: NOTIFICATION_ENTITY_TYPES.EVENT,
        entityId: event._id,
        link: '/admin/events?status=pending',
        dedupeKeyPrefix: `admin_ev_pend:${event._id}`,
      });
    }

    return event;
  }

  /**
   * Retrieves events created by the authenticated organizer along with status summary stats.
   */
  static async getOrganizerEvents(
    organizerId,
    { page = 1, limit = 10, status, search } = {}
  ) {
    await syncCompletedEventsIfConnected();

    const query = { organizer: organizerId };
    if (status) {
      query.status = status;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const cityPattern = buildCitySearchRegex(search) || pattern;
      query.$or = [
        { title: pattern },
        { description: pattern },
        { activityType: pattern },
        { 'location.city': cityPattern },
      ];
    }

    const skip = (page - 1) * limit;

    const [events, total, aggregateStats] = await Promise.all([
      Event.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('organizer', 'fullName email profilePicture city'),
      Event.countDocuments(query),
      Event.aggregate([
        { $match: { organizer: organizerId } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            bookedSum: { $sum: '$bookedCount' },
          },
        },
      ]),
    ]);

    const stats = {
      total: 0,
      draft: 0,
      pending: 0,
      published: 0,
      rejected: 0,
      cancelled: 0,
      completed: 0,
      totalBooked: 0,
      bookings: {
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        checkedIn: 0,
      },
      earnings: {
        grossRevenue: 0,
        platformFees: 0,
        totalRefunded: 0,
        netEarnings: 0,
      },
    };

    for (const row of aggregateStats || []) {
      if (row._id && Object.prototype.hasOwnProperty.call(stats, row._id)) {
        stats[row._id] = row.count;
      }
      stats.total += row.count || 0;
      stats.totalBooked += row.bookedSum || 0;
    }

    if (canExecuteDbOperation(Event, 'find') && canExecuteDbOperation(Booking, 'aggregate')) {
      const orgEventIds = await Event.find({ organizer: organizerId }).distinct('_id');
      if (orgEventIds.length > 0) {
        const bookingAgg = await Booking.aggregate([
          { $match: { event: { $in: orgEventIds } } },
          {
            $group: {
              _id: null,
              confirmed: {
                $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUSES.CONFIRMED] }, 1, 0] },
              },
              pending: {
                $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUSES.PENDING_PAYMENT] }, 1, 0] },
              },
              cancelled: {
                $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUSES.CANCELLED] }, 1, 0] },
              },
              checkedIn: {
                $sum: { $cond: [{ $eq: ['$checkedIn', true] }, 1, 0] },
              },
              grossRevenue: {
                $sum: {
                  $cond: [
                    { $eq: ['$paymentStatus', BOOKING_PAYMENT_STATUSES.SUCCEEDED] },
                    { $ifNull: ['$amountPaid', 0] },
                    0,
                  ],
                },
              },
              totalRefunded: {
                $sum: {
                  $cond: [
                    { $eq: ['$refundStatus', 'refunded'] },
                    { $ifNull: ['$refundAmount', 0] },
                    0,
                  ],
                },
              },
            },
          },
        ]);

        const summary = bookingAgg[0];
        if (summary) {
          stats.bookings = {
            confirmed: summary.confirmed || 0,
            pending: summary.pending || 0,
            cancelled: summary.cancelled || 0,
            checkedIn: summary.checkedIn || 0,
          };
          const gross = summary.grossRevenue || 0;
          const refunded = summary.totalRefunded || 0;
          stats.earnings = {
            grossRevenue: gross,
            platformFees: 0,
            totalRefunded: refunded,
            netEarnings: Math.max(0, gross - refunded),
          };
        }
      }
    }

    return {
      events,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
      stats,
    };
  }

  /**
   * Retrieves single event details by ID.
   * Unpublished/private states are restricted to the event owner or platform admins.
   */
  static async getEventById(eventId, viewer = null) {
    await syncCompletedEventsIfConnected();

    const event = await Event.findById(eventId).populate(
      'organizer',
      'fullName email profilePicture city'
    );

    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const isPubliclyVisible = [
      EVENT_STATUSES.PUBLISHED,
      EVENT_STATUSES.COMPLETED,
    ].includes(event.status);

    if (!isPubliclyVisible) {
      const organizerId = event.organizer?._id
        ? event.organizer._id.toString()
        : event.organizer?.toString();
      const isOwner = Boolean(viewer?._id && organizerId === viewer._id.toString());
      const isAdmin = viewer?.role === USER_ROLES.ADMIN;

      if (!isOwner && !isAdmin) {
        throw createHttpError('Event not found', 404);
      }
    }

    return event;
  }

  /**
   * Updates an existing event with ownership, lifecycle, and capacity safeguards.
   */
  static async updateEvent(eventId, user, updateData) {
    const isAdmin = user?.role === USER_ROLES.ADMIN;
    const actorId = user?._id || user?.id;

    if (
      !isAdmin &&
      updateData?.status &&
      [
        EVENT_STATUSES.PUBLISHED,
        EVENT_STATUSES.REJECTED,
        EVENT_STATUSES.COMPLETED,
      ].includes(updateData.status)
    ) {
      throw createHttpError(
        `Forbidden: Organizers cannot manually set status to '${updateData.status}'`,
        403
      );
    }

    if (!actorId) {
      throw createHttpError('Forbidden: Authenticated user required to update events', 403);
    }

    const event = await Event.findById(eventId);

    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const isOwner = Boolean(
      event.organizer && event.organizer.toString() === actorId.toString()
    );

    if (!isOwner && !isAdmin) {
      throw createHttpError('Forbidden: You can only update events you created', 403);
    }

    if (
      event.status === EVENT_STATUSES.CANCELLED ||
      event.status === EVENT_STATUSES.COMPLETED
    ) {
      throw createHttpError(`Cannot update a ${event.status} event`, 400);
    }

    if (
      new Date(event.startDateTime) <= new Date() &&
      updateData?.status !== EVENT_STATUSES.CANCELLED
    ) {
      throw createHttpError('Cannot modify event details after the event has started', 400);
    }

    if (updateData?.capacity !== undefined && updateData.capacity < event.bookedCount) {
      throw createHttpError(
        `Capacity cannot be reduced below the current booking count (${event.bookedCount})`,
        400
      );
    }

    if (
      updateData?.startDateTime &&
      updateData?.status !== EVENT_STATUSES.CANCELLED &&
      new Date(updateData.startDateTime).getTime() <= Date.now()
    ) {
      throw createHttpError('Event start date and time must be in the future.', 400);
    }

    const effectiveStart = updateData?.startDateTime || event.startDateTime;
    const effectiveEnd = updateData?.endDateTime || event.endDateTime;
    if (effectiveStart && effectiveEnd && new Date(effectiveEnd) <= new Date(effectiveStart)) {
      throw createHttpError(
        'Event end date and time must be after the start date and time.',
        400
      );
    }

    // Sanitize protected fields and merge nested location without clobbering sibling keys
    const sanitized = { ...updateData };
    delete sanitized.bookedCount;
    delete sanitized.organizer;
    delete sanitized._id;

    if (sanitized.location) {
      if (sanitized.location.city !== undefined) {
        const resolvedCity = resolveSupportedCity(sanitized.location.city);
        if (!resolvedCity) {
          throw createHttpError('Please select a valid city.', 400);
        }
        sanitized.location.city = resolvedCity;
      }
      const existingLocation =
        typeof event.location?.toObject === 'function'
          ? event.location.toObject()
          : event.location || {};
      event.location = {
        ...existingLocation,
        ...sanitized.location,
      };
      delete sanitized.location;
    }

    const previousStatus = event.status;
    Object.assign(event, sanitized);
    await event.save();

    if (
      previousStatus !== EVENT_STATUSES.PENDING &&
      event.status === EVENT_STATUSES.PENDING
    ) {
      const hostLabel = user?.fullName || 'An organizer';
      const cityLabel = event.location?.city ? ` in ${event.location.city}` : '';
      const dedupeKeyPrefix =
        previousStatus === EVENT_STATUSES.DRAFT
          ? `admin_ev_pend:${event._id}`
          : `admin_ev_pend:${event._id}:${event.updatedAt ? new Date(event.updatedAt).getTime() : Date.now()}`;

      await NotificationService.safeNotifyAdmins({
        title: 'New Event Pending Approval',
        message: `${hostLabel} submitted "${event.title}"${cityLabel} for moderation review.`,
        type: NOTIFICATION_TYPES.ADMIN_PENDING_EVENT,
        entityType: NOTIFICATION_ENTITY_TYPES.EVENT,
        entityId: event._id,
        link: '/admin/events?status=pending',
        dedupeKeyPrefix,
      });
    }

    if (sanitized.status === EVENT_STATUSES.CANCELLED) {
      if (canExecuteDbOperation(Booking, 'find')) {
        const pendingBookings = await Booking.find({
          event: event._id,
          status: BOOKING_STATUSES.PENDING_PAYMENT,
        }).select('_id user');

        if (pendingBookings?.length && canExecuteDbOperation(Booking, 'updateMany')) {
          await Booking.updateMany(
            { event: event._id, status: BOOKING_STATUSES.PENDING_PAYMENT },
            {
              $set: {
                status: BOOKING_STATUSES.CANCELLED,
                cancelledAt: new Date(),
                paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED,
                paymentExpiresAt: null,
              },
            }
          );
          if (canExecuteDbOperation(PaymentTransaction, 'updateMany')) {
            await PaymentTransaction.updateMany(
              { event: event._id, status: PAYMENT_STATUSES.CREATED },
              {
                $set: {
                  status: PAYMENT_STATUSES.CANCELLED,
                  failureReason: 'Event cancelled by organizer',
                },
              }
            );
          }
        }
      }

      const activeBookings = await Booking.find({
        event: event._id,
        status: BOOKING_STATUSES.CONFIRMED,
      }).select('user');

      for (const b of activeBookings) {
        await NotificationService.safeCreate({
          recipient: b.user,
          title: 'Event Cancelled',
          message: `The activity "${event.title}" has been cancelled by the host.`,
          type: NOTIFICATION_TYPES.EVENT_CANCELLED,
          entityType: 'event',
          entityId: event._id,
          link: '/dashboard',
          dedupeKey: `host_canc_ev:${event._id}:${b.user}`,
        });
      }
    } else if (
      event.status === EVENT_STATUSES.PUBLISHED &&
      ['title', 'startDateTime', 'endDateTime', 'location', 'price', 'description'].some(
        (key) => updateData && Object.prototype.hasOwnProperty.call(updateData, key)
      ) &&
      canExecuteDbOperation(Booking, 'find')
    ) {
      const activeBookings = await Booking.find({
        event: event._id,
        status: BOOKING_STATUSES.CONFIRMED,
      }).select('user');

      const updateStamp = event.updatedAt ? new Date(event.updatedAt).getTime() : Date.now();
      for (const b of activeBookings || []) {
        await NotificationService.safeCreate({
          recipient: b.user,
          title: 'Event Details Updated',
          message: `The organizer updated details for "${event.title}". Please review the latest schedule and location.`,
          type: NOTIFICATION_TYPES.EVENT_UPDATED,
          entityType: 'event',
          entityId: event._id,
          link: `/events/${event._id}`,
          dedupeKey: `ev_upd:${event._id}:${b.user}:${updateStamp}`,
        });
      }
    }

    return event;
  }

  /**
   * Deletes an event only if no active bookings exist.
   */
  static async deleteEvent(eventId, user) {
    const actorId = user?._id || user?.id;
    const isAdmin = user?.role === USER_ROLES.ADMIN;

    if (!actorId) {
      throw createHttpError('Forbidden: Authenticated user required to delete events', 403);
    }

    const event = await Event.findById(eventId);

    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const isOwner = Boolean(
      event.organizer && event.organizer.toString() === actorId.toString()
    );

    if (!isOwner && !isAdmin) {
      throw createHttpError('Forbidden: You can only delete events you created', 403);
    }

    if (event.bookedCount > 0) {
      throw createHttpError(
        'Cannot delete an event with active bookings. Please cancel the event instead to preserve booking history.',
        400
      );
    }

    await Event.findByIdAndDelete(eventId);

    return {
      deleted: true,
      eventId,
    };
  }

  /**
   * Discovers upcoming published events matching search and filter criteria.
   * Keeps filtering, sorting, and pagination strictly on the database side.
   */
  static async discoverEvents({
    search,
    category,
    city,
    activityType,
    date,
    startDate,
    endDate,
    priceType,
    minPrice,
    maxPrice,
    availability,
    isFree,
    timeframe = 'upcoming',
    page = 1,
    limit = 10,
    sortBy = 'startDateTime',
    sortOrder = 'asc',
  } = {}) {
    if (process.env.NODE_ENV === 'test') {
      await syncCompletedEventsIfConnected();
    } else if (Date.now() - lastDiscoverLifecycleSyncAt >= DISCOVER_SYNC_THROTTLE_MS) {
      lastDiscoverLifecycleSyncAt = Date.now();
      syncCompletedEventsIfConnected().catch(() => {});
    }

    const now = new Date();
    const isPastTimeframe = timeframe === 'past';

    // Public discovery strictly enforces publicly approved states (never pending/draft/rejected/cancelled)
    const query = isPastTimeframe
      ? {
          status: { $in: [EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.COMPLETED] },
          endDateTime: { $lt: now },
        }
      : {
          status: EVENT_STATUSES.PUBLISHED,
          startDateTime: { $gte: now },
        };

    if (category && category !== 'All') {
      const normalizedCat = EVENT_CATEGORIES.find(
        (c) => c.toLowerCase() === String(category).trim().toLowerCase()
      );
      query.category = normalizedCat || category.trim();
    }

    if (city && city.trim()) {
      const cityPattern = buildCitySearchRegex(city);
      if (cityPattern) {
        query['location.city'] = cityPattern;
      }
    }

    if (activityType && activityType.trim()) {
      query.activityType = new RegExp(escapeRegex(activityType.trim()), 'i');
    }

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const cityPattern = buildCitySearchRegex(search) || pattern;
      query.$or = [
        { title: pattern },
        { category: pattern },
        { description: pattern },
        { activityType: pattern },
        { 'location.city': cityPattern },
      ];
    }

    // Price filtering: free (price == 0), paid (price > 0), and optional minPrice/maxPrice bounds
    if (priceType === 'free' || isFree === true) {
      query.price = 0;
    } else {
      const priceFilter = {};
      if (priceType === 'paid' || isFree === false) {
        priceFilter.$gt = 0;
      }
      if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
        priceFilter.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
        priceFilter.$lte = Number(maxPrice);
      }
      if (Object.keys(priceFilter).length > 0) {
        query.price = priceFilter;
      }
    }

    if (availability === 'available') {
      query.$expr = { $lt: ['$bookedCount', '$capacity'] };
    } else if (availability === 'full') {
      query.$expr = { $gte: ['$bookedCount', '$capacity'] };
    }

    // Single specific day filter
    if (date && date.trim()) {
      const dayStart = new Date(`${date.trim()}T00:00:00.000Z`);
      const dayEnd = new Date(`${date.trim()}T23:59:59.999Z`);
      if (!isNaN(dayStart.getTime()) && !isNaN(dayEnd.getTime())) {
        query.startDateTime = isPastTimeframe
          ? { $gte: dayStart, $lte: dayEnd }
          : {
              $gte: dayStart > now ? dayStart : now,
              $lte: dayEnd,
            };
      }
    } else if (startDate || endDate) {
      // Date range filter
      query.startDateTime = query.startDateTime ? { ...query.startDateTime } : {};
      if (startDate) {
        const start = new Date(startDate);
        if (!isNaN(start.getTime())) {
          if (isPastTimeframe || start > now) {
            query.startDateTime.$gte = start;
          }
        }
      }
      if (endDate) {
        const end = /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())
          ? new Date(`${endDate.trim()}T23:59:59.999Z`)
          : new Date(endDate);
        if (!isNaN(end.getTime())) {
          query.startDateTime.$lte = end;
        }
      }
    }

    const sortDirection = sortOrder === 'desc' ? -1 : 1;
    // Deterministic tie-breaker with _id
    const sort = { [sortBy]: sortDirection, _id: sortDirection };

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (safePage - 1) * safeLimit;

    const [events, total] = await Promise.all([
      Event.find(query)
        .sort(sort)
        .skip(skip)
        .limit(safeLimit)
        .populate('organizer', 'fullName profilePicture city'),
      Event.countDocuments(query),
    ]);

    return {
      events,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  /**
   * Retrieves attendee list for an event. Authorized for event owner and admin only.
   */
  static async getEventAttendees(eventId, user, { page = 1, limit = 20 } = {}) {
    const event = await Event.findById(eventId);

    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const isOwner = event.organizer.toString() === user._id.toString();
    const isAdmin = user.role === USER_ROLES.ADMIN;

    if (!isOwner && !isAdmin) {
      throw createHttpError(
        'Forbidden: Only the event organizer or an admin can view attendees',
        403
      );
    }

    const query = {
      event: eventId,
      status: BOOKING_STATUSES.CONFIRMED,
    };

    const skip = (page - 1) * limit;

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .sort({ bookedAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'fullName email profilePicture city gender dateOfBirth'),
      Booking.countDocuments(query),
    ]);

    const attendees = bookings.map((b) => ({
      bookingId: b._id,
      bookedAt: b.bookedAt,
      checkedIn: Boolean(b.checkedIn),
      checkedInAt: b.checkedInAt || null,
      user: b.user,
    }));

    return {
      attendees,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Verifies a QR ticket payload or manual check-in code and marks the booking
   * as checked in atomically. Only the owning organizer or an admin may check in attendees.
   */
  static async checkInAttendee(eventId, actingUser, input) {
    const event = await Event.findById(eventId);
    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const isOwner = event.organizer.toString() === actingUser._id.toString();
    const isAdmin = actingUser.role === USER_ROLES.ADMIN;

    if (!isOwner && !isAdmin) {
      throw createHttpError(
        'Forbidden: Only the event organizer or an admin can check in attendees',
        403
      );
    }

    if (![EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.COMPLETED].includes(event.status)) {
      throw createHttpError(
        `Check-in is unavailable for events with status '${event.status}'`,
        400
      );
    }

    const { normalizedCode, qrEventId, qrBookingId } = parseCheckInInput(input);

    if (qrEventId && qrEventId !== eventId.toString()) {
      throw createHttpError('This QR ticket belongs to a different event', 400);
    }

    const lookupQuery = {
      event: eventId,
      checkInCode: normalizedCode,
    };
    if (qrBookingId) {
      lookupQuery._id = qrBookingId;
    }

    const existingBooking = await Booking.findOne(lookupQuery);
    if (!existingBooking) {
      throw createHttpError(
        'Invalid check-in code or ticket does not belong to this event',
        404
      );
    }

    if (existingBooking.status === BOOKING_STATUSES.CANCELLED) {
      throw createHttpError('Cancelled bookings cannot be checked in', 400);
    }

    if (existingBooking.status !== BOOKING_STATUSES.CONFIRMED) {
      throw createHttpError(
        'Only confirmed bookings (with completed payment if required) can be checked in',
        400
      );
    }

    if (existingBooking.checkedIn) {
      throw createHttpError('This attendee has already been checked in', 409);
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      {
        _id: existingBooking._id,
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: false,
      },
      {
        $set: {
          checkedIn: true,
          checkedInAt: new Date(),
        },
      },
      { new: true }
    )
      .select('-checkInCode')
      .populate('user', 'fullName email profilePicture city');

    if (!updatedBooking) {
      throw createHttpError('This attendee has already been checked in', 409);
    }

    const attendeeId = updatedBooking.user?._id || updatedBooking.user;
    if (attendeeId) {
      await NotificationService.safeCreate({
        recipient: attendeeId,
        title: 'Check-In Verified!',
        message: `You are checked in for "${event.title}". The post-event mixer will unlock once the event ends.`,
        type: NOTIFICATION_TYPES.CHECK_IN_VERIFIED,
        entityType: 'booking',
        entityId: updatedBooking._id,
        link: `/events/${event._id}/mixer`,
        dedupeKey: `checkin_ok:${updatedBooking._id}`,
      });
    }

    return updatedBooking;
  }
}
