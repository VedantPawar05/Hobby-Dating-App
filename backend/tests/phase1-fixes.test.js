import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { MixerTag } from '../src/models/mixer-tag.model.js';
import { Report } from '../src/models/report.model.js';
import { ModerationLog } from '../src/models/moderation-log.model.js';
import { OrganizerApplication } from '../src/models/organizer-application.model.js';
import { generateToken } from '../src/utils/token.js';
import { EventService } from '../src/services/event.service.js';
import { BookingService } from '../src/services/booking.service.js';
import { UserService } from '../src/services/user.service.js';
import { MixerService } from '../src/services/mixer.service.js';
import { BlockService } from '../src/services/block.service.js';
import { AdminService } from '../src/services/admin.service.js';
import { StorageService } from '../src/services/storage.service.js';
import { NotificationService } from '../src/services/notification.service.js';
import { hardenBookingCheckInCodeIndex } from '../src/scripts/create-indexes.js';
import { BOOKING_STATUSES } from '../src/constants/booking.constants.js';
import { EVENT_STATUSES } from '../src/constants/event.constants.js';
import { MODERATION_ACTIONS } from '../src/constants/admin.constants.js';

function mockQueryChain(resolvedValue) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    then(resolve, reject) {
      return Promise.resolve(resolvedValue).then(resolve, reject);
    },
  };
  return chain;
}

describe('Phase 1 — Backend Foundation & Bug Fix Regressions', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const organizerId = new mongoose.Types.ObjectId().toString();
  const adminId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();
  const bookingId = new mongoose.Types.ObjectId().toString();

  let normalUser;
  let organizerUser;
  let adminUser;
  let userToken;
  let organizerToken;
  let adminToken;

  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue(null);

    normalUser = new User({
      _id: userId,
      fullName: 'Maya Patel',
      email: 'maya@example.com',
      password: 'hashed_password',
      dateOfBirth: new Date('1995-03-10'),
      gender: 'Female',
      connectionPreference: 'Both',
      city: 'Mumbai',
      bio: 'Trail runner and coffee enthusiast',
      interests: ['running', 'coffee'],
      role: 'user',
      isActive: true,
    });

    organizerUser = new User({
      _id: organizerId,
      fullName: 'Rohan Mehta',
      email: 'rohan@example.com',
      password: 'hashed_password',
      dateOfBirth: new Date('1991-08-22'),
      city: 'Mumbai',
      role: 'organizer',
      isActive: true,
    });

    adminUser = new User({
      _id: adminId,
      fullName: 'Admin User',
      email: 'admin@example.com',
      password: 'hashed_password',
      dateOfBirth: new Date('1988-01-01'),
      city: 'Mumbai',
      role: 'admin',
      isActive: true,
    });

    userToken = generateToken({ id: userId, email: normalUser.email, role: 'user' });
    organizerToken = generateToken({
      id: organizerId,
      email: organizerUser.email,
      role: 'organizer',
    });
    adminToken = generateToken({ id: adminId, email: adminUser.email, role: 'admin' });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('1. Event Approval Security', () => {
    const baseEventPayload = {
      title: 'Coastal Morning 5K',
      description: 'Friendly sunrise social 5K along the promenade.',
      category: 'Running',
      activityType: 'Road Running',
      location: { city: 'Mumbai', address: 'Marine Drive' },
      startDateTime: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
      endDateTime: new Date(Date.now() + 75 * 3600 * 1000).toISOString(),
      capacity: 30,
      price: 0,
    };

    it('rejects organizer POST /api/events with status="published"', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(organizerUser);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${organizerToken}`)
        .send({ ...baseEventPayload, status: 'published' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('enforces organizer publish restriction inside EventService.createEvent and updateEvent', async () => {
      await expect(
        EventService.createEvent(
          organizerId,
          { ...baseEventPayload, status: EVENT_STATUSES.PUBLISHED },
          organizerUser
        )
      ).rejects.toMatchObject({ statusCode: 403 });

      const findEventSpy = vi.spyOn(Event, 'findById');

      await expect(
        EventService.updateEvent(eventId, organizerUser, {
          status: EVENT_STATUSES.PUBLISHED,
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      expect(findEventSpy).not.toHaveBeenCalled();

      // Also verifies missing user context returns 403 cleanly instead of TypeError on toString()
      await expect(
        EventService.updateEvent(eventId, null, { title: 'Updated' })
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('rejects organizer PATCH /api/events/:eventId attempting status="published"', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(organizerUser);

      const res = await request(app)
        .patch(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${organizerToken}`)
        .send({ status: 'published' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('allows only admin approval to mark event $locals.adminApprovedPublish and publish', async () => {
      const pendingEvent = new Event({
        _id: eventId,
        ...baseEventPayload,
        status: EVENT_STATUSES.PENDING,
        organizer: organizerId,
      });
      pendingEvent.save = vi.fn().mockResolvedValue(pendingEvent);
      pendingEvent.populate = vi.fn().mockResolvedValue(pendingEvent);

      vi.spyOn(Event, 'findById').mockResolvedValue(pendingEvent);
      vi.spyOn(ModerationLog, 'create').mockResolvedValue({});

      const approved = await AdminService.moderateEvent(eventId, adminId, {
        targetStatus: EVENT_STATUSES.PUBLISHED,
        actionType: MODERATION_ACTIONS.APPROVE_EVENT,
        reason: 'Verified venue and host.',
      });

      expect(approved.status).toBe(EVENT_STATUSES.PUBLISHED);
      expect(pendingEvent.$locals.adminApprovedPublish).toBe(true);
      expect(pendingEvent.save).toHaveBeenCalledTimes(1);
      expect(pendingEvent.populate).toHaveBeenCalledTimes(1);
    });
  });

  describe('2. Booking Capacity Integrity on Account Deletion', () => {
    it('atomically cancels confirmed future bookings and decrements capacity once', async () => {
      const futureEventId = new mongoose.Types.ObjectId().toString();
      const alreadyCancelledConcurrentlyId = new mongoose.Types.ObjectId().toString();
      const mockAccount = {
        _id: userId,
        email: 'maya@example.com',
        isActive: true,
        deletedAt: null,
        privacy: { profileVisibility: 'public', showCity: true, showInterests: true, allowDiscovery: true },
        comparePassword: vi.fn().mockResolvedValue(true),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(mockAccount),
      });

      vi.spyOn(Booking, 'find').mockReturnValue(
        mockQueryChain([
          { _id: bookingId, event: futureEventId },
          { _id: alreadyCancelledConcurrentlyId, event: futureEventId },
        ])
      );

      // First booking transitions confirmed -> cancelled; second returns null (concurrently cancelled)
      const findOneAndUpdateBookingSpy = vi
        .spyOn(Booking, 'findOneAndUpdate')
        .mockResolvedValueOnce({ _id: bookingId, status: BOOKING_STATUSES.CANCELLED })
        .mockResolvedValueOnce(null);

      const decEventSpy = vi
        .spyOn(Event, 'findOneAndUpdate')
        .mockResolvedValue({ _id: futureEventId, bookedCount: 4 });

      const res = await UserService.deleteAccount(userId, 'SecurePass123!', 'DELETE');

      expect(res.deleted).toBe(true);
      expect(findOneAndUpdateBookingSpy).toHaveBeenCalledTimes(2);
      // Capacity decremented ONLY once despite two rows, preventing double decrement
      expect(decEventSpy).toHaveBeenCalledTimes(1);
      expect(decEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: futureEventId,
          bookedCount: { $gt: 0 },
          status: { $ne: EVENT_STATUSES.CANCELLED },
        }),
        { $inc: { bookedCount: -1 } }
      );
    });
  });

  describe('3. Booking Cancellation Rules', () => {
    it('rejects cancelling a checked-in booking with HTTP 400', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);
      vi.spyOn(Booking, 'findById').mockResolvedValue({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      });
      vi.spyOn(Event, 'findById').mockResolvedValue({
        _id: eventId,
        title: 'Run Club',
        startDateTime: new Date(Date.now() + 86400000),
        status: EVENT_STATUSES.PUBLISHED,
      });

      const res = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot cancel a booking after successful check-in/i);
    });

    it('rejects cancelling a booking after the event has started with HTTP 400', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);
      vi.spyOn(Booking, 'findById').mockResolvedValue({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: false,
      });
      vi.spyOn(Event, 'findById').mockResolvedValue({
        _id: eventId,
        title: 'Run Club',
        startDateTime: new Date(Date.now() - 3600000), // already started 1 hour ago
        status: EVENT_STATUSES.PUBLISHED,
      });

      const res = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/after the event has started or ended/i);
    });
  });

  describe('4. Partial Privacy Updates & Mixer Discovery Enforcement', () => {
    it('updates single privacy flag with dot-notation without overwriting sibling settings', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);
      const updateSpy = vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue(normalUser);

      const res = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ privacy: { showCity: false } });

      expect(res.status).toBe(200);
      const [, updatePayload] = updateSpy.mock.calls[0];
      expect(updatePayload.$set['privacy.showCity']).toBe(false);
      expect(updatePayload.$set).not.toHaveProperty('privacy');
      expect(updatePayload.$set).not.toHaveProperty('privacy.allowDiscovery');
      expect(updatePayload.$set).not.toHaveProperty('privacy.showInterests');
    });

    it('excludes users with allowDiscovery=false and blocked users from mixer attendees', async () => {
      const hiddenUserId = new mongoose.Types.ObjectId().toString();
      const visibleUserId = new mongoose.Types.ObjectId().toString();
      const blockedUserId = new mongoose.Types.ObjectId().toString();

      const endedEvent = {
        _id: eventId,
        title: 'Pottery Evening',
        status: EVENT_STATUSES.COMPLETED,
        startDateTime: new Date(Date.now() - 5 * 3600 * 1000),
        endDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      };

      vi.spyOn(Event, 'findById').mockReturnValue(mockQueryChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockResolvedValue({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      });
      vi.spyOn(Booking, 'countDocuments').mockResolvedValue(2);
      vi.spyOn(MixerTag, 'find').mockReturnValue(mockQueryChain([]));
      vi.spyOn(BlockService, 'getBlockedRelationshipUserIds').mockResolvedValue([blockedUserId]);

      const findBookingsSpy = vi.spyOn(Booking, 'find').mockReturnValue(
        mockQueryChain([
          {
            user: {
              _id: hiddenUserId,
              fullName: 'Hidden User',
              city: 'Mumbai',
              bio: 'Prefers not to appear',
              interests: ['art'],
              isActive: true,
              deletedAt: null,
              privacy: { allowDiscovery: false, showCity: true, showInterests: true },
            },
          },
          {
            user: {
              _id: visibleUserId,
              fullName: 'Visible User',
              city: 'Mumbai',
              bio: 'Happy to connect',
              interests: ['cooking'],
              isActive: true,
              deletedAt: null,
              privacy: { allowDiscovery: true, showCity: false, showInterests: true },
            },
          },
        ])
      );

      const { attendees } = await MixerService.getEligibleAttendees(eventId, userId);

      expect(BlockService.getBlockedRelationshipUserIds).toHaveBeenCalledWith(userId);
      // Verify query excluded current user and blocked user IDs
      expect(findBookingsSpy).toHaveBeenCalledWith({
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
        user: { $nin: [userId, blockedUserId] },
      });
      // Hidden user excluded due to allowDiscovery: false; visible user included with showCity masked
      expect(attendees).toHaveLength(1);
      expect(attendees[0]._id).toBe(visibleUserId);
      expect(attendees[0].fullName).toBe('Visible User');
      expect(attendees[0].city).toBeUndefined();
      expect(attendees[0].interests).toEqual(['cooking']);
    });
  });

  describe('5. Profile Validation & External Storage Upload', () => {
    it('rejects unsupported interests and invalid connectionPreference or gender values', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);

      const badInterestRes = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ interests: ['running', 'not_a_supported_hobby_xyz'] });
      expect(badInterestRes.status).toBe(400);

      const badPrefRes = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ connectionPreference: 'Networking' });
      expect(badPrefRes.status).toBe(400);

      const badGenderRes = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ gender: 'InvalidOption' });
      expect(badGenderRes.status).toBe(400);
    });

    it('accepts valid gender, connectionPreference, and supported interests on PATCH /api/users/profile', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);
      const updatedDoc = new User({
        ...normalUser.toObject(),
        gender: 'Prefer not to say',
        connectionPreference: 'Dating',
        interests: ['bouldering', 'coffee'],
      });
      vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue(updatedDoc);

      const res = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          gender: 'Prefer not to say',
          connectionPreference: 'Dating',
          interests: ['Bouldering', 'Coffee'],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.profile.connectionPreference).toBe('Dating');
      expect(res.body.data.profile.gender).toBe('Prefer not to say');
    });

    it('validates binary image magic bytes and rejects disguised files on POST /api/users/profile/photo', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);

      const disguisedRes = await request(app)
        .post('/api/users/profile/photo')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('photo', Buffer.from('<script>alert(1)</script>'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        });

      expect(disguisedRes.status).toBe(400);
      expect(disguisedRes.body.message).toMatch(/invalid or corrupted image/i);
    });

    it('returns 503 when Cloudinary credentials are not configured', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);

      const prevName = env.CLOUDINARY_CLOUD_NAME;
      const prevKey = env.CLOUDINARY_API_KEY;
      const prevSecret = env.CLOUDINARY_API_SECRET;
      env.CLOUDINARY_CLOUD_NAME = '';
      env.CLOUDINARY_API_KEY = '';
      env.CLOUDINARY_API_SECRET = '';

      try {
        const pngMagicBytes = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        ]);
        const res = await request(app)
          .post('/api/users/profile/photo')
          .set('Authorization', `Bearer ${userToken}`)
          .attach('photo', pngMagicBytes, {
            filename: 'avatar.png',
            contentType: 'image/png',
          });

        expect(res.status).toBe(503);
        expect(res.body.message).toMatch(/not configured/i);
      } finally {
        env.CLOUDINARY_CLOUD_NAME = prevName;
        env.CLOUDINARY_API_KEY = prevKey;
        env.CLOUDINARY_API_SECRET = prevSecret;
      }
    });

    it('uploads valid PNG image to Cloudinary REST API and stores only secure URL', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(normalUser);
      const cloudinaryUrl = 'https://res.cloudinary.com/demo/image/upload/v1/hobby-dating/profiles/avatar.png';

      const prevName = env.CLOUDINARY_CLOUD_NAME;
      const prevKey = env.CLOUDINARY_API_KEY;
      const prevSecret = env.CLOUDINARY_API_SECRET;
      env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
      env.CLOUDINARY_API_KEY = 'demo-key';
      env.CLOUDINARY_API_SECRET = 'demo-secret';

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          secure_url: cloudinaryUrl,
          public_id: 'hobby-dating/profiles/avatar',
        }),
      });

      const updatedDoc = new User({
        ...normalUser.toObject(),
        profilePicture: cloudinaryUrl,
      });
      const updateSpy = vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue(updatedDoc);

      try {
        const pngBytes = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        ]);
        const res = await request(app)
          .post('/api/users/profile/photo')
          .set('Authorization', `Bearer ${userToken}`)
          .attach('photo', pngBytes, {
            filename: 'avatar.png',
            contentType: 'image/png',
          });

        expect(res.status).toBe(200);
        expect(res.body.data.profile.profilePicture).toBe(cloudinaryUrl);
        expect(updateSpy).toHaveBeenCalledTimes(1);
        const [updatedUserId, updatePayload, updateOptions] = updateSpy.mock.calls[0];
        expect(updatedUserId.toString()).toBe(userId);
        expect(updatePayload).toEqual({ $set: { profilePicture: cloudinaryUrl } });
        expect(updateOptions).toEqual({ new: true, runValidators: true });
      } finally {
        env.CLOUDINARY_CLOUD_NAME = prevName;
        env.CLOUDINARY_API_KEY = prevKey;
        env.CLOUDINARY_API_SECRET = prevSecret;
      }
    });

    it('exposes upload helper failure cleanly on upstream storage error (502)', async () => {
      const prevName = env.CLOUDINARY_CLOUD_NAME;
      const prevKey = env.CLOUDINARY_API_KEY;
      const prevSecret = env.CLOUDINARY_API_SECRET;
      env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
      env.CLOUDINARY_API_KEY = 'demo-key';
      env.CLOUDINARY_API_SECRET = 'demo-secret';

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { message: 'Invalid signature' } }),
      });

      try {
        const pngBytes = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        ]);
        await expect(
          StorageService.uploadProfileImage(
            { buffer: pngBytes, mimetype: 'image/png', originalname: 'a.png' },
            userId
          )
        ).rejects.toMatchObject({ statusCode: 502 });
      } finally {
        env.CLOUDINARY_CLOUD_NAME = prevName;
        env.CLOUDINARY_API_KEY = prevKey;
        env.CLOUDINARY_API_SECRET = prevSecret;
      }
    });
  });

  describe('6. QR Schema Hardening (checkInCode)', () => {
    it('defines unique uniq_booking_checkInCode index on Booking schema', () => {
      const schemaIndexes = Booking.schema.indexes();
      const qrIdx = schemaIndexes.find(
        ([fields, opts]) => fields.checkInCode === 1 && opts?.unique === true
      );
      expect(qrIdx).toBeDefined();
      expect(qrIdx[1].name).toBe('uniq_booking_checkInCode');
    });

    it('retries duplicate checkInCode collisions and rolls back capacity if collisions exhaust retries', async () => {
      const futureEvent = new Event({
        _id: eventId,
        title: 'Climb Night',
        description: 'Evening bouldering meetup.',
        category: 'Climbing',
        location: { city: 'Mumbai', address: 'Bandra Gym' },
        startDateTime: new Date(Date.now() + 48 * 3600 * 1000),
        endDateTime: new Date(Date.now() + 50 * 3600 * 1000),
        capacity: 15,
        bookedCount: 1,
        status: EVENT_STATUSES.PUBLISHED,
        organizer: organizerId,
      });

      vi.spyOn(Event, 'findById').mockResolvedValue(futureEvent);
      vi.spyOn(Booking, 'findOne').mockResolvedValue(null);
      vi.spyOn(Event, 'findOneAndUpdate').mockResolvedValue({ ...futureEvent.toObject(), bookedCount: 2 });
      const rollbackSpy = vi.spyOn(Event, 'findByIdAndUpdate').mockResolvedValue(futureEvent);

      const codeDupError = Object.assign(new Error('E11000 duplicate key error checkInCode'), {
        code: 11000,
        keyPattern: { checkInCode: 1 },
      });

      const createSpy = vi.spyOn(Booking, 'create').mockRejectedValue(codeDupError);

      await expect(BookingService.createBooking(userId, eventId)).rejects.toMatchObject({
        statusCode: 409,
        message: 'Duplicate check-in code conflict. Please try booking again.',
      });

      expect(createSpy).toHaveBeenCalledTimes(3);
      expect(rollbackSpy).toHaveBeenCalledWith(eventId, { $inc: { bookedCount: -1 } });
    });

    it('hardenBookingCheckInCodeIndex inspects existing indexes before migrating and dropping legacy index', async () => {
      const indexesSpy = vi.fn().mockResolvedValue([
        { name: '_id_' },
        { name: 'checkInCode_1', unique: false },
      ]);
      const createIndexSpy = vi.fn().mockResolvedValue('uniq_booking_checkInCode');
      const dropIndexSpy = vi.fn().mockResolvedValue({});

      vi.spyOn(Booking, 'collection', 'get').mockReturnValue({
        indexes: indexesSpy,
        createIndex: createIndexSpy,
        dropIndex: dropIndexSpy,
      });
      vi.spyOn(Booking, 'find').mockReturnValue(mockQueryChain([]));
      vi.spyOn(Booking, 'aggregate').mockResolvedValue([
        { _id: 'DUPCODE1', ids: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()], count: 2 },
      ]);
      const updateOneSpy = vi.spyOn(Booking, 'updateOne').mockResolvedValue({ modifiedCount: 1 });

      const result = await hardenBookingCheckInCodeIndex();

      expect(indexesSpy).toHaveBeenCalledTimes(1);
      expect(updateOneSpy).toHaveBeenCalledTimes(1);
      expect(createIndexSpy).toHaveBeenCalledWith(
        { checkInCode: 1 },
        { name: 'uniq_booking_checkInCode', unique: true }
      );
      expect(dropIndexSpy).toHaveBeenCalledWith('checkInCode_1');
      expect(result.deduplicatedCount).toBe(1);
      expect(result.droppedLegacyIndex).toBe(true);
    });
  });

  describe('7. Admin API Cleanup', () => {
    it('returns applicationWorkflowAvailable: true and organizer approvalStatus in listOrganizers', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(adminUser);
      vi.spyOn(User, 'find').mockReturnValue(mockQueryChain([organizerUser]));
      vi.spyOn(User, 'countDocuments').mockResolvedValue(1);
      vi.spyOn(Event, 'aggregate').mockResolvedValue([
        { _id: organizerUser._id, totalEvents: 2, publishedEvents: 1, pendingEvents: 1 },
      ]);
      vi.spyOn(OrganizerApplication, 'find').mockReturnValue(
        mockQueryChain([
          {
            _id: new mongoose.Types.ObjectId(),
            user: organizerUser._id,
            status: 'approved',
            reviewedAt: new Date('2026-01-10T10:00:00Z'),
          },
        ])
      );

      const res = await request(app)
        .get('/api/admin/organizers')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.applicationWorkflowAvailable).toBe(true);
      expect(res.body.data.organizers[0].approvalStatus).toBe('approved');
    });

    it('includes organizerApplications summary in dashboard stats', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(adminUser);
      vi.spyOn(User, 'countDocuments').mockResolvedValue(5);
      vi.spyOn(Event, 'countDocuments').mockResolvedValue(3);
      vi.spyOn(Booking, 'countDocuments').mockResolvedValue(10);
      vi.spyOn(Report, 'countDocuments').mockResolvedValue(1);
      vi.spyOn(ModerationLog, 'find').mockReturnValue(mockQueryChain([]));
      vi.spyOn(OrganizerApplication, 'countDocuments').mockResolvedValue(4);

      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.stats.organizerApplications).toEqual({
        pending: 4,
        applicationWorkflowAvailable: true,
      });
    });
  });
});
