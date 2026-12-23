import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { CallbackRequest } from '../src/models/callback-request.model.js';

describe('Customer Support Callback API (/api/support/callbacks)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects invalid phone numbers, emails, and short messages with 400', async () => {
    const resBadPhone = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '123',
      message: 'Need help with a booking',
    });
    expect(resBadPhone.status).toBe(400);

    const resBadEmail = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'not-an-email',
      phone: '+91 9876543210',
      message: 'Need help with a booking',
    });
    expect(resBadEmail.status).toBe(400);

    const resShortMsg = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '+91 9876543210',
      message: 'Hi',
    });
    expect(resShortMsg.status).toBe(400);
  });

  it('rejects spam requests containing a filled honeypot website field', async () => {
    const createSpy = vi.spyOn(CallbackRequest, 'create');
    const res = await request(app).post('/api/support/callbacks').send({
      name: 'Bot Account',
      email: 'bot@example.com',
      phone: '+91 9876543210',
      message: 'Buy cheap links now',
      website: 'https://spam-bot.invalid',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/spam/i);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('blocks rapid duplicate callback requests within the cooldown window (429)', async () => {
    vi.spyOn(CallbackRequest, 'findOne').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      email: 'riya@example.com',
      createdAt: new Date(),
    });

    const res = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '+91 9876543210',
      preferredTime: 'evening',
      message: 'Checking on my ticket refund status',
    });

    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/already submitted/i);
  });

  it('creates a validated callback request and returns safe metadata without internal IP', async () => {
    vi.spyOn(CallbackRequest, 'findOne').mockResolvedValue(null);
    const createdDoc = {
      _id: new mongoose.Types.ObjectId().toString(),
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '+91 9876543210',
      preferredTime: 'morning',
      status: 'pending',
      createdAt: new Date(),
    };
    const createSpy = vi.spyOn(CallbackRequest, 'create').mockResolvedValue(createdDoc);

    const res = await request(app).post('/api/support/callbacks').send({
      name: '  Riya Patel  ',
      email: 'Riya@Example.com',
      phone: '+91 9876543210',
      preferredTime: 'morning',
      message: 'Question about organizer application review',
    });

    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Riya Patel',
        email: 'riya@example.com',
        phone: '+91 9876543210',
        preferredTime: 'morning',
      })
    );
    expect(res.body.data.callbackRequest).toEqual(
      expect.objectContaining({
        name: 'Riya Patel',
        status: 'pending',
      })
    );
    expect(res.body.data.callbackRequest.ipAddress).toBeUndefined();
  });

  it('enforces 10-digit Indian phone numbers, min 15-char message, and stores optional topic', async () => {
    const resInvalidPrefix = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '1234567890',
      message: 'Need assistance checking my booking QR ticket',
    });
    expect(resInvalidPrefix.status).toBe(400);

    const resShortMsg = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '9876543210',
      message: 'Too short',
    });
    expect(resShortMsg.status).toBe(400);

    vi.spyOn(CallbackRequest, 'findOne').mockResolvedValue(null);
    const createSpy = vi.spyOn(CallbackRequest, 'create').mockResolvedValue({
      _id: new mongoose.Types.ObjectId().toString(),
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '9876543210',
      preferredTime: 'evening',
      topic: 'Booking',
      status: 'pending',
      createdAt: new Date(),
    });

    const okRes = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      phone: '9876543210',
      preferredTime: 'evening',
      topic: 'Booking',
      message: 'Unable to find my QR ticket pass in My Hub',
    });
    expect(okRes.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({ topic: 'Booking' }));
    expect(okRes.body.data.callbackRequest.topic).toBe('Booking');
  });

  it('rejects incomplete emails like tester@gmail, dummy phone numbers, and non-Indian country codes', async () => {
    const resIncompleteEmail = await request(app).post('/api/support/callbacks').send({
      name: 'Riya Patel',
      email: 'tester@gmail',
      phone: '+91 9876543210',
      message: 'Need assistance checking my booking QR ticket',
    });
    expect(resIncompleteEmail.status).toBe(400);
    expect(resIncompleteEmail.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'email' })])
    );

    for (const badPhone of ['9999999999', '9000000000', '9898989898', '+1 9876543210', '987654321']) {
      const resBadPhone = await request(app).post('/api/support/callbacks').send({
        name: 'Riya Patel',
        email: 'riya@example.com',
        phone: badPhone,
        message: 'Need assistance checking my booking QR ticket',
      });
      expect(resBadPhone.status).toBe(400);
      expect(resBadPhone.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'phone' })])
      );
    }
  });
});
