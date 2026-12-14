import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { Feedback } from '../src/models/feedback.model.js';
import { generateToken } from '../src/utils/token.js';

function mockSelectChain(resolvedValue) {
  return {
    select: vi.fn().mockResolvedValue(resolvedValue),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(resolvedValue).then(onFulfilled, onRejected),
  };
}

function mockListChain(resolvedValue) {
  return {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(resolvedValue).then(onFulfilled, onRejected),
  };
}

describe('Post-Meetup Feedback & Ratings API (/api/feedback & /api/admin/feedback)', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const nonAttendeeId = new mongoose.Types.ObjectId().toString();
  const adminId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();

  const memberUser = new User({
    _id: userId,
    fullName: 'Maya Attendee',
    email: 'maya@example.com',
    role: 'user',
    city: 'Pune',
    isActive: true,
  });

  const nonAttendeeUser = new User({
    _id: nonAttendeeId,
    fullName: 'Vikram NonAttendee',
    email: 'vikram@example.com',
    role: 'user',
    city: 'Pune',
    isActive: true,
  });

  const adminUser = new User({
    _id: adminId,
    fullName: 'VibeMeet Admin',
    email: 'admin@example.com',
    role: 'admin',
    city: 'Mumbai',
    isActive: true,
  });

  const memberToken = generateToken({ id: userId, email: memberUser.email, role: 'user' });
  const nonAttendeeToken = generateToken({
    id: nonAttendeeId,
    email: nonAttendeeUser.email,
    role: 'user',
  });
  const adminToken = generateToken({ id: adminId, email: adminUser.email, role: 'admin' });

  const endedEvent = {
    _id: eventId,
    title: 'Sunset Kayaking Club',
    status: 'published',
    startDateTime: new Date(Date.now() - 5 * 60 * 60 * 1000),
    endDateTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('POST /api/feedback/events/:eventId', () => {
    it('requires authentication', async () => {
      const res = await request(app).post(`/api/feedback/events/${eventId}`).send({ rating: 5 });
      expect(res.status).toBe(401);
    });

    it('rejects out-of-range ratings', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);

      const resHigh = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ rating: 6, comment: 'Too high' });
      expect(resHigh.status).toBe(400);

      const resLow = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ rating: 0 });
      expect(resLow.status).toBe(400);
    });

    it('blocks feedback before the meetup has ended', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
      vi.spyOn(Event, 'findById').mockReturnValue(
        mockSelectChain({
          ...endedEvent,
          startDateTime: new Date(Date.now() + 60 * 60 * 1000),
          endDateTime: new Date(Date.now() + 3 * 60 * 60 * 1000),
        })
      );

      const res = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ rating: 5 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/after the event has ended/i);
    });

    it('rejects users who did not check in to the meetup', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(nonAttendeeUser);
      vi.spyOn(Event, 'findById').mockReturnValue(mockSelectChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockReturnValue(
        mockSelectChain({ _id: new mongoose.Types.ObjectId(), status: 'confirmed', checkedIn: false })
      );

      const res = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${nonAttendeeToken}`)
        .send({ rating: 4, comment: 'I missed check-in' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/checked-in attendees/i);
    });

    it('creates feedback for a checked-in attendee after the event ends', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
      vi.spyOn(Event, 'findById').mockReturnValue(mockSelectChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockReturnValue(
        mockSelectChain({ _id: new mongoose.Types.ObjectId(), status: 'confirmed', checkedIn: true })
      );
      vi.spyOn(Feedback, 'findOne').mockReturnValue(mockSelectChain(null));

      const createdRecord = {
        _id: new mongoose.Types.ObjectId().toString(),
        user: userId,
        event: eventId,
        rating: 5,
        connectionHelpfulness: 4,
        comment: 'Warm community and super punctual host!',
        improvementSuggestion: 'Start warmups 5 minutes earlier',
        submittedAt: new Date(),
      };
      const createSpy = vi.spyOn(Feedback, 'create').mockResolvedValue(createdRecord);

      const res = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          rating: 5,
          connectionHelpfulness: 4,
          comment: '  Warm community and super punctual host!  ',
          improvementSuggestion: '  Start warmups 5 minutes earlier  ',
        });

      expect(res.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.anything(),
          event: eventId,
          rating: 5,
          connectionHelpfulness: 4,
          comment: 'Warm community and super punctual host!',
          improvementSuggestion: 'Start warmups 5 minutes earlier',
        })
      );
      expect(res.body.data.feedback.rating).toBe(5);
      expect(res.body.data.feedback.connectionHelpfulness).toBe(4);
      expect(res.body.data.feedback.improvementSuggestion).toBe('Start warmups 5 minutes earlier');
    });

    it('prevents duplicate feedback submissions for the same attendee and event', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
      vi.spyOn(Event, 'findById').mockReturnValue(mockSelectChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockReturnValue(
        mockSelectChain({ _id: new mongoose.Types.ObjectId(), status: 'confirmed', checkedIn: true })
      );
      vi.spyOn(Feedback, 'findOne').mockReturnValue(
        mockSelectChain({ _id: new mongoose.Types.ObjectId(), rating: 4 })
      );

      const res = await request(app)
        .post(`/api/feedback/events/${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ rating: 5 });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already submitted/i);
    });
  });

  describe('GET /api/feedback/events/:eventId/me', () => {
    it('returns eligible status for checked-in attendee without prior feedback', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
      vi.spyOn(Event, 'findById').mockReturnValue(mockSelectChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockReturnValue(
        mockSelectChain({ _id: new mongoose.Types.ObjectId(), status: 'confirmed', checkedIn: true })
      );
      vi.spyOn(Feedback, 'findOne').mockReturnValue(mockSelectChain(null));

      const res = await request(app)
        .get(`/api/feedback/events/${eventId}/me`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({
        hasEnded: true,
        attended: true,
        eligible: true,
        submitted: false,
        feedback: null,
      });
    });

    it('returns ineligible for users who did not attend', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(nonAttendeeUser);
      vi.spyOn(Event, 'findById').mockReturnValue(mockSelectChain(endedEvent));
      vi.spyOn(Booking, 'findOne').mockReturnValue(mockSelectChain(null));
      vi.spyOn(Feedback, 'findOne').mockReturnValue(mockSelectChain(null));

      const res = await request(app)
        .get(`/api/feedback/events/${eventId}/me`)
        .set('Authorization', `Bearer ${nonAttendeeToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.attended).toBe(false);
      expect(res.body.data.eligible).toBe(false);
    });
  });

  describe('GET /api/admin/feedback (Admin Authorization & Aggregation)', () => {
    it('blocks non-admin members from reading platform feedback', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(memberUser);

      const res = await request(app)
        .get(`/api/admin/feedback?eventId=${eventId}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(403);
    });

    it('allows admins to retrieve event feedback records and summary metrics', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(adminUser);

      const records = [
        {
          _id: new mongoose.Types.ObjectId().toString(),
          rating: 5,
          comment: 'Fantastic group energy',
          submittedAt: new Date(),
          user: { _id: userId, fullName: 'Maya Attendee', city: 'Pune' },
          event: { _id: eventId, title: 'Sunset Kayaking Club', category: 'outdoor' },
        },
      ];

      vi.spyOn(Feedback, 'find').mockReturnValue(mockListChain(records));
      vi.spyOn(Feedback, 'countDocuments').mockResolvedValue(1);
      vi.spyOn(Feedback, 'aggregate').mockResolvedValue([
        { _id: null, totalReviews: 1, averageRating: 4.5, averageHelpfulness: 4.2 },
      ]);

      const res = await request(app)
        .get(`/api/admin/feedback?eventId=${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.feedback).toHaveLength(1);
      expect(res.body.data.summary).toEqual({
        totalReviews: 1,
        averageRating: 4.5,
        averageHelpfulness: 4.2,
      });
    });
  });
});
