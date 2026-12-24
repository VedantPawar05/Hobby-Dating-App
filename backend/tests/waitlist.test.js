import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { WaitlistSubscription } from '../src/models/waitlist-subscription.model.js';
import { NotificationService } from '../src/services/notification.service.js';
import { WaitlistService } from '../src/services/waitlist.service.js';
import { generateToken } from '../src/utils/token.js';

describe('City & Activity Waitlist Notifications (/api/notifications/waitlist)', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const organizerId = new mongoose.Types.ObjectId().toString();

  const memberUser = new User({
    _id: userId,
    fullName: 'Asha Member',
    email: 'asha@example.com',
    role: 'user',
    isActive: true,
    city: 'Bengaluru',
  });

  const userToken = generateToken({ id: userId, role: 'user' });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('requires authentication to list or subscribe to waitlist alerts', async () => {
    const getRes = await request(app).get('/api/notifications/waitlist');
    expect(getRes.status).toBe(401);

    const postRes = await request(app).post('/api/notifications/waitlist').send({
      city: 'Bengaluru',
      categories: ['Running'],
      consent: true,
    });
    expect(postRes.status).toBe(401);
  });

  it('rejects invalid cities and missing consent with 400', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);

    const badCityRes = await request(app)
      .post('/api/notifications/waitlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        city: 'girish',
        categories: ['Running'],
        consent: true,
      });
    expect(badCityRes.status).toBe(400);

    const noConsentRes = await request(app)
      .post('/api/notifications/waitlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        city: 'Bengaluru',
        categories: ['Running'],
        consent: false,
      });
    expect(noConsentRes.status).toBe(400);
  });

  it('creates a canonical subscription (201) and prevents duplicate active subscriptions (409)', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
    vi.spyOn(WaitlistSubscription, 'findOne').mockResolvedValueOnce(null);

    const createdDoc = {
      _id: new mongoose.Types.ObjectId().toString(),
      user: userId,
      city: 'Bengaluru',
      categories: ['Running'],
      consentGiven: true,
      isActive: true,
    };
    vi.spyOn(WaitlistSubscription, 'create').mockResolvedValue(createdDoc);

    const okRes = await request(app)
      .post('/api/notifications/waitlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        city: 'bangalore',
        categories: ['Running', 'Running'],
        consent: true,
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.subscription.city).toBe('Bengaluru');

    vi.spyOn(WaitlistSubscription, 'findOne').mockResolvedValueOnce(createdDoc);
    const dupRes = await request(app)
      .post('/api/notifications/waitlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        city: 'Bengaluru',
        categories: ['Running'],
        consent: true,
      });

    expect(dupRes.status).toBe(409);
  });

  it('lists and deletes user waitlist subscriptions', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue(memberUser);
    const subId = new mongoose.Types.ObjectId().toString();
    const list = [
      {
        _id: subId,
        user: userId,
        city: 'Pune',
        categories: ['Badminton'],
        isActive: true,
      },
    ];
    vi.spyOn(WaitlistSubscription, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue(list),
    });

    const listRes = await request(app)
      .get('/api/notifications/waitlist')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.subscriptions).toHaveLength(1);

    vi.spyOn(WaitlistSubscription, 'findOneAndDelete').mockResolvedValue(list[0]);
    const delRes = await request(app)
      .delete(`/api/notifications/waitlist/${subId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.removed).toBe(true);
  });

  it('notifies matching subscribers when a published upcoming event matches city and category', async () => {
    const eventId = new mongoose.Types.ObjectId();
    vi.spyOn(WaitlistSubscription, 'find').mockResolvedValue([
      { user: userId, city: 'Bengaluru', categories: ['Running'], isActive: true, consentGiven: true },
      { user: organizerId, city: 'Bengaluru', categories: [], isActive: true, consentGiven: true },
    ]);
    const safeCreateSpy = vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue({ _id: 'n1' });

    const count = await WaitlistService.notifySubscribersForEvent({
      _id: eventId,
      title: 'Cubbon Park 5K',
      category: 'Running',
      status: 'published',
      organizer: organizerId,
      location: { city: 'Bengaluru' },
      startDateTime: new Date(Date.now() + 86400000),
    });

    expect(count).toBe(1);
    expect(safeCreateSpy).toHaveBeenCalledTimes(1);
    expect(safeCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: userId,
        type: 'waitlist_event_match',
        dedupeKey: `waitlist:${eventId}:${userId}`,
      })
    );
  });
});
