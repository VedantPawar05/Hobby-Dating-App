import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { PaymentTransaction } from '../src/models/payment-transaction.model.js';
import { generateToken } from '../src/utils/token.js';
import { env } from '../src/config/env.js';
import { NotificationService } from '../src/services/notification.service.js';
import { BookingService } from '../src/services/booking.service.js';
import { EventService } from '../src/services/event.service.js';
import { BOOKING_STATUSES } from '../src/constants/booking.constants.js';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  BOOKING_PAYMENT_STATUSES,
  BOOKING_REFUND_STATUSES,
} from '../src/constants/payment.constants.js';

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

describe('Phase 2 — Dummy Payment Lifecycle & Security (Mocked Unit/API Tests)', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const organizerId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();
  const bookingId = new mongoose.Types.ObjectId().toString();
  const transactionId = new mongoose.Types.ObjectId().toString();

  const user = new User({
    _id: userId,
    fullName: 'Ananya Verma',
    email: 'ananya@example.com',
    dateOfBirth: new Date('1995-07-12'),
    city: 'Mumbai',
    role: 'user',
    isActive: true,
  });

  const otherUser = new User({
    _id: otherUserId,
    fullName: 'Vikram Rao',
    email: 'vikram@example.com',
    dateOfBirth: new Date('1993-02-14'),
    city: 'Mumbai',
    role: 'user',
    isActive: true,
  });

  const organizer = new User({
    _id: organizerId,
    fullName: 'Club Host',
    email: 'host@example.com',
    dateOfBirth: new Date('1990-01-01'),
    city: 'Mumbai',
    role: 'organizer',
    isActive: true,
  });

  const userToken = generateToken({ id: userId, email: user.email, role: 'user' });
  const otherUserToken = generateToken({ id: otherUserId, email: otherUser.email, role: 'user' });
  const organizerToken = generateToken({ id: organizerId, email: organizer.email, role: 'organizer' });

  const paidEvent = new Event({
    _id: eventId,
    title: 'Sunset Clay Pottery Social',
    description: 'Guided wheel-throwing workshop with social mixer.',
    category: 'Art',
    status: 'published',
    location: { city: 'Mumbai', address: 'Bandra Studio' },
    startDateTime: new Date(Date.now() + 72 * 3600 * 1000),
    endDateTime: new Date(Date.now() + 75 * 3600 * 1000),
    capacity: 15,
    bookedCount: 0,
    price: 999,
    organizer: organizerId,
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(NotificationService, 'safeCreate').mockResolvedValue(null);
  });

  describe('Paid Booking Initiation & Payment State Isolation', () => {
    it('creates a paid booking in pending_payment state with a dummy payment order', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);
      vi.spyOn(Booking, 'findOne').mockResolvedValue(null);
      vi.spyOn(Event, 'findOneAndUpdate').mockResolvedValue(
        new Event({ ...paidEvent.toObject(), bookedCount: 1 })
      );

      const pendingBooking = new Booking({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.PENDING_PAYMENT,
        paymentStatus: BOOKING_PAYMENT_STATUSES.PENDING,
        paymentProvider: PAYMENT_PROVIDERS.DUMMY,
        currency: 'INR',
      });

      vi.spyOn(Booking, 'create').mockResolvedValue(pendingBooking);
      vi.spyOn(Booking, 'findById').mockResolvedValue(pendingBooking);
      vi.spyOn(PaymentTransaction, 'findOne').mockResolvedValue(null);

      const createdTx = new PaymentTransaction({
        _id: transactionId,
        booking: bookingId,
        user: userId,
        event: eventId,
        provider: PAYMENT_PROVIDERS.DUMMY,
        isSimulated: true,
        amount: 999,
        currency: 'INR',
        status: PAYMENT_STATUSES.CREATED,
        providerOrderId: 'dummy_order_abc123',
      });
      vi.spyOn(PaymentTransaction, 'create').mockResolvedValue(createdTx);

      const linkedBooking = new Booking({
        ...pendingBooking.toObject(),
        paymentTransaction: transactionId,
      });
      vi.spyOn(Booking, 'findByIdAndUpdate').mockResolvedValue(linkedBooking);

      const res = await request(app)
        .post(`/api/bookings/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(201);
      expect(res.body.data.requiresPayment).toBe(true);
      expect(res.body.data.booking.status).toBe(BOOKING_STATUSES.PENDING_PAYMENT);
      expect(res.body.data.booking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.PENDING);
      expect(res.body.data.payment).toMatchObject({
        provider: PAYMENT_PROVIDERS.DUMMY,
        isSimulated: true,
        amount: 999,
        status: PAYMENT_STATUSES.CREATED,
      });
    });

    it('blocks QR ticket retrieval and check-in while booking is pending_payment', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      const pendingBooking = new Booking({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.PENDING_PAYMENT,
        paymentStatus: BOOKING_PAYMENT_STATUSES.PENDING,
      });

      vi.spyOn(Booking, 'findById').mockReturnValue(mockQueryChain(pendingBooking));

      const ticketRes = await request(app)
        .get(`/api/bookings/${bookingId}/ticket`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(ticketRes.status).toBe(400);
      expect(ticketRes.body.message).toMatch(/until payment is completed/i);

      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);
      vi.spyOn(Booking, 'findOne').mockResolvedValue(pendingBooking);

      await expect(
        EventService.checkInAttendee(eventId, organizer, { checkInCode: pendingBooking.checkInCode })
      ).rejects.toMatchObject({
        statusCode: 400,
        message: 'Only confirmed bookings (with completed payment if required) can be checked in',
      });
    });
  });

  describe('Dummy Payment Simulation Outcomes & Security', () => {
    const buildCreatedTx = () =>
      new PaymentTransaction({
        _id: transactionId,
        booking: bookingId,
        user: userId,
        event: eventId,
        provider: PAYMENT_PROVIDERS.DUMMY,
        isSimulated: true,
        amount: 999,
        currency: 'INR',
        status: PAYMENT_STATUSES.CREATED,
        providerOrderId: 'dummy_order_test1',
      });

    const buildPendingBooking = () =>
      new Booking({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.PENDING_PAYMENT,
        paymentStatus: BOOKING_PAYMENT_STATUSES.PENDING,
        paymentProvider: PAYMENT_PROVIDERS.DUMMY,
        paymentTransaction: transactionId,
      });

    it('rejects arbitrary spoofed frontend payload fields via strict validator', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);

      const spoofRes = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'success', amount: 1, status: 'confirmed', paid: true });

      expect(spoofRes.status).toBe(400);
      expect(spoofRes.body.success).toBe(false);
    });

    it('rejects processing another user payment transaction (403 Forbidden)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(otherUser);
      vi.spyOn(PaymentTransaction, 'findById').mockResolvedValue(buildCreatedTx());

      const res = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ outcome: 'success' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/your own payment transactions/i);
    });

    it('confirms paid booking ONLY after backend simulated payment succeeds', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      vi.spyOn(PaymentTransaction, 'findById').mockResolvedValue(buildCreatedTx());
      vi.spyOn(Booking, 'findById').mockResolvedValue(buildPendingBooking());
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);

      const succeededTx = new PaymentTransaction({
        ...buildCreatedTx().toObject(),
        status: PAYMENT_STATUSES.SUCCEEDED,
        providerPaymentId: 'dummy_pay_123456',
        paidAt: new Date(),
      });
      vi.spyOn(PaymentTransaction, 'findOneAndUpdate').mockResolvedValue(succeededTx);

      const confirmedBooking = new Booking({
        ...buildPendingBooking().toObject(),
        status: BOOKING_STATUSES.CONFIRMED,
        paymentStatus: BOOKING_PAYMENT_STATUSES.SUCCEEDED,
        amountPaid: 999,
        paymentReference: 'dummy_pay_123456',
      });
      vi.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(confirmedBooking);

      const res = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'success' });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.status).toBe(PAYMENT_STATUSES.SUCCEEDED);
      expect(res.body.data.booking.status).toBe(BOOKING_STATUSES.CONFIRMED);
      expect(res.body.data.booking.amountPaid).toBe(999);
      expect(NotificationService.safeCreate).toHaveBeenCalledTimes(2);
    });

    it('cancels pending booking and releases event capacity on simulated payment failure', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      vi.spyOn(PaymentTransaction, 'findById').mockResolvedValue(buildCreatedTx());
      vi.spyOn(Booking, 'findById').mockResolvedValue(buildPendingBooking());
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);

      const failedTx = new PaymentTransaction({
        ...buildCreatedTx().toObject(),
        status: PAYMENT_STATUSES.FAILED,
        failureReason: 'Simulated card declined',
      });
      vi.spyOn(PaymentTransaction, 'findOneAndUpdate').mockResolvedValue(failedTx);

      const cancelledBooking = new Booking({
        ...buildPendingBooking().toObject(),
        status: BOOKING_STATUSES.CANCELLED,
        paymentStatus: BOOKING_PAYMENT_STATUSES.FAILED,
        cancelledAt: new Date(),
      });
      vi.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(cancelledBooking);
      const releaseSpy = vi.spyOn(Event, 'findOneAndUpdate').mockResolvedValue(paidEvent);

      const res = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'failure', reason: 'Simulated card declined' });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.status).toBe(PAYMENT_STATUSES.FAILED);
      expect(res.body.data.booking.status).toBe(BOOKING_STATUSES.CANCELLED);
      expect(res.body.data.booking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.FAILED);
      expect(releaseSpy).toHaveBeenCalledWith(
        expect.objectContaining({ _id: expect.anything(), bookedCount: { $gt: 0 } }),
        { $inc: { bookedCount: -1 } }
      );
    });

    it('cancels pending booking and releases event capacity on simulated payment cancellation', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      vi.spyOn(PaymentTransaction, 'findById').mockResolvedValue(buildCreatedTx());
      vi.spyOn(Booking, 'findById').mockResolvedValue(buildPendingBooking());
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);

      const cancelledTx = new PaymentTransaction({
        ...buildCreatedTx().toObject(),
        status: PAYMENT_STATUSES.CANCELLED,
      });
      vi.spyOn(PaymentTransaction, 'findOneAndUpdate').mockResolvedValue(cancelledTx);

      const cancelledBooking = new Booking({
        ...buildPendingBooking().toObject(),
        status: BOOKING_STATUSES.CANCELLED,
        paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED,
      });
      vi.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(cancelledBooking);
      const releaseSpy = vi.spyOn(Event, 'findOneAndUpdate').mockResolvedValue(paidEvent);

      const res = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'cancel' });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.status).toBe(PAYMENT_STATUSES.CANCELLED);
      expect(res.body.data.booking.status).toBe(BOOKING_STATUSES.CANCELLED);
      expect(releaseSpy).toHaveBeenCalledTimes(1);
    });

    it('handles repeated payment success requests idempotently and blocks conflicting transitions (409)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      const alreadySucceededTx = new PaymentTransaction({
        ...buildCreatedTx().toObject(),
        status: PAYMENT_STATUSES.SUCCEEDED,
        providerPaymentId: 'dummy_pay_existing',
        paidAt: new Date(),
      });
      const confirmedBooking = new Booking({
        ...buildPendingBooking().toObject(),
        status: BOOKING_STATUSES.CONFIRMED,
        paymentStatus: BOOKING_PAYMENT_STATUSES.SUCCEEDED,
        amountPaid: 999,
      });

      vi.spyOn(PaymentTransaction, 'findById').mockResolvedValue(alreadySucceededTx);
      vi.spyOn(Booking, 'findById').mockResolvedValue(confirmedBooking);
      const createTxSpy = vi.spyOn(PaymentTransaction, 'findOneAndUpdate');

      // Repeated 'success' returns idempotently without double mutation
      const repeatSuccess = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'success' });

      expect(repeatSuccess.status).toBe(200);
      expect(repeatSuccess.body.data.idempotent).toBe(true);
      expect(createTxSpy).not.toHaveBeenCalled();

      // Conflicting 'failure' after success returns 409 Conflict
      const conflictRes = await request(app)
        .post(`/api/payments/${transactionId}/process`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ outcome: 'failure' });

      expect(conflictRes.status).toBe(409);
    });

    it('processes simulated refund when cancelling a confirmed paid booking before event start', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);

      const confirmedPaidBooking = new Booking({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: false,
        paymentStatus: BOOKING_PAYMENT_STATUSES.SUCCEEDED,
        amountPaid: 999,
        currency: 'INR',
        paymentReference: 'dummy_pay_123',
      });

      vi.spyOn(Booking, 'findById').mockResolvedValue(confirmedPaidBooking);
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);
      vi.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(
        new Booking({
          ...confirmedPaidBooking.toObject(),
          status: BOOKING_STATUSES.CANCELLED,
          cancelledAt: new Date(),
        })
      );
      vi.spyOn(Event, 'findByIdAndUpdate').mockResolvedValue(paidEvent);

      const succeededTx = new PaymentTransaction({
        _id: transactionId,
        booking: bookingId,
        user: userId,
        event: eventId,
        provider: PAYMENT_PROVIDERS.DUMMY,
        isSimulated: true,
        amount: 999,
        status: PAYMENT_STATUSES.SUCCEEDED,
        providerOrderId: 'dummy_order_1',
        providerPaymentId: 'dummy_pay_123',
      });
      vi.spyOn(PaymentTransaction, 'findOne').mockResolvedValue(succeededTx);

      const refundedTx = new PaymentTransaction({
        ...succeededTx.toObject(),
        status: PAYMENT_STATUSES.REFUNDED,
        refundAmount: 999,
        providerRefundId: 'dummy_rfnd_999',
        refundedAt: new Date(),
      });
      vi.spyOn(PaymentTransaction, 'findOneAndUpdate').mockResolvedValue(refundedTx);

      const refundedBooking = new Booking({
        ...confirmedPaidBooking.toObject(),
        status: BOOKING_STATUSES.CANCELLED,
        paymentStatus: BOOKING_PAYMENT_STATUSES.REFUNDED,
        refundStatus: BOOKING_REFUND_STATUSES.REFUNDED,
        refundAmount: 999,
        refundReference: 'dummy_rfnd_999',
        refundedAt: refundedTx.refundedAt,
      });
      vi.spyOn(Booking, 'findByIdAndUpdate').mockResolvedValue(refundedBooking);

      const res = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/simulated refund processed/i);
      expect(res.body.data.booking.refundStatus).toBe(BOOKING_REFUND_STATUSES.REFUNDED);
      expect(res.body.data.booking.refundAmount).toBe(999);
      expect(res.body.data.booking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.REFUNDED);
    });
  });

  describe('QR Check-in Enforcement (Unit checks)', () => {
    it('rejects wrong-event QR code and non-organizer unauthorized check-in', async () => {
      const differentEventId = new mongoose.Types.ObjectId().toString();
      vi.spyOn(User, 'findById').mockResolvedValue(user);

      // Non-organizer (normal user) hits check-in endpoint -> 403
      const unauthorizedRes = await request(app)
        .post(`/api/events/${eventId}/check-in`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ checkInCode: 'ABCD1234ABCD1234' });
      expect(unauthorizedRes.status).toBe(403);

      // Wrong-event QR payload -> 400
      vi.spyOn(User, 'findById').mockResolvedValue(organizer);
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);

      const wrongEventRes = await request(app)
        .post(`/api/events/${eventId}/check-in`)
        .set('Authorization', `Bearer ${organizerToken}`)
        .send({
          qrData: JSON.stringify({
            type: 'hobby_dating_checkin',
            eventId: differentEventId,
            bookingId,
            checkInCode: 'ABCD1234ABCD1234',
          }),
        });
      expect(wrongEventRes.status).toBe(400);
      expect(wrongEventRes.body.message).toMatch(/different event/i);
    });
  });

  describe('Payment Gateway Capability & Non-Test Confirmation Safeguards', () => {
    it('exposes explicit payment capability metadata via GET /api/payments/config', async () => {
      const res = await request(app).get('/api/payments/config');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        realGatewayConfigured: false,
        provider: PAYMENT_PROVIDERS.DUMMY,
        isSimulated: true,
      });
      expect(res.body.data.holdMinutes).toBeGreaterThan(0);
      expect(res.body.data.limitationReason).toMatch(/not configured/i);
    });

    it('rejects simulated payment success outside test environments (503 Service Unavailable)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      const originalEnv = env.NODE_ENV;
      env.NODE_ENV = 'production';

      try {
        const res = await request(app)
          .post(`/api/payments/${transactionId}/process`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ outcome: 'success' });

        expect(res.status).toBe(503);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toMatch(/not configured/i);
      } finally {
        env.NODE_ENV = originalEnv;
      }
    });

    it('cancelling a pending_payment booking directly via DELETE /api/bookings/:bookingId cancels transaction and releases capacity', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(user);
      const pendingBooking = new Booking({
        _id: bookingId,
        user: userId,
        event: eventId,
        status: BOOKING_STATUSES.PENDING_PAYMENT,
        paymentStatus: BOOKING_PAYMENT_STATUSES.PENDING,
        checkedIn: false,
      });
      const cancelledBooking = new Booking({
        ...pendingBooking.toObject(),
        status: BOOKING_STATUSES.CANCELLED,
        cancelledAt: new Date(),
        paymentExpiresAt: null,
      });

      vi.spyOn(Booking, 'findById').mockResolvedValue(pendingBooking);
      vi.spyOn(Event, 'findById').mockResolvedValue(paidEvent);
      vi.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(cancelledBooking);
      const decrSpy = vi.spyOn(Event, 'findByIdAndUpdate').mockResolvedValue(paidEvent);
      const txUpdateSpy = vi
        .spyOn(PaymentTransaction, 'updateMany')
        .mockResolvedValue({ modifiedCount: 1 });
      vi.spyOn(Booking, 'findByIdAndUpdate').mockResolvedValue(
        new Booking({
          ...cancelledBooking.toObject(),
          paymentStatus: BOOKING_PAYMENT_STATUSES.CANCELLED,
        })
      );

      const res = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.booking.status).toBe(BOOKING_STATUSES.CANCELLED);
      expect(res.body.data.booking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.CANCELLED);
      expect(decrSpy).toHaveBeenCalledWith(eventId, { $inc: { bookedCount: -1 } });
      expect(txUpdateSpy).toHaveBeenCalled();
    });
  });
});
