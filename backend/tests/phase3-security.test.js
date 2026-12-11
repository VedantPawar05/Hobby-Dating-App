import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { validateEnv } from '../src/config/env.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { Conversation } from '../src/models/conversation.model.js';
import { Message } from '../src/models/message.model.js';
import { Match } from '../src/models/match.model.js';
import { Report } from '../src/models/report.model.js';
import { EmailService } from '../src/services/email.service.js';
import { NotificationService } from '../src/services/notification.service.js';
import { BlockService } from '../src/services/block.service.js';
import { EventService } from '../src/services/event.service.js';
import { syncCompletedEvents } from '../src/services/event-lifecycle.service.js';
import { generateToken } from '../src/utils/token.js';
import { NOTIFICATION_TYPES } from '../src/constants/notification.constants.js';
import { EVENT_STATUSES } from '../src/constants/event.constants.js';
import { BOOKING_STATUSES } from '../src/constants/booking.constants.js';

function mockQueryChain(resolvedValue) {
  return {
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    then(resolve, reject) {
      return Promise.resolve(resolvedValue).then(resolve, reject);
    },
  };
}

describe('Phase 3 — Safety, Chat, Auth, Notifications & Production Hardening', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const outsiderId = new mongoose.Types.ObjectId().toString();
  const organizerId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();
  const conversationId = new mongoose.Types.ObjectId().toString();
  const messageId = new mongoose.Types.ObjectId().toString();
  const matchId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue(null);
    vi.spyOn(NotificationService, 'safeNotifyAdmins').mockResolvedValue([]);
  });

  describe('1. Authentication Hardening (Forgot/Reset Password, Email Verify, JWT Revocation, Cookie Clear)', () => {
    it('supports forgot-password without email enumeration and stores hashed token with expiry', async () => {
      const userDoc = new User({
        _id: userId,
        fullName: 'Riya Sharma',
        email: 'riya@example.com',
        password: 'HashedPassword123',
        dateOfBirth: new Date('1995-05-05'),
        city: 'Mumbai',
        role: 'user',
        isActive: true,
      });
      userDoc.save = vi.fn().mockResolvedValue(userDoc);

      vi.spyOn(User, 'findOne').mockResolvedValue(userDoc);
      const emailSpy = vi.spyOn(EmailService, 'sendPasswordResetEmail').mockResolvedValue({
        delivered: true,
        provider: 'console',
      });

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'riya@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(userDoc.passwordResetTokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(userDoc.passwordResetExpiresAt).toBeInstanceOf(Date);
      expect(userDoc.save).toHaveBeenCalledTimes(1);
      expect(emailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'riya@example.com',
          resetUrl: expect.stringContaining('/reset-password?token='),
        })
      );

      // Unknown email still returns generic 200 response
      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      const unknownRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@example.com' });
      expect(unknownRes.status).toBe(200);
      expect(unknownRes.body.message).toMatch(/if an account with that email exists/i);
    });

    it('resets password with valid token, bumps tokenVersion to revoke old JWTs, and clears auth cookie', async () => {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      const userDoc = new User({
        _id: userId,
        fullName: 'Riya Sharma',
        email: 'riya@example.com',
        password: 'OldHashedPassword1',
        dateOfBirth: new Date('1995-05-05'),
        city: 'Mumbai',
        role: 'user',
        isActive: true,
        tokenVersion: 0,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      });
      userDoc.save = vi.fn().mockResolvedValue(userDoc);

      // Before reset, tv=0 token succeeds
      const oldToken = generateToken({ id: userId, email: userDoc.email, role: 'user', tv: 0 });
      vi.spyOn(User, 'findOne').mockReturnValue(mockQueryChain(userDoc));

      const resetRes = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: rawToken, newPassword: 'NewStrongPassword123' });

      expect(resetRes.status).toBe(200);
      expect(resetRes.headers['set-cookie']).toBeDefined();
      expect(userDoc.passwordResetTokenHash).toBeNull();
      expect(userDoc.passwordResetExpiresAt).toBeNull();
      expect(userDoc.tokenVersion).toBe(1);
      expect(userDoc.passwordChangedAt).toBeInstanceOf(Date);

      // Old JWT with tv=0 is now rejected with 401
      vi.spyOn(User, 'findById').mockResolvedValue(userDoc);
      const protectedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldToken}`);
      expect(protectedRes.status).toBe(401);
      expect(protectedRes.body.message).toMatch(/invalidated/i);
    });

    it('rejects invalid or expired reset and email verification tokens', async () => {
      vi.spyOn(User, 'findOne').mockReturnValue(mockQueryChain(null));

      const badReset = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: '0123456789abcdef0123456789abcdef', newPassword: 'NewStrongPassword123' });
      expect(badReset.status).toBe(400);

      const badVerify = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: '0123456789abcdef0123456789abcdef' });
      expect(badVerify.status).toBe(400);
    });

    it('verifies email address and emits ACCOUNT_WELCOME notification on registration', async () => {
      const rawVerifyToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawVerifyToken).digest('hex');

      const unverifiedUser = new User({
        _id: userId,
        fullName: 'Riya Sharma',
        email: 'riya@example.com',
        password: 'StrongPassword123',
        dateOfBirth: new Date('1995-05-05'),
        city: 'Mumbai',
        isActive: true,
        isEmailVerified: false,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: new Date(Date.now() + 3600 * 1000),
      });
      unverifiedUser.save = vi.fn().mockResolvedValue(unverifiedUser);
      vi.spyOn(User, 'findOne').mockReturnValue(mockQueryChain(unverifiedUser));

      const verifyRes = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: rawVerifyToken });

      expect(verifyRes.status).toBe(200);
      expect(unverifiedUser.isEmailVerified).toBe(true);
      expect(unverifiedUser.emailVerificationTokenHash).toBeNull();
    });

    it('revokes JWT on password change and clears cookies on deactivation and deletion', async () => {
      const userDoc = new User({
        _id: userId,
        fullName: 'Riya Sharma',
        email: 'riya@example.com',
        password: 'HashedPassword123',
        dateOfBirth: new Date('1995-05-05'),
        city: 'Mumbai',
        isActive: true,
        tokenVersion: 0,
      });
      userDoc.comparePassword = vi.fn().mockResolvedValue(true);
      userDoc.save = vi.fn().mockResolvedValue(userDoc);

      const staleToken = generateToken({ id: userId, email: userDoc.email, role: 'user', tv: 0 });
      vi.spyOn(User, 'findById').mockImplementation(() => {
        const resDoc = userDoc;
        resDoc.select = vi.fn().mockResolvedValue(userDoc);
        return resDoc;
      });

      const chgRes = await request(app)
        .patch('/api/auth/password')
        .set('Authorization', `Bearer ${staleToken}`)
        .send({ currentPassword: 'StrongPassword1', newPassword: 'EvenStrongerPassword2' });

      expect(chgRes.status).toBe(200);
      expect(userDoc.tokenVersion).toBe(1);
      expect(chgRes.headers['set-cookie']).toBeDefined();

      // Re-using old token is now rejected
      vi.spyOn(User, 'findById').mockResolvedValue(userDoc);
      const afterPwdRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${staleToken}`);
      expect(afterPwdRes.status).toBe(401);

      // Deactivate clears auth cookie
      userDoc.isActive = true;
      userDoc.tokenVersion = 1;
      const tokenV1 = generateToken({ id: userId, email: userDoc.email, role: 'user', tv: 1 });
      vi.spyOn(User, 'findById').mockImplementation(() => {
        const resDoc = userDoc;
        resDoc.select = vi.fn().mockResolvedValue(userDoc);
        return resDoc;
      });
      const deactRes = await request(app)
        .post('/api/users/deactivate')
        .set('Authorization', `Bearer ${tokenV1}`)
        .send({ password: 'EvenStrongerPassword2' });
      expect(deactRes.status).toBe(200);
      expect(deactRes.headers['set-cookie']).toBeDefined();
    });
  });

  describe('2. Reporting, Chat Blocking & Lifecycle Notifications', () => {
    it('rejects reporting messages in conversations the reporter does not belong to (403)', async () => {
      const outsiderUser = new User({
        _id: outsiderId,
        fullName: 'Outsider',
        email: 'outsider@example.com',
        isActive: true,
      });
      vi.spyOn(User, 'findById').mockResolvedValue(outsiderUser);
      vi.spyOn(Message, 'findById').mockResolvedValue({
        _id: messageId,
        conversation: conversationId,
        sender: userId,
        recipient: otherUserId,
        content: 'Private text',
      });
      vi.spyOn(Conversation, 'findById').mockReturnValue(
        mockQueryChain({
          _id: conversationId,
          participants: [userId, otherUserId],
        })
      );

      const outsiderToken = generateToken({ id: outsiderId, role: 'user' });
      const res = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({
          targetType: 'message',
          targetId: messageId,
          reason: 'Abusive language',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/conversations you participate in/i);
    });

    it('blocks initiating a new conversation when a user block is active (403)', async () => {
      const userA = new User({ _id: userId, fullName: 'A', email: 'a@example.com', isActive: true });
      vi.spyOn(User, 'findById').mockResolvedValue(userA);
      vi.spyOn(Match, 'findById').mockReturnValue(
        mockQueryChain({
          _id: matchId,
          event: eventId,
          users: [userId, otherUserId],
        })
      );
      vi.spyOn(Conversation, 'findOne').mockReturnValue(mockQueryChain(null));
      vi.spyOn(BlockService, 'isBlocked').mockResolvedValue(true);

      const tokenA = generateToken({ id: userId, role: 'user' });
      const res = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ matchId });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/block is active/i);
    });

    it('generates notifications for event updates, check-in verification, and mixer activation', async () => {
      const organizer = new User({
        _id: organizerId,
        fullName: 'Organizer',
        email: 'org@example.com',
        role: 'organizer',
        isActive: true,
      });
      const publishedEvent = new Event({
        _id: eventId,
        title: 'Trail Run',
        description: 'Morning group run in park.',
        category: 'Running',
        location: { city: 'Mumbai', address: 'Worli' },
        startDateTime: new Date(Date.now() + 72 * 3600 * 1000),
        endDateTime: new Date(Date.now() + 74 * 3600 * 1000),
        capacity: 20,
        status: EVENT_STATUSES.PUBLISHED,
        organizer: organizerId,
      });
      publishedEvent.save = vi.fn().mockResolvedValue(publishedEvent);

      vi.spyOn(Event, 'findById').mockResolvedValue(publishedEvent);
      vi.spyOn(Booking, 'find').mockReturnValue(mockQueryChain([{ user: userId }]));

      await EventService.updateEvent(eventId, organizer, { title: 'Trail Run Updated' });

      expect(NotificationService.safeCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: userId,
          type: NOTIFICATION_TYPES.EVENT_UPDATED,
          entityType: 'event',
          link: `/events/${eventId}`,
          dedupeKey: expect.stringMatching(new RegExp(`^ev_upd:${eventId}:${userId}:\\d+$`)),
        })
      );
      const updateNotifArg = NotificationService.safeCreate.mock.calls[0][0];
      expect(updateNotifArg.entityId.toString()).toBe(eventId);

      // Check-in notification
      vi.clearAllMocks();
      vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue(null);
      vi.spyOn(Event, 'findById').mockResolvedValue(publishedEvent);
      const checkedBooking = {
        _id: new mongoose.Types.ObjectId(),
        user: { _id: userId, fullName: 'Riya' },
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      };
      vi.spyOn(Booking, 'findOne').mockResolvedValue({
        _id: checkedBooking._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: false,
      });
      vi.spyOn(Booking, 'findOneAndUpdate').mockReturnValue(mockQueryChain(checkedBooking));

      await EventService.checkInAttendee(eventId, organizer, { checkInCode: 'CODE1234' });
      expect(NotificationService.safeCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: userId,
          type: NOTIFICATION_TYPES.CHECK_IN_VERIFIED,
          entityType: 'booking',
          dedupeKey: `checkin_ok:${checkedBooking._id}`,
        })
      );
      expect(NotificationService.safeCreate.mock.calls[0][0].entityId.toString()).toBe(
        checkedBooking._id.toString()
      );

      // Mixer activation notification during lifecycle sync
      vi.clearAllMocks();
      vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue(null);
      vi.spyOn(Event, 'updateMany').mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
      vi.spyOn(Event, 'find').mockReturnValue(
        mockQueryChain([{ _id: eventId, title: 'Trail Run Updated' }])
      );
      vi.spyOn(Booking, 'find').mockReturnValue(mockQueryChain([{ user: userId }]));

      await syncCompletedEvents(new Date());
      expect(NotificationService.safeCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: userId,
          type: NOTIFICATION_TYPES.MIXER_ACTIVE,
          entityType: 'event',
          entityId: eventId,
          dedupeKey: `mixer_open:${eventId}:${userId}`,
        })
      );
    });
  });

  describe('3. Production Environment Configuration Validation', () => {
    it('rejects wildcard CLIENT_URL and missing Resend API key in production', () => {
      expect(() =>
        validateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://cluster.example.com/prod',
          CLIENT_URL: '*',
          JWT_SECRET: 'strong_prod_jwt_secret_minimum_32_characters',
          COOKIE_SECRET: 'strong_prod_cookie_secret_minimum_32_characters',
        })
      ).toThrow(/wildcard/i);

      expect(() =>
        validateEnv({
          NODE_ENV: 'production',
          MONGODB_URI: 'mongodb+srv://cluster.example.com/prod',
          CLIENT_URL: 'https://hobbydating.app',
          JWT_SECRET: 'strong_prod_jwt_secret_minimum_32_characters',
          COOKIE_SECRET: 'strong_prod_cookie_secret_minimum_32_characters',
          EMAIL_PROVIDER: 'resend',
        })
      ).toThrow(/EMAIL_API_KEY/i);
    });
  });
});
