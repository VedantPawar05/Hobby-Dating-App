import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { MixerTag } from '../models/mixer-tag.model.js';
import { Match } from '../models/match.model.js';
import { ConnectionRequest, CONNECTION_REQUEST_STATUSES } from '../models/connection-request.model.js';
import { EventDiscussionMessage } from '../models/event-discussion-message.model.js';
import { EventPhoto } from '../models/event-photo.model.js';
import { User } from '../models/user.model.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { BOOKING_STATUSES } from '../constants/booking.constants.js';
import { USER_ROLES } from '../constants/user.constants.js';
import { NotificationService } from './notification.service.js';
import { NOTIFICATION_TYPES, NOTIFICATION_ENTITY_TYPES } from '../constants/notification.constants.js';
import { BlockService } from './block.service.js';
import { StorageService } from './storage.service.js';
import { getIO } from '../socket/index.js';

export const MIXER_WINDOW_HOURS = 24;
export const MIXER_WINDOW_MS = MIXER_WINDOW_HOURS * 60 * 60 * 1000;

function createHttpError(message, statusCode, code = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) {
    error.code = code;
  }
  return error;
}

/**
 * Computes the 24-hour post-event mixer window from an event's endDateTime.
 * @param {object} event
 * @param {Date} [now]
 */
export function getMixerWindow(event, now = new Date()) {
  const startsAt = new Date(event.endDateTime);
  const expiresAt = new Date(startsAt.getTime() + MIXER_WINDOW_MS);
  const nowMs = now.getTime();
  const startsMs = startsAt.getTime();
  const expiresMs = expiresAt.getTime();

  let state = 'active';
  if (nowMs < startsMs) {
    state = 'not_started';
  } else if (nowMs >= expiresMs) {
    state = 'expired';
  }

  return {
    state,
    isActive: state === 'active',
    startsAt,
    expiresAt,
    serverNow: now,
    remainingMs: state === 'active' ? expiresMs - nowMs : 0,
  };
}

/**
 * Validates that the event exists, is eligible for a mixer, and the user is a
 * confirmed, QR-verified (checkedIn === true) attendee of this specific event.
 */
async function validateAttendeeAccess(eventId, userId) {
  const event = await Event.findById(eventId).populate(
    'organizer',
    'fullName city profilePicture'
  );

  if (!event) {
    throw createHttpError('Event not found', 404);
  }

  if (![EVENT_STATUSES.PUBLISHED, EVENT_STATUSES.COMPLETED].includes(event.status)) {
    throw createHttpError(
      'Post-event mixer is unavailable for events that are not published or completed',
      400
    );
  }

  const booking = await Booking.findOne({
    event: eventId,
    user: userId,
  });

  if (!booking) {
    throw createHttpError(
      'Forbidden: Only confirmed, checked-in attendees of this event can access the mixer',
      403
    );
  }

  if (booking.status === BOOKING_STATUSES.CANCELLED) {
    throw createHttpError(
      'Forbidden: Cancelled bookings cannot access the post-event mixer',
      403
    );
  }

  if (booking.status !== BOOKING_STATUSES.CONFIRMED) {
    throw createHttpError('Forbidden: A confirmed booking is required to access the mixer', 403);
  }

  if (!booking.checkedIn) {
    throw createHttpError(
      'Forbidden: QR attendance check-in verification is required before accessing the mixer',
      403
    );
  }

  return { event, booking };
}

/**
 * Enforces that the 24-hour mixer window is currently open.
 */
function assertMixerWindowActive(windowInfo) {
  if (windowInfo.state === 'not_started') {
    throw createHttpError(
      'Post-event mixer opens once the event ends',
      400,
      'MIXER_NOT_STARTED'
    );
  }

  if (windowInfo.state === 'expired') {
    throw createHttpError(
      'The 24-hour post-event mixer window has expired',
      410,
      'MIXER_EXPIRED'
    );
  }
}

export class MixerService {
  /**
   * Checks attendee eligibility and returns mixer window timing metadata.
   * Never leaks attendee profiles.
   */
  static async getMixerAvailability(eventId, userId) {
    const { event } = await validateAttendeeAccess(eventId, userId);
    const windowInfo = getMixerWindow(event);

    return {
      event: {
        _id: event._id,
        title: event.title,
        category: event.category,
        location: event.location,
        startDateTime: event.startDateTime,
        endDateTime: event.endDateTime,
      },
      mixer: windowInfo,
    };
  }

  /**
   * Retrieves verified attendees from the same event during an active mixer window,
   * annotated only with whether the current user has privately tagged them.
   */
  static async getEligibleAttendees(eventId, userId, { page = 1, limit = 24 } = {}) {
    const { event } = await validateAttendeeAccess(eventId, userId);
    const windowInfo = getMixerWindow(event);
    assertMixerWindowActive(windowInfo);

    const blockedUserIds = await BlockService.getBlockedRelationshipUserIds(userId);
    const blockedSet = new Set(blockedUserIds.map((id) => id.toString()));

    const attendeeQuery = {
      event: eventId,
      status: BOOKING_STATUSES.CONFIRMED,
      checkedIn: true,
      user:
        blockedUserIds.length > 0
          ? { $nin: [userId, ...blockedUserIds] }
          : { $ne: userId },
    };

    const skip = (page - 1) * limit;

    const [verifiedBookings, total, myTags] = await Promise.all([
      Booking.find(attendeeQuery)
        .sort({ checkedInAt: 1, bookedAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate(
          'user',
          'fullName city gender connectionPreference bio interests profilePicture isActive deletedAt privacy'
        ),
      Booking.countDocuments(attendeeQuery),
      MixerTag.find({
        event: eventId,
        fromUser: userId,
      }).select('toUser createdAt'),
    ]);

    const taggedSet = new Map(
      myTags.map((tag) => [tag.toUser.toString(), tag.createdAt])
    );

    const attendees = verifiedBookings
      .filter(
        (booking) =>
          booking.user &&
          booking.user.isActive !== false &&
          !booking.user.deletedAt &&
          booking.user.privacy?.allowDiscovery !== false &&
          !blockedSet.has(booking.user._id.toString())
      )
      .map((booking) => {
        const profile = booking.user;
        const taggedAt = taggedSet.get(profile._id.toString()) || null;
        const showCity = profile.privacy?.showCity !== false;
        const showInterests = profile.privacy?.showInterests !== false;

        return {
          _id: profile._id,
          fullName: profile.fullName,
          city: showCity ? profile.city : undefined,
          gender: profile.gender,
          connectionPreference: profile.connectionPreference || 'Both',
          bio: profile.bio,
          interests: showInterests ? profile.interests || [] : [],
          profilePicture: profile.profilePicture || null,
          taggedByMe: Boolean(taggedAt),
          taggedAt,
        };
      });

    return {
      event: {
        _id: event._id,
        title: event.title,
        category: event.category,
        location: event.location,
        startDateTime: event.startDateTime,
        endDateTime: event.endDateTime,
      },
      mixer: windowInfo,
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
   * Creates a private, one-way mixer tag toward another verified attendee of the same event.
   * Never reveals incoming tags or notifies the recipient.
   */
  static async createPrivateTag(eventId, fromUserId, toUserId) {
    if (fromUserId.toString() === toUserId.toString()) {
      throw createHttpError('You cannot tag yourself in the post-event mixer', 400);
    }

    const { event } = await validateAttendeeAccess(eventId, fromUserId);
    const windowInfo = getMixerWindow(event);
    assertMixerWindowActive(windowInfo);

    // Ensure target user is also a confirmed, QR-checked-in attendee of THIS event
    const targetBooking = await Booking.findOne({
      event: eventId,
      user: toUserId,
      status: BOOKING_STATUSES.CONFIRMED,
      checkedIn: true,
    }).populate('user', 'isActive deletedAt privacy');

    if (
      !targetBooking ||
      !targetBooking.user ||
      targetBooking.user.isActive === false ||
      targetBooking.user.deletedAt ||
      targetBooking.user.privacy?.allowDiscovery === false
    ) {
      throw createHttpError(
        'Target user is not a verified attendee of this event',
        400
      );
    }

    const existingTag = await MixerTag.findOne({
      event: eventId,
      fromUser: fromUserId,
      toUser: toUserId,
    });

    if (existingTag) {
      throw createHttpError('You have already tagged this attendee for this event', 409);
    }

    const isBlocked = await BlockService.isBlocked(fromUserId, toUserId);
    if (isBlocked) {
      throw createHttpError(
        'Cannot tag this attendee: an account block is active between users',
        403
      );
    }

    try {
      const tag = await MixerTag.create({
        event: eventId,
        fromUser: fromUserId,
        toUser: toUserId,
        expiresAt: windowInfo.expiresAt,
      });

      const reciprocalTag = await MixerTag.findOne({
        event: eventId,
        fromUser: toUserId,
        toUser: fromUserId,
      });

      let match = null;
      if (reciprocalTag) {
        const [userA, userB] = [fromUserId.toString(), toUserId.toString()].sort();
        let matchDoc;
        try {
          matchDoc = await Match.findOneAndUpdate(
            { event: eventId, userA, userB },
            {
              $setOnInsert: {
                event: eventId,
                userA,
                userB,
                users: [userA, userB],
                matchedAt: new Date(),
              },
            },
            { upsert: true, new: true }
          )
            .populate('users', 'fullName city gender bio interests profilePicture isActive')
            .populate('event', 'title category location startDateTime endDateTime');
        } catch (upsertErr) {
          if (upsertErr?.code === 11000) {
            matchDoc = await Match.findOne({ event: eventId, userA, userB })
              .populate('users', 'fullName city gender bio interests profilePicture isActive')
              .populate('event', 'title category location startDateTime endDateTime');
          } else {
            throw upsertErr;
          }
        }

        if (matchDoc) {
          match = formatMatchForUser(matchDoc, fromUserId);
          const matchForTarget = formatMatchForUser(matchDoc, toUserId);

          const eventTitle = matchDoc.event?.title || event.title || 'the event';
          const partnerForFromUser = match?.matchedUser?.fullName || 'Another attendee';
          const partnerForToUser = matchForTarget?.matchedUser?.fullName || 'Another attendee';

          // Notify caller (fromUser)
          await NotificationService.safeCreate({
            recipient: fromUserId,
            title: "It's a Mutual Match! ✨",
            message: `You and ${partnerForFromUser} mutually tagged each other for "${eventTitle}"!`,
            type: NOTIFICATION_TYPES.MUTUAL_MATCH,
            entityType: 'match',
            entityId: matchDoc._id,
            link: '/matches',
            dedupeKey: `match_notif:${matchDoc._id}:${fromUserId}`,
          });

          // Notify partner (toUser)
          await NotificationService.safeCreate({
            recipient: toUserId,
            title: "It's a Mutual Match! ✨",
            message: `You and ${partnerForToUser} mutually tagged each other for "${eventTitle}"!`,
            type: NOTIFICATION_TYPES.MUTUAL_MATCH,
            entityType: 'match',
            entityId: matchDoc._id,
            link: '/matches',
            dedupeKey: `match_notif:${matchDoc._id}:${toUserId}`,
          });
        }
      }

      return {
        tag: {
          _id: tag._id,
          event: tag.event,
          toUser: tag.toUser,
          createdAt: tag.createdAt,
          expiresAt: tag.expiresAt,
        },
        matched: Boolean(match),
        match,
        mixer: windowInfo,
      };
    } catch (error) {
      if (error.code === 11000) {
        throw createHttpError('You have already tagged this attendee for this event', 409);
      }
      throw error;
    }
  }

  /**
   * Lists mutual matches for the authenticated user, optionally scoped to an event.
   */
  static async getMyMatches(userId, { eventId, page = 1, limit = 20 } = {}) {
    const query = { users: userId };
    if (eventId) {
      query.event = eventId;
    }

    const skip = (page - 1) * limit;

    const [matchDocs, total] = await Promise.all([
      Match.find(query)
        .sort({ matchedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('users', 'fullName city gender bio interests profilePicture isActive')
        .populate('event', 'title category location startDateTime endDateTime'),
      Match.countDocuments(query),
    ]);

    const matches = matchDocs.map((doc) => formatMatchForUser(doc, userId));

    return {
      matches,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieves a single mutual match by ID only if the requesting user is a participant.
   */
  static async getMatchById(matchId, userId) {
    const matchDoc = await Match.findById(matchId)
      .populate('users', 'fullName city gender bio interests profilePicture isActive')
      .populate('event', 'title category location startDateTime endDateTime');

    if (!matchDoc) {
      throw createHttpError('Match not found', 404);
    }

    const viewerId = userId.toString();
    const isParticipant = Array.isArray(matchDoc.users)
      ? matchDoc.users.some((u) => (u?._id ? u._id.toString() : u?.toString()) === viewerId)
      : false;

    if (!isParticipant) {
      throw createHttpError('Forbidden: You can only view your own mutual matches', 403);
    }

    return {
      match: formatMatchForUser(matchDoc, userId),
    };
  }

  /**
   * Lists incoming and outgoing connection requests for an eligible attendee on a specific event.
   */
  static async getConnectionRequests(eventId, userId) {
    await validateAttendeeAccess(eventId, userId);
    const blockedUserIds = await BlockService.getBlockedRelationshipUserIds(userId);
    const blockedSet = new Set(blockedUserIds.map((id) => id.toString()));

    const requests = await ConnectionRequest.find({
      event: eventId,
      $or: [{ fromUser: userId }, { toUser: userId }],
    })
      .sort({ createdAt: -1 })
      .populate('fromUser', 'fullName city profilePicture bio interests isActive')
      .populate('toUser', 'fullName city profilePicture bio interests isActive');

    const visible = requests.filter((reqDoc) => {
      const fromId = reqDoc.fromUser?._id?.toString() || reqDoc.fromUser?.toString();
      const toId = reqDoc.toUser?._id?.toString() || reqDoc.toUser?.toString();
      const otherId = fromId === userId.toString() ? toId : fromId;
      return otherId && !blockedSet.has(otherId);
    });

    return {
      incoming: visible.filter(
        (r) => (r.toUser?._id?.toString() || r.toUser?.toString()) === userId.toString()
      ),
      outgoing: visible.filter(
        (r) => (r.fromUser?._id?.toString() || r.fromUser?.toString()) === userId.toString()
      ),
    };
  }

  /**
   * Sends an explicit connection request to another verified attendee of the same event.
   */
  static async sendConnectionRequest(eventId, fromUserId, { toUserId, note = '' }) {
    if (fromUserId.toString() === toUserId.toString()) {
      throw createHttpError('You cannot send a connection request to yourself', 400);
    }

    const { event } = await validateAttendeeAccess(eventId, fromUserId);
    const windowInfo = getMixerWindow(event);
    assertMixerWindowActive(windowInfo);

    const isBlocked = await BlockService.isBlockedBetween(fromUserId, toUserId);
    if (isBlocked) {
      throw createHttpError('Cannot send a connection request to this user', 403);
    }

    await validateAttendeeAccess(eventId, toUserId);

    const targetUser = await User.findById(toUserId).select('fullName isActive privacy');
    if (!targetUser || !targetUser.isActive) {
      throw createHttpError('Target attendee is unavailable', 404);
    }
    if (targetUser.privacy?.allowDiscovery === false) {
      throw createHttpError('This attendee has disabled post-event discovery', 403);
    }

    const existing = await ConnectionRequest.findOne({
      event: eventId,
      $or: [
        { fromUser: fromUserId, toUser: toUserId },
        { fromUser: toUserId, toUser: fromUserId },
      ],
    });

    if (existing) {
      if (existing.status === CONNECTION_REQUEST_STATUSES.PENDING) {
        throw createHttpError('A connection request is already pending between you', 409);
      }
      if (existing.status === CONNECTION_REQUEST_STATUSES.ACCEPTED) {
        throw createHttpError('You are already connected with this attendee', 409);
      }
      if (
        existing.fromUser.toString() === fromUserId.toString() &&
        [CONNECTION_REQUEST_STATUSES.CANCELLED, CONNECTION_REQUEST_STATUSES.REJECTED].includes(
          existing.status
        )
      ) {
        existing.status = CONNECTION_REQUEST_STATUSES.PENDING;
        existing.note = note;
        existing.respondedAt = null;
        await existing.save();
        await existing.populate('toUser', 'fullName city profilePicture');
        return { request: existing };
      }
    }

    const requestDoc = await ConnectionRequest.create({
      event: eventId,
      fromUser: fromUserId,
      toUser: toUserId,
      status: CONNECTION_REQUEST_STATUSES.PENDING,
      note,
    });

    const sender = await User.findById(fromUserId).select('fullName');
    await NotificationService.safeCreate({
      recipient: toUserId,
      title: 'New Connection Request',
      message: `${sender?.fullName || 'A fellow attendee'} from "${event.title}" would like to connect.`,
      type: NOTIFICATION_TYPES.CONNECTION_REQUEST,
      entityType: NOTIFICATION_ENTITY_TYPES.CONNECTION_REQUEST,
      entityId: requestDoc._id,
      link: `/events/${event._id}/mixer`,
      dedupeKey: `conn_req:${requestDoc._id}`,
    });

    await requestDoc.populate('toUser', 'fullName city profilePicture');
    return { request: requestDoc };
  }

  /**
   * Accepts, rejects, or cancels an explicit connection request.
   * Mutual Match is created ONLY when the recipient explicitly accepts.
   */
  static async respondToConnectionRequest(requestId, userId, { action }) {
    const requestDoc = await ConnectionRequest.findById(requestId);
    if (!requestDoc) {
      throw createHttpError('Connection request not found', 404);
    }

    const isSender = requestDoc.fromUser.toString() === userId.toString();
    const isRecipient = requestDoc.toUser.toString() === userId.toString();

    if (action === 'cancel') {
      if (!isSender) {
        throw createHttpError('Forbidden: Only the sender can cancel this request', 403);
      }
      if (requestDoc.status !== CONNECTION_REQUEST_STATUSES.PENDING) {
        throw createHttpError(`Cannot cancel a request that is already ${requestDoc.status}`, 400);
      }
      requestDoc.status = CONNECTION_REQUEST_STATUSES.CANCELLED;
      requestDoc.respondedAt = new Date();
      await requestDoc.save();
      return { request: requestDoc, match: null };
    }

    if (!isRecipient) {
      throw createHttpError('Forbidden: Only the recipient can accept or reject this request', 403);
    }

    if (requestDoc.status !== CONNECTION_REQUEST_STATUSES.PENDING) {
      throw createHttpError(`This request has already been ${requestDoc.status}`, 400);
    }

    const isBlocked = await BlockService.isBlockedBetween(requestDoc.fromUser, requestDoc.toUser);
    if (isBlocked) {
      throw createHttpError('Interaction restricted due to user block settings', 403);
    }

    if (action === 'reject') {
      requestDoc.status = CONNECTION_REQUEST_STATUSES.REJECTED;
      requestDoc.respondedAt = new Date();
      await requestDoc.save();
      return { request: requestDoc, match: null };
    }

    requestDoc.status = CONNECTION_REQUEST_STATUSES.ACCEPTED;
    requestDoc.respondedAt = new Date();
    await requestDoc.save();

    // Ensure canonical Match record exists so 1:1 chat unlocks cleanly
    const pair = [requestDoc.fromUser.toString(), requestDoc.toUser.toString()].sort();
    const usersKey = `${pair[0]}:${pair[1]}`;
    let matchDoc = await Match.findOne({ event: requestDoc.event, usersKey });
    if (!matchDoc) {
      matchDoc = await Match.create({
        event: requestDoc.event,
        users: pair,
        usersKey,
        matchedAt: new Date(),
      });
    }

    const accepter = await User.findById(userId).select('fullName');
    await NotificationService.safeCreate({
      recipient: requestDoc.fromUser,
      title: 'Connection Accepted!',
      message: `${accepter?.fullName || 'An attendee'} accepted your connection request. You can now chat!`,
      type: NOTIFICATION_TYPES.CONNECTION_ACCEPTED,
      entityType: NOTIFICATION_ENTITY_TYPES.MATCH,
      entityId: matchDoc._id,
      link: '/matches',
      dedupeKey: `conn_acc:${requestDoc._id}`,
    });

    return { request: requestDoc, match: matchDoc };
  }

  /**
   * Retrieves event-specific discussion messages for eligible checked-in attendees.
   * Excludes messages from blocked users and redacts deleted message content.
   */
  static async getEventDiscussionMessages(eventId, userId, { page = 1, limit = 30 } = {}) {
    await validateAttendeeAccess(eventId, userId);
    const blockedUserIds = await BlockService.getBlockedRelationshipUserIds(userId);

    const query = {
      event: eventId,
      ...(blockedUserIds.length > 0 ? { sender: { $nin: blockedUserIds } } : {}),
    };

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 30));
    const skip = (safePage - 1) * safeLimit;

    const [messages, total] = await Promise.all([
      EventDiscussionMessage.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('sender', 'fullName profilePicture city'),
      EventDiscussionMessage.countDocuments(query),
    ]);

    const shaped = messages.reverse().map((m) => ({
      _id: m._id,
      event: m.event,
      sender: m.sender,
      content: m.isDeleted ? '[Message deleted]' : m.content,
      isDeleted: Boolean(m.isDeleted),
      createdAt: m.createdAt,
    }));

    return {
      messages: shaped,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  /**
   * Posts a message to the event discussion space and broadcasts via Socket.io.
   */
  static async postEventDiscussionMessage(eventId, userId, { content }) {
    const { event } = await validateAttendeeAccess(eventId, userId);
    const windowInfo = getMixerWindow(event);
    assertMixerWindowActive(windowInfo);

    const msg = await EventDiscussionMessage.create({
      event: eventId,
      sender: userId,
      content,
    });
    await msg.populate('sender', 'fullName profilePicture city');

    const payload = {
      _id: msg._id,
      event: msg.event,
      sender: msg.sender,
      content: msg.content,
      isDeleted: false,
      createdAt: msg.createdAt,
    };

    const io = getIO();
    if (io) {
      io.to(`event_discussion:${eventId}`).emit('EVENT_DISCUSSION_MESSAGE', payload);
    }

    return { message: payload };
  }

  /**
   * Soft-deletes a discussion message (sender or admin only) and broadcasts removal.
   */
  static async deleteEventDiscussionMessage(eventId, messageId, actorUser) {
    const actorId = actorUser?._id?.toString();
    const isAdmin = actorUser?.role === USER_ROLES.ADMIN;
    if (!isAdmin) {
      await validateAttendeeAccess(eventId, actorId);
    }

    const msg = await EventDiscussionMessage.findOne({ _id: messageId, event: eventId });
    if (!msg) {
      throw createHttpError('Discussion message not found', 404);
    }

    if (msg.sender.toString() !== actorId && !isAdmin) {
      throw createHttpError('Forbidden: You can only delete your own messages', 403);
    }

    msg.isDeleted = true;
    msg.deletedAt = new Date();
    msg.deletedBy = actorId;
    await msg.save();

    const io = getIO();
    if (io) {
      io.to(`event_discussion:${eventId}`).emit('EVENT_DISCUSSION_DELETED', {
        eventId,
        messageId: msg._id,
      });
    }

    return { deleted: true, messageId: msg._id };
  }

  /**
   * Lists event photos for eligible checked-in attendees, respecting blocks and removals.
   */
  static async getEventPhotos(eventId, userId, { page = 1, limit = 24 } = {}) {
    await validateAttendeeAccess(eventId, userId);
    const blockedUserIds = await BlockService.getBlockedRelationshipUserIds(userId);

    const query = {
      event: eventId,
      isRemoved: false,
      ...(blockedUserIds.length > 0 ? { uploadedBy: { $nin: blockedUserIds } } : {}),
    };

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 24));
    const skip = (safePage - 1) * safeLimit;

    const [photos, total] = await Promise.all([
      EventPhoto.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('uploadedBy', 'fullName profilePicture city'),
      EventPhoto.countDocuments(query),
    ]);

    return {
      photos,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  /**
   * Validates and uploads an event photo by an eligible checked-in attendee.
   */
  static async uploadEventPhoto(eventId, userId, file, { caption = '' } = {}) {
    const { event } = await validateAttendeeAccess(eventId, userId);
    const windowInfo = getMixerWindow(event);
    assertMixerWindowActive(windowInfo);

    const uploaded = await StorageService.uploadEventPhoto(file, eventId, userId);
    const photo = await EventPhoto.create({
      event: eventId,
      uploadedBy: userId,
      imageUrl: uploaded.url,
      publicId: uploaded.publicId,
      caption,
    });
    await photo.populate('uploadedBy', 'fullName profilePicture city');

    return { photo };
  }

  /**
   * Removes an event photo (uploader or admin only).
   */
  static async deleteEventPhoto(eventId, photoId, actorUser) {
    const actorId = actorUser?._id?.toString();
    const isAdmin = actorUser?.role === USER_ROLES.ADMIN;
    if (!isAdmin) {
      await validateAttendeeAccess(eventId, actorId);
    }

    const photo = await EventPhoto.findOne({ _id: photoId, event: eventId, isRemoved: false });
    if (!photo) {
      throw createHttpError('Event photo not found', 404);
    }

    if (photo.uploadedBy.toString() !== actorId && !isAdmin) {
      throw createHttpError('Forbidden: You can only remove your own photos', 403);
    }

    photo.isRemoved = true;
    photo.removedAt = new Date();
    photo.removedBy = actorId;
    await photo.save();

    return { deleted: true, photoId: photo._id };
  }
}

/**
 * Shapes a Match document for the requesting participant without leaking
 * private account fields or exposing internal pairing metadata.
 */
function formatMatchForUser(matchDoc, currentUserId) {
  const viewerId = currentUserId.toString();
  const usersList = Array.isArray(matchDoc.users) ? matchDoc.users : [];
  const otherUser = usersList.find((u) => {
    const id = u?._id ? u._id.toString() : u?.toString();
    return id && id !== viewerId;
  });

  return {
    _id: matchDoc._id,
    matchedAt: matchDoc.matchedAt || matchDoc.createdAt,
    event:
      matchDoc.event && typeof matchDoc.event === 'object'
        ? {
            _id: matchDoc.event._id,
            title: matchDoc.event.title,
            category: matchDoc.event.category,
            location: matchDoc.event.location,
            startDateTime: matchDoc.event.startDateTime,
            endDateTime: matchDoc.event.endDateTime,
          }
        : matchDoc.event,
    matchedUser:
      otherUser && typeof otherUser === 'object' && otherUser.isActive !== false
        ? {
            _id: otherUser._id,
            fullName: otherUser.fullName,
            city: otherUser.city,
            gender: otherUser.gender,
            bio: otherUser.bio,
            interests: otherUser.interests || [],
            profilePicture: otherUser.profilePicture || null,
          }
        : null,
  };
}

