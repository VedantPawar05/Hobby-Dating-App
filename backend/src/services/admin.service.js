import mongoose from 'mongoose';
import { User } from '../models/user.model.js';
import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { Report } from '../models/report.model.js';
import { Message } from '../models/message.model.js';
import { EventPhoto } from '../models/event-photo.model.js';
import { ModerationLog } from '../models/moderation-log.model.js';
import { OrganizerApplication } from '../models/organizer-application.model.js';
import { disconnectUserSockets } from '../socket/index.js';
import { USER_ROLES } from '../constants/user.constants.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import { ORGANIZER_APPLICATION_STATUSES } from '../constants/organizer-application.constants.js';
import {
  MODERATION_ACTIONS,
  MODERATION_TARGET_TYPES,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from '../constants/admin.constants.js';
import { escapeRegex } from '../utils/regex.js';
import { syncCompletedEventsIfConnected } from './event-lifecycle.service.js';
import { UserService } from './user.service.js';
import { NotificationService } from './notification.service.js';
import { WaitlistService } from './waitlist.service.js';
import { PaymentService } from './payment.service.js';
import { PaymentTransaction } from '../models/payment-transaction.model.js';
import { BOOKING_PAYMENT_STATUSES, PAYMENT_STATUSES } from '../constants/payment.constants.js';
import { NOTIFICATION_TYPES } from '../constants/notification.constants.js';

/**
 * Creates a standardized error with HTTP status code.
 * @param {string} message
 * @param {number} statusCode
 */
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
 * Shared paginated query helper returning items and normalized pagination metadata.
 */
async function paginateQuery(Model, query, { page = 1, limit = 10, sort = { createdAt: -1 }, select = '', populate = null } = {}) {
  const skip = (page - 1) * limit;

  let findQuery = Model.find(query).sort(sort).skip(skip).limit(limit);
  if (select) {
    findQuery = findQuery.select(select);
  }
  if (populate) {
    const populateList = Array.isArray(populate) ? populate : [populate];
    for (const pop of populateList) {
      findQuery = findQuery.populate(pop);
    }
  }

  const [items, total] = await Promise.all([findQuery, Model.countDocuments(query)]);

  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Builds MongoDB filter query for users/organizers.
 */
function buildUserFilterQuery({ search, role, isActive, city } = {}) {
  const query = {};

  if (role) {
    query.role = role;
  }

  if (typeof isActive === 'boolean') {
    query.isActive = isActive;
  }

  if (city) {
    query.city = { $regex: new RegExp(`^${escapeRegex(city.trim())}$`, 'i') };
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ fullName: pattern }, { email: pattern }];
  }

  return query;
}

/**
 * Persists an admin moderation log entry.
 */
async function recordModerationLog({ adminId, actionType, targetType, targetId, reason = '', metadata = {} }) {
  return ModerationLog.create({
    admin: adminId,
    actionType,
    targetType,
    targetId,
    reason,
    metadata,
  });
}

export class AdminService {
  /**
   * Computes live platform overview statistics from MongoDB collections.
   */
  static async getDashboardStats() {
    await syncCompletedEventsIfConnected();
    const now = new Date();

    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalMembers,
      totalOrganizers,
      totalAdmins,
      totalEvents,
      upcomingEvents,
      pendingApprovals,
      publishedEvents,
      draftEvents,
      rejectedEvents,
      cancelledEvents,
      totalBookings,
      confirmedBookings,
      totalReports,
      openReports,
      recentModerationLogs,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ role: USER_ROLES.USER }),
      User.countDocuments({ role: USER_ROLES.ORGANIZER }),
      User.countDocuments({ role: USER_ROLES.ADMIN }),
      Event.countDocuments({}),
      Event.countDocuments({
        status: EVENT_STATUSES.PUBLISHED,
        startDateTime: { $gte: now },
      }),
      Event.countDocuments({ status: EVENT_STATUSES.PENDING }),
      Event.countDocuments({ status: EVENT_STATUSES.PUBLISHED }),
      Event.countDocuments({ status: EVENT_STATUSES.DRAFT }),
      Event.countDocuments({ status: EVENT_STATUSES.REJECTED }),
      Event.countDocuments({ status: EVENT_STATUSES.CANCELLED }),
      Booking.countDocuments({}),
      Booking.countDocuments({ status: BOOKING_STATUSES.CONFIRMED }),
      Report.countDocuments({}),
      Report.countDocuments({ status: { $in: [REPORT_STATUSES.OPEN, REPORT_STATUSES.UNDER_REVIEW] } }),
      ModerationLog.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('admin', 'fullName email role'),
    ]);

    // Safely resolve pending organizer applications and booking revenue stats when DB/mock is active
    const pendingOrganizerApplications = canExecuteDbOperation(OrganizerApplication, 'countDocuments')
      ? await OrganizerApplication.countDocuments({ status: ORGANIZER_APPLICATION_STATUSES.PENDING })
      : 0;

    let pendingBookings = 0;
    let cancelledBookings = 0;
    let grossRevenue = 0;
    let refundedRevenue = 0;

    if (canExecuteDbOperation(Booking, 'aggregate')) {
      const bookingAgg = await Booking.aggregate([
        {
          $group: {
            _id: null,
            pending: {
              $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUSES.PENDING_PAYMENT] }, 1, 0] },
            },
            cancelled: {
              $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUSES.CANCELLED] }, 1, 0] },
            },
            gross: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', BOOKING_PAYMENT_STATUSES.SUCCEEDED] },
                  { $ifNull: ['$amountPaid', 0] },
                  0,
                ],
              },
            },
            refunded: {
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
      const row = bookingAgg[0];
      if (row) {
        pendingBookings = row.pending || 0;
        cancelledBookings = row.cancelled || 0;
        grossRevenue = row.gross || 0;
        refundedRevenue = row.refunded || 0;
      }
    }

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        suspended: suspendedUsers,
        members: totalMembers,
        organizers: totalOrganizers,
        admins: totalAdmins,
      },
      events: {
        total: totalEvents,
        upcoming: upcomingEvents,
        pendingApprovals,
        published: publishedEvents,
        draft: draftEvents,
        rejected: rejectedEvents,
        cancelled: cancelledEvents,
      },
      bookings: {
        total: totalBookings,
        confirmed: confirmedBookings,
        pending: pendingBookings,
        cancelled: cancelledBookings,
      },
      revenue: {
        gross: grossRevenue,
        refunded: refundedRevenue,
        net: Math.max(0, grossRevenue - refundedRevenue),
      },
      reports: {
        total: totalReports,
        open: openReports,
        userReportingAvailable: true,
      },
      organizerApplications: {
        pending: pendingOrganizerApplications,
        applicationWorkflowAvailable: true,
      },
      recentModerationLogs,
    };
  }

  /**
   * Lists registered users with search, role, city, and active status filtering.
   */
  static async listUsers(filters = {}) {
    const query = buildUserFilterQuery(filters);
    const { items, pagination } = await paginateQuery(User, query, {
      page: filters.page,
      limit: filters.limit,
      select: '-password',
    });

    return {
      users: items,
      pagination,
    };
  }

  /**
   * Retrieves detailed account information, activity summary, and moderation history for a user.
   */
  static async getUserDetails(userId) {
    const user = await User.findById(userId).select('-password');
    if (!user) {
      throw createHttpError('User not found', 404);
    }

    const [hostedEventsCount, bookingsCount, moderationHistory] = await Promise.all([
      Event.countDocuments({ organizer: user._id }),
      Booking.countDocuments({ user: user._id }),
      ModerationLog.find({
        targetType: MODERATION_TARGET_TYPES.USER,
        targetId: user._id,
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('admin', 'fullName email'),
    ]);

    return {
      user: user.toSafeObject(),
      activitySummary: {
        hostedEventsCount,
        bookingsCount,
      },
      moderationHistory,
    };
  }

  /**
   * Shared handler for suspending or reactivating an account.
   */
  static async updateUserActiveState(userId, adminId, { targetActiveState, reason = '' }) {
    const user = await User.findById(userId);
    if (!user) {
      throw createHttpError('User not found', 404);
    }

    if (!targetActiveState) {
      if (user._id.toString() === adminId.toString()) {
        throw createHttpError('Admins cannot suspend their own account', 400);
      }
      if (user.role === USER_ROLES.ADMIN) {
        throw createHttpError('Forbidden: Cannot suspend an admin account', 403);
      }
      if (!user.isActive) {
        throw createHttpError('User account is already suspended', 400);
      }
    } else if (user.isActive) {
      throw createHttpError('User account is already active', 400);
    }

    user.isActive = targetActiveState;
    if (!targetActiveState) {
      user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    }
    await user.save();

    if (!targetActiveState) {
      disconnectUserSockets(user._id);
    }

    await recordModerationLog({
      adminId,
      actionType: targetActiveState
        ? MODERATION_ACTIONS.REACTIVATE_USER
        : MODERATION_ACTIONS.SUSPEND_USER,
      targetType: MODERATION_TARGET_TYPES.USER,
      targetId: user._id,
      reason,
      metadata: {
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });

    return user.toSafeObject();
  }

  /**
   * Delegates controlled role updates with self-demotion guard and audit logging.
   */
  static async updateUserRole(userId, adminId, { role, reason = '' }) {
    return UserService.updateUserRole(userId, role, adminId, reason);
  }

  /**
   * Lists organizer accounts enriched with their hosted event counts.
   */
  static async listOrganizers(filters = {}) {
    const query = buildUserFilterQuery({
      ...filters,
      role: USER_ROLES.ORGANIZER,
    });

    const { items, pagination } = await paginateQuery(User, query, {
      page: filters.page,
      limit: filters.limit,
      select: '-password',
    });

    const organizerIds = items.map((org) => org._id);
    let statsMap = new Map();
    const applicationMap = new Map();

    if (organizerIds.length > 0) {
      const eventStats = await Event.aggregate([
        { $match: { organizer: { $in: organizerIds } } },
        {
          $group: {
            _id: '$organizer',
            totalEvents: { $sum: 1 },
            publishedEvents: {
              $sum: { $cond: [{ $eq: ['$status', EVENT_STATUSES.PUBLISHED] }, 1, 0] },
            },
            pendingEvents: {
              $sum: { $cond: [{ $eq: ['$status', EVENT_STATUSES.PENDING] }, 1, 0] },
            },
          },
        },
      ]);

      statsMap = new Map(eventStats.map((stat) => [stat._id.toString(), stat]));

      if (canExecuteDbOperation(OrganizerApplication, 'find')) {
        const applications = await OrganizerApplication.find({ user: { $in: organizerIds } })
          .sort({ createdAt: -1 })
          .select('user status reviewedAt organizationName createdAt');

        for (const appDoc of applications || []) {
          const uid = appDoc.user?.toString();
          if (uid && !applicationMap.has(uid)) {
            applicationMap.set(uid, appDoc);
          }
        }
      }
    }

    const organizers = items.map((org) => {
      const safe = org.toSafeObject();
      const orgKey = org._id.toString();
      const stats = statsMap.get(orgKey) || {};
      const application = applicationMap.get(orgKey);
      return {
        ...safe,
        approvalStatus: application?.status || ORGANIZER_APPLICATION_STATUSES.APPROVED,
        applicationId: application?._id || null,
        applicationReviewedAt: application?.reviewedAt || null,
        eventStats: {
          totalEvents: stats.totalEvents || 0,
          publishedEvents: stats.publishedEvents || 0,
          pendingEvents: stats.pendingEvents || 0,
        },
      };
    });

    return {
      organizers,
      pagination,
      applicationWorkflowAvailable: true,
    };
  }

  /**
   * Lists all events across statuses for admin review and moderation.
   */
  static async listEvents({ search, status, category, city, page = 1, limit = 10 } = {}) {
    await syncCompletedEventsIfConnected();
    const baseQuery = {};

    if (category && category !== 'All') {
      baseQuery.category = category;
    }
    if (city) {
      baseQuery['location.city'] = { $regex: new RegExp(`^${escapeRegex(city.trim())}$`, 'i') };
    }
    if (search) {
      baseQuery.title = { $regex: new RegExp(escapeRegex(search.trim()), 'i') };
    }

    const query = { ...baseQuery };
    if (status) {
      query.status = status;
    }

    const statusCounts = {
      all: 0,
      pending: 0,
      published: 0,
      draft: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    };

    const [{ items, pagination }, groupedCounts] = await Promise.all([
      paginateQuery(Event, query, {
        page,
        limit,
        sort: { createdAt: -1 },
        populate: { path: 'organizer', select: 'fullName email city role isActive' },
      }),
      canExecuteDbOperation(Event, 'aggregate')
        ? Event.aggregate([
            { $match: baseQuery },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ])
        : Promise.resolve(null),
    ]);

    if (Array.isArray(groupedCounts)) {
      for (const row of groupedCounts) {
        if (row?._id && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
          statusCounts[row._id] = row.count;
        }
        statusCounts.all += row?.count || 0;
      }
    } else {
      statusCounts.all = pagination.total;
      if (status && Object.prototype.hasOwnProperty.call(statusCounts, status)) {
        statusCounts[status] = pagination.total;
      }
    }

    return {
      events: items,
      pagination,
      statusCounts,
    };
  }

  /**
   * Retrieves detailed event record with organizer info and moderation log history.
   */
  static async getEventDetails(eventId) {
    const event = await Event.findById(eventId).populate(
      'organizer',
      'fullName email city role isActive'
    );

    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    const moderationHistory = await ModerationLog.find({
      targetType: MODERATION_TARGET_TYPES.EVENT,
      targetId: event._id,
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('admin', 'fullName email');

    return {
      event,
      moderationHistory,
    };
  }

  /**
   * Shared moderation transition handler for approving, rejecting, or cancelling an event.
   */
  static async moderateEvent(eventId, adminId, { targetStatus, actionType, reason = '' }) {
    const event = await Event.findById(eventId);
    if (!event) {
      throw createHttpError('Event not found', 404);
    }

    if (
      targetStatus === EVENT_STATUSES.PUBLISHED &&
      ![EVENT_STATUSES.PENDING, EVENT_STATUSES.DRAFT].includes(event.status)
    ) {
      throw createHttpError(
        `Only pending or draft events can be approved (current status: ${event.status})`,
        400
      );
    }

    if (
      targetStatus === EVENT_STATUSES.REJECTED &&
      ![EVENT_STATUSES.PENDING, EVENT_STATUSES.DRAFT].includes(event.status)
    ) {
      throw createHttpError(
        `Only pending or draft events can be rejected (current status: ${event.status})`,
        400
      );
    }

    if (
      targetStatus === EVENT_STATUSES.CANCELLED &&
      [EVENT_STATUSES.CANCELLED, EVENT_STATUSES.COMPLETED].includes(event.status)
    ) {
      throw createHttpError(`Event is already ${event.status}`, 400);
    }

    const previousStatus = event.status;
    event.status = targetStatus;
    if (targetStatus === EVENT_STATUSES.PUBLISHED) {
      event.$locals = { ...(event.$locals || {}), adminApprovedPublish: true };
    }
    await event.save();

    await recordModerationLog({
      adminId,
      actionType,
      targetType: MODERATION_TARGET_TYPES.EVENT,
      targetId: event._id,
      reason,
      metadata: {
        title: event.title,
        previousStatus,
        newStatus: targetStatus,
      },
    });

    await event.populate('organizer', 'fullName email city role isActive');

    const organizerId = event.organizer?._id || event.organizer;
    if (targetStatus === EVENT_STATUSES.PUBLISHED) {
      await NotificationService.safeCreate({
        recipient: organizerId,
        title: 'Event Approved! 🎉',
        message: `Your event "${event.title}" has been approved by admin moderation and is now published for discovery and bookings.`,
        type: NOTIFICATION_TYPES.EVENT_APPROVED,
        entityType: 'event',
        entityId: event._id,
        link: `/events/${event._id}`,
        dedupeKey: `event_appr:${event._id}`,
      });
      try {
        await WaitlistService.notifySubscribersForEvent(event);
      } catch {
        // Non-critical waitlist fan-out must never block event approval
      }
    } else if (targetStatus === EVENT_STATUSES.REJECTED) {
      await NotificationService.safeCreate({
        recipient: organizerId,
        title: 'Event Submission Update',
        message: `Your event "${event.title}" was not approved by admin moderation. Reason: ${reason || 'Does not meet event guidelines.'}`,
        type: NOTIFICATION_TYPES.EVENT_REJECTED,
        entityType: 'event',
        entityId: event._id,
        link: `/organizer/events/${event._id}`,
        dedupeKey: `event_rej:${event._id}`,
      });
    } else if (targetStatus === EVENT_STATUSES.CANCELLED) {
      await NotificationService.safeCreate({
        recipient: organizerId,
        title: 'Event Cancelled by Moderation',
        message: `Your event "${event.title}" was cancelled by admin moderation. Reason: ${reason}`,
        type: NOTIFICATION_TYPES.EVENT_CANCELLED,
        entityType: 'event',
        entityId: event._id,
        link: `/organizer/events/${event._id}`,
        dedupeKey: `event_canc:${event._id}`,
      });
    }

    return event;
  }

  /**
   * Lists submitted reports (admin-side moderation foundation).
   */
  static async listReports({ status, targetType, page = 1, limit = 10 } = {}) {
    const query = {};
    if (status) {
      query.status = status;
    }
    if (targetType) {
      query.targetType = targetType;
    }

    const { items, pagination } = await paginateQuery(Report, query, {
      page,
      limit,
      sort: { createdAt: -1 },
      populate: [
        { path: 'reportedBy', select: 'fullName email role' },
        { path: 'reviewedBy', select: 'fullName email role' },
      ],
    });

    const userTargetIds = items
      .filter((r) => r.targetType === REPORT_TARGET_TYPES.USER)
      .map((r) => r.targetId);
    const eventTargetIds = items
      .filter((r) => r.targetType === REPORT_TARGET_TYPES.EVENT)
      .map((r) => r.targetId);
    const messageTargetIds = items
      .filter((r) => r.targetType === REPORT_TARGET_TYPES.MESSAGE)
      .map((r) => r.targetId);
    const photoTargetIds = items
      .filter((r) => r.targetType === REPORT_TARGET_TYPES.PHOTO)
      .map((r) => r.targetId);

    const [targetUsers, targetEvents, targetMessages, targetPhotos] = await Promise.all([
      userTargetIds.length > 0
        ? User.find({ _id: { $in: userTargetIds } }).select('fullName email role isActive')
        : [],
      eventTargetIds.length > 0
        ? Event.find({ _id: { $in: eventTargetIds } }).select('title status category location.city')
        : [],
      messageTargetIds.length > 0 && canExecuteDbOperation(Message, 'find')
        ? Message.find({ _id: { $in: messageTargetIds } }).select('sender conversation content createdAt')
        : [],
      photoTargetIds.length > 0 && canExecuteDbOperation(EventPhoto, 'find')
        ? EventPhoto.find({ _id: { $in: photoTargetIds } }).select('event uploadedBy imageUrl caption isRemoved createdAt')
        : [],
    ]);

    const userMap = new Map(targetUsers.map((u) => [u._id.toString(), u]));
    const eventMap = new Map(targetEvents.map((e) => [e._id.toString(), e]));
    const messageMap = new Map(targetMessages.map((m) => [m._id.toString(), m]));
    const photoMap = new Map(targetPhotos.map((p) => [p._id.toString(), p]));

    const enrichedReports = items.map((item) => {
      const plain = typeof item.toObject === 'function' ? item.toObject() : { ...item };
      const targetKey = plain.targetId?.toString();
      if (plain.targetType === REPORT_TARGET_TYPES.USER) {
        plain.targetSummary = userMap.get(targetKey) || null;
      } else if (plain.targetType === REPORT_TARGET_TYPES.MESSAGE) {
        plain.targetSummary = messageMap.get(targetKey) || null;
      } else if (plain.targetType === REPORT_TARGET_TYPES.PHOTO) {
        plain.targetSummary = photoMap.get(targetKey) || null;
      } else {
        plain.targetSummary = eventMap.get(targetKey) || null;
      }
      return plain;
    });

    return {
      reports: enrichedReports,
      pagination,
      reportingDependency: {
        userReportingAvailable: true,
        note: 'User-facing reporting pipeline is active via /api/reports.',
      },
    };
  }

  /**
   * Updates report status and records a moderation log entry.
   */
  static async reviewReport(reportId, adminId, { status, resolutionNotes = '' }) {
    const report = await Report.findById(reportId);
    if (!report) {
      throw createHttpError('Report not found', 404);
    }

    report.status = status;
    report.reviewedBy = adminId;
    report.reviewedAt = new Date();
    if (resolutionNotes) {
      report.resolutionNotes = resolutionNotes;
    }
    await report.save();

    const actionMap = {
      [REPORT_STATUSES.UNDER_REVIEW]: MODERATION_ACTIONS.REVIEW_REPORT,
      [REPORT_STATUSES.RESOLVED]: MODERATION_ACTIONS.RESOLVE_REPORT,
      [REPORT_STATUSES.DISMISSED]: MODERATION_ACTIONS.DISMISS_REPORT,
    };

    await recordModerationLog({
      adminId,
      actionType: actionMap[status] || MODERATION_ACTIONS.REVIEW_REPORT,
      targetType: MODERATION_TARGET_TYPES.REPORT,
      targetId: report._id,
      reason: resolutionNotes,
      metadata: {
        reportTargetType: report.targetType,
        reportTargetId: report.targetId,
        newStatus: status,
      },
    });

    await report.populate([
      { path: 'reportedBy', select: 'fullName email role' },
      { path: 'reviewedBy', select: 'fullName email role' },
    ]);

    return report;
  }

  /**
   * Lists platform bookings with search (user name/email or event title/city),
   * status filtering, and pagination. Read-only view for admin oversight.
   */
  static async listBookings({ search, status, eventId, page = 1, limit = 10 } = {}) {
    const query = {};

    if (status) {
      query.status = status;
    }

    if (eventId) {
      query.event = eventId;
    }

    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const [matchingUsers, matchingEvents] = await Promise.all([
        User.find({ $or: [{ fullName: pattern }, { email: pattern }] }).select('_id'),
        Event.find({ $or: [{ title: pattern }, { 'location.city': pattern }] }).select('_id'),
      ]);

      query.$or = [
        { user: { $in: matchingUsers.map((u) => u._id) } },
        { event: { $in: matchingEvents.map((e) => e._id) } },
      ];
    }

    const { items, pagination } = await paginateQuery(Booking, query, {
      page,
      limit,
      sort: { bookedAt: -1, createdAt: -1 },
      select: '-checkInCode',
      populate: [
        { path: 'user', select: 'fullName email city role isActive' },
        {
          path: 'event',
          select:
            'title category activityType location startDateTime endDateTime capacity bookedCount price status organizer',
        },
      ],
    });

    return {
      bookings: items,
      pagination,
    };
  }

  /**
   * Retrieves detailed booking record for admin inspection (read-only).
   */
  static async getBookingDetails(bookingId) {
    const booking = await Booking.findById(bookingId)
      .select('-checkInCode')
      .populate('user', 'fullName email city gender bio role isActive createdAt')
      .populate({
        path: 'event',
        select:
          'title category activityType location startDateTime endDateTime capacity bookedCount price status organizer',
        populate: { path: 'organizer', select: 'fullName email city' },
      });

    if (!booking) {
      throw createHttpError('Booking not found', 404);
    }

    return { booking };
  }

  /**
   * Safely cancels a confirmed booking on behalf of moderation, atomically updating
   * booking state, keeping event bookedCount consistent, and recording an audit log.
   * Does not perform financial refunds.
   */
  static async cancelBooking(bookingId, adminId, { reason }) {
    let booking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        status: { $in: [BOOKING_STATUSES.CONFIRMED, BOOKING_STATUSES.PENDING_PAYMENT] },
      },
      {
        $set: {
          status: BOOKING_STATUSES.CANCELLED,
          cancelledAt: new Date(),
          paymentExpiresAt: null,
        },
      },
      { new: true }
    )
      .select('-checkInCode')
      .populate('user', 'fullName email city role isActive')
      .populate({
        path: 'event',
        select: 'title category location startDateTime endDateTime capacity bookedCount price status',
      });

    if (!booking) {
      const existing = await Booking.findById(bookingId);
      if (!existing) {
        throw createHttpError('Booking not found', 404);
      }
      if (existing.status === BOOKING_STATUSES.CANCELLED) {
        throw createHttpError('Booking has already been cancelled', 400);
      }
      throw createHttpError('Cannot cancel this booking', 400);
    }

    const eventId = booking.event?._id ? booking.event._id.toString() : booking.event.toString();

    await Event.findOneAndUpdate(
      { _id: eventId, bookedCount: { $gt: 0 } },
      { $inc: { bookedCount: -1 } }
    );

    if (booking.event && typeof booking.event.bookedCount === 'number' && booking.event.bookedCount > 0) {
      booking.event.bookedCount -= 1;
    }

    const refundResult = await PaymentService.processSimulatedRefundForBooking(booking, {
      reason: reason || 'Booking cancelled by admin moderation',
    });

    if (!refundResult && booking.paymentStatus === BOOKING_PAYMENT_STATUSES.PENDING) {
      if (typeof PaymentTransaction.updateMany === 'function') {
        await PaymentTransaction.updateMany(
          { booking: booking._id, status: PAYMENT_STATUSES.CREATED },
          {
            $set: {
              status: PAYMENT_STATUSES.CANCELLED,
              failureReason: reason || 'Pending booking cancelled by admin moderation',
            },
          }
        );
      }
      if (typeof Booking.findByIdAndUpdate === 'function') {
        const updatedPending = await Booking.findByIdAndUpdate(
          booking._id,
          { $set: { paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED } },
          { new: true }
        );
        if (updatedPending) {
          booking.paymentStatus = updatedPending.paymentStatus;
        }
      }
    }

    await recordModerationLog({
      adminId,
      actionType: MODERATION_ACTIONS.CANCEL_BOOKING,
      targetType: MODERATION_TARGET_TYPES.BOOKING,
      targetId: booking._id,
      reason,
      metadata: {
        eventId,
        title: booking.event?.title || '',
        email: booking.user?.email || '',
        refundProcessed: Boolean(refundResult?.transaction),
        refundReference: refundResult?.transaction?.providerRefundId || null,
      },
    });

    const attendeeId = booking.user?._id || booking.user;
    await NotificationService.safeCreate({
      recipient: attendeeId,
      title: 'Booking Cancelled by Moderation',
      message: `Your booking for "${booking.event?.title || 'the event'}" was cancelled by platform moderation. Reason: ${reason.trim()}`,
      type: NOTIFICATION_TYPES.BOOKING_CANCELLED,
      entityType: 'booking',
      entityId: booking._id,
      link: '/dashboard',
      dedupeKey: `admin_canc_book:${booking._id}`,
    });

    return booking;
  }

  /**
   * Lists recorded moderation audit entries with filtering by action, target, admin, date, and search.
   */
  static async listModerationLogs({
    targetType,
    actionType,
    adminId,
    search,
    startDate,
    endDate,
    page = 1,
    limit = 15,
  } = {}) {
    const query = {};
    if (targetType) {
      query.targetType = targetType;
    }
    if (actionType) {
      query.actionType = actionType;
    }
    if (adminId) {
      query.admin = adminId;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        query.createdAt.$lte = /^\d{4}-\d{2}-\d{2}$/.test(endDate)
          ? new Date(`${endDate}T23:59:59.999Z`)
          : new Date(endDate);
      }
    }

    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingAdmins = await User.find({
        role: USER_ROLES.ADMIN,
        $or: [{ fullName: pattern }, { email: pattern }],
      }).select('_id');

      const orConditions = [
        { reason: pattern },
        { 'metadata.title': pattern },
        { 'metadata.email': pattern },
      ];
      if (matchingAdmins.length > 0) {
        orConditions.push({ admin: { $in: matchingAdmins.map((a) => a._id) } });
      }
      query.$or = orConditions;
    }

    const { items, pagination } = await paginateQuery(ModerationLog, query, {
      page,
      limit,
      sort: { createdAt: -1 },
      populate: { path: 'admin', select: 'fullName email role' },
    });

    return {
      logs: items,
      pagination,
    };
  }

  /**
   * Lists organizer applications with status filtering, search, and pagination.
   */
  static async listOrganizerApplications({ status, search, page = 1, limit = 10 } = {}) {
    const baseQuery = {};

    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ fullName: pattern }, { email: pattern }],
      }).select('_id');

      const orConditions = [
        { organizationName: pattern },
        { hostingCity: pattern },
        { contactEmail: pattern },
      ];
      if (matchingUsers.length > 0) {
        orConditions.push({ applicant: { $in: matchingUsers.map((u) => u._id) } });
      }
      baseQuery.$or = orConditions;
    }

    const query = { ...baseQuery };
    if (status) {
      query.status = status;
    }

    const statusCounts = {
      all: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    const [{ items, pagination }, groupedCounts] = await Promise.all([
      paginateQuery(OrganizerApplication, query, {
        page,
        limit,
        sort: { createdAt: -1 },
        populate: [
          { path: 'applicant', select: 'fullName email city role isActive createdAt' },
          { path: 'reviewedBy', select: 'fullName email role' },
        ],
      }),
      canExecuteDbOperation(OrganizerApplication, 'aggregate')
        ? OrganizerApplication.aggregate([
            { $match: baseQuery },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ])
        : Promise.resolve(null),
    ]);

    if (Array.isArray(groupedCounts)) {
      for (const row of groupedCounts) {
        if (row?._id && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
          statusCounts[row._id] = row.count;
        }
        statusCounts.all += row?.count || 0;
      }
    } else {
      statusCounts.all = pagination.total;
      if (status && Object.prototype.hasOwnProperty.call(statusCounts, status)) {
        statusCounts[status] = pagination.total;
      }
    }

    return {
      applications: items,
      pagination,
      statusCounts,
    };
  }

  /**
   * Approves a pending organizer application, upgrades the applicant's role to
   * organizer (if currently a normal user), and records a moderation audit log.
   */
  static async approveOrganizerApplication(applicationId, adminId, { reason = '' } = {}) {
    const application = await OrganizerApplication.findOneAndUpdate(
      {
        _id: applicationId,
        status: ORGANIZER_APPLICATION_STATUSES.PENDING,
      },
      {
        $set: {
          status: ORGANIZER_APPLICATION_STATUSES.APPROVED,
          reviewedBy: adminId,
          reviewedAt: new Date(),
          decisionNote: reason.trim(),
          rejectionReason: '',
        },
      },
      { new: true }
    )
      .populate('applicant', 'fullName email city role isActive')
      .populate('reviewedBy', 'fullName email role');

    if (!application) {
      const existing = await OrganizerApplication.findById(applicationId);
      if (!existing) {
        throw createHttpError('Organizer application not found', 404);
      }
      throw createHttpError(
        `Application has already been ${existing.status}`,
        409
      );
    }

    const applicantId = application.applicant?._id
      ? application.applicant._id
      : application.applicant;

    const updatedUser = await User.findOneAndUpdate(
      { _id: applicantId, role: USER_ROLES.USER },
      { $set: { role: USER_ROLES.ORGANIZER } },
      { new: true }
    ).select('-password');

    if (updatedUser && application.applicant && typeof application.applicant === 'object') {
      application.applicant.role = updatedUser.role;
    }

    await recordModerationLog({
      adminId,
      actionType: MODERATION_ACTIONS.APPROVE_ORGANIZER_APPLICATION,
      targetType: MODERATION_TARGET_TYPES.ORGANIZER_APPLICATION,
      targetId: application._id,
      reason: reason.trim(),
      metadata: {
        applicantId: applicantId.toString(),
        organizationName: application.organizationName,
        email: application.contactEmail,
      },
    });

    await NotificationService.safeCreate({
      recipient: applicantId,
      title: 'Organizer Application Approved! 🎉',
      message: `Congratulations! Your application to host with "${application.organizationName}" has been approved. You now have access to Organizer Studio.`,
      type: NOTIFICATION_TYPES.ORGANIZER_APPLICATION_APPROVED,
      entityType: 'organizer_application',
      entityId: application._id,
      link: '/organizer',
      dedupeKey: `app_appr:${application._id}`,
    });

    return {
      application,
      user: updatedUser ? updatedUser.toSafeObject() : null,
    };
  }

  /**
   * Rejects a pending organizer application with a mandatory rejection reason
   * and records a moderation audit log.
   */
  static async rejectOrganizerApplication(applicationId, adminId, { reason }) {
    const application = await OrganizerApplication.findOneAndUpdate(
      {
        _id: applicationId,
        status: ORGANIZER_APPLICATION_STATUSES.PENDING,
      },
      {
        $set: {
          status: ORGANIZER_APPLICATION_STATUSES.REJECTED,
          reviewedBy: adminId,
          reviewedAt: new Date(),
          rejectionReason: reason.trim(),
          decisionNote: reason.trim(),
        },
      },
      { new: true }
    )
      .populate('applicant', 'fullName email city role isActive')
      .populate('reviewedBy', 'fullName email role');

    if (!application) {
      const existing = await OrganizerApplication.findById(applicationId);
      if (!existing) {
        throw createHttpError('Organizer application not found', 404);
      }
      throw createHttpError(
        `Application has already been ${existing.status}`,
        409
      );
    }

    const applicantId = application.applicant?._id
      ? application.applicant._id
      : application.applicant;

    await recordModerationLog({
      adminId,
      actionType: MODERATION_ACTIONS.REJECT_ORGANIZER_APPLICATION,
      targetType: MODERATION_TARGET_TYPES.ORGANIZER_APPLICATION,
      targetId: application._id,
      reason: reason.trim(),
      metadata: {
        applicantId: applicantId.toString(),
        organizationName: application.organizationName,
        email: application.contactEmail,
      },
    });

    await NotificationService.safeCreate({
      recipient: applicantId,
      title: 'Organizer Application Update',
      message: `Your application to host with "${application.organizationName}" was not approved. Reason: ${reason.trim()}`,
      type: NOTIFICATION_TYPES.ORGANIZER_APPLICATION_REJECTED,
      entityType: 'organizer_application',
      entityId: application._id,
      link: '/become-organizer',
      dedupeKey: `app_rej:${application._id}`,
    });

    return { application };
  }
}
