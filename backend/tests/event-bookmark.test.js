import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { EventBookmark } from '../src/models/event-bookmark.model.js';
import { generateToken } from '../src/utils/token.js';

describe('Event Bookmarking API (/api/events/saved & /:eventId/bookmark)', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();

  const memberUser = new User({
    _id: userId,
    fullName: 'Rohan Member',
    email: 'rohan@example.com',
    role: 'user',
    isActive: true,
    city: 'Bengaluru',
  });

  const userToken = generateToken({ id: userId, role: 'user' });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('requires authentication for saved events and bookmark mutations', async () => {
    const savedRes = await request(app).get('/api/events/saved');
    expect(savedRes.status).toBe(401);

    const postRes = await request(app).post(`/api/events/${eventId}/bookmark`);
    expect(postRes.status).toBe(401);

    const delRes = await request(app).delete(`/api/events/${eventId}/bookmark`);
    expect(delRes.status).toBe(401);
  });

  it('rejects bookmarking non-existent (404) or unpublished (400) events', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);

    vi.spyOn(Event, 'findById').mockResolvedValueOnce(null);
    const notFoundRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundRes.status).toBe(404);

    vi.spyOn(Event, 'findById').mockResolvedValueOnce({
      _id: eventId,
      status: 'pending',
    });
    const pendingRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(pendingRes.status).toBe(400);
  });

  it('creates a bookmark (201), prevents duplicates idempotently (200), and deletes cleanly', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
    vi.spyOn(Event, 'findById').mockResolvedValue({
      _id: eventId,
      title: 'Cubbon Park Run',
      status: 'published',
    });

    const bookmarkDoc = {
      _id: new mongoose.Types.ObjectId().toString(),
      user: userId,
      event: eventId,
    };

    vi.spyOn(EventBookmark, 'findOne').mockResolvedValueOnce(null);
    const createSpy = vi.spyOn(EventBookmark, 'create').mockResolvedValueOnce(bookmarkDoc);

    const createRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.bookmarked).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(1);

    vi.spyOn(EventBookmark, 'findOne').mockResolvedValueOnce(bookmarkDoc);
    const dupRes = await request(app)
      .post(`/api/events/${eventId}/bookmark`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.bookmarked).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(1);

    vi.spyOn(EventBookmark, 'findOneAndDelete').mockResolvedValueOnce(bookmarkDoc);
    const delRes = await request(app)
      .delete(`/api/events/${eventId}/bookmark`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.bookmarked).toBe(false);
  });

  it('returns saved events with graceful availabilityStatus for available, expired, unavailable, and removed events', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);

    const now = Date.now();
    const mockRecords = [
      {
        _id: 'b1',
        createdAt: new Date(),
        event: {
          _id: 'e1',
          title: 'Upcoming Run',
          status: 'published',
          endDateTime: new Date(now + 86400000),
        },
      },
      {
        _id: 'b2',
        createdAt: new Date(),
        event: {
          _id: 'e2',
          title: 'Past Run',
          status: 'published',
          endDateTime: new Date(now - 86400000),
        },
      },
      {
        _id: 'b3',
        createdAt: new Date(),
        event: {
          _id: 'e3',
          title: 'Cancelled Run',
          status: 'cancelled',
          endDateTime: new Date(now + 86400000),
        },
      },
      {
        _id: 'b4',
        createdAt: new Date(),
        event: null,
      },
    ];

    vi.spyOn(EventBookmark, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        populate: vi.fn().mockResolvedValue(mockRecords),
      }),
    });

    const res = await request(app)
      .get('/api/events/saved')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    const statuses = res.body.data.savedEvents.map((s) => s.availabilityStatus);
    expect(statuses).toEqual(['available', 'expired', 'unavailable', 'removed']);
  });
});
