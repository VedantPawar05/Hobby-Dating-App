import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { PaymentTransaction } from '../src/models/payment-transaction.model.js';
import { MixerTag } from '../src/models/mixer-tag.model.js';
import { Match } from '../src/models/match.model.js';
import { Block } from '../src/models/block.model.js';
import { Notification } from '../src/models/notification.model.js';
import { generateToken } from '../src/utils/token.js';
import { BookingService } from '../src/services/booking.service.js';
import { PaymentService } from '../src/services/payment.service.js';
import { EventService } from '../src/services/event.service.js';
import { MixerService } from '../src/services/mixer.service.js';
import { BOOKING_STATUSES } from '../src/constants/booking.constants.js';
import {

  PAYMENT_STATUSES,
  BOOKING_PAYMENT_STATUSES,
  BOOKING_REFUND_STATUSES,
  DUMMY_PAYMENT_OUTCOMES,
} from '../src/constants/payment.constants.js';

/**
 * Real MongoDB Integration Tests for Phase 2:
 * Executes against an isolated ephemeral database so production/development data is untouched,
 * exercising genuine MongoDB unique indexes, atomic CAS updates, capacity locks, QR reuse guards,
 * 24-hour mixer expiry, blocking, and concurrent mutual matching.
 */
const INTEGRATION_DB_PREFIX = 'hpd2_';
const integrationDbName = `${INTEGRATION_DB_PREFIX}${process.pid}_${Date.now().toString(36)}`;

function assertIsolatedIntegrationDb() {
  const activeName = mongoose.connection.name;
  if (
    mongoose.connection.readyState !== 1 ||
    !activeName ||
    activeName !== integrationDbName ||
    !activeName.startsWith(INTEGRATION_DB_PREFIX)
  ) {
    throw new Error(
      `Refusing cleanup on non-test database "${activeName || 'unknown'}" (expected "${integrationDbName}")`
    );
  }
}

describe('Phase 2 — Real MongoDB Integration Tests (Booking, Dummy Payments, QR, Mixer & Match)', () => {
  let organizer;
  let memberA;
  let memberB;
  let memberC;
  let tokenOrganizer;
  let tokenA;
  let tokenB;
  let tokenC;

  beforeAll(async () => {
    const uri = process.env.TEST_MONGODB_URI || env.MONGODB_URI;
    if (!uri) {
      throw new Error(
        'Missing TEST_MONGODB_URI or MONGODB_URI for real MongoDB Phase 2 integration tests'
      );
    }

    if (Buffer.byteLength(integrationDbName, 'utf8') > 38) {
      throw new Error(
        `Integration test DB name exceeds 38 bytes: "${integrationDbName}"`
      );
    }

    await mongoose.connect(uri, {
      dbName: integrationDbName,
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
      autoIndex: true,
    });

    if (mongoose.connection.name !== integrationDbName) {
      const wrongDb = mongoose.connection.name;
      await mongoose.disconnect();
      throw new Error(
        `Connected to unexpected database "${wrongDb}" instead of "${integrationDbName}"`
      );
    }

    await Promise.all([
      User.createIndexes(),
      Event.createIndexes(),
      Booking.createIndexes(),
      PaymentTransaction.createIndexes(),
      MixerTag.createIndexes(),
      Match.createIndexes(),
      Block.createIndexes(),
      Notification.createIndexes(),
    ]);
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      try {
        const activeDbName = mongoose.connection.name;
        if (
          activeDbName === integrationDbName &&
          activeDbName.startsWith(INTEGRATION_DB_PREFIX)
        ) {
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    }
  }, 20000);

  beforeEach(async () => {
    assertIsolatedIntegrationDb();
    await Promise.all([
      User.deleteMany({}),
      Event.deleteMany({}),
      Booking.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      MixerTag.deleteMany({}),
      Match.deleteMany({}),
      Block.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    [organizer, memberA, memberB, memberC] = await User.create([
      {
        fullName: 'Integration Organizer',
        email: 'org-it@example.com',
        password: 'HashedPassword123!',
        dateOfBirth: new Date('1990-01-01'),
        city: 'Mumbai',
        role: 'organizer',
        isActive: true,
      },
      {
        fullName: 'Member One',
        email: 'member1-it@example.com',
        password: 'HashedPassword123!',
        dateOfBirth: new Date('1995-04-10'),
        gender: 'Female',
        connectionPreference: 'Both',
        city: 'Mumbai',
        interests: ['running', 'coffee'],
        role: 'user',
        isActive: true,
      },
      {
        fullName: 'Member Two',
        email: 'member2-it@example.com',
        password: 'HashedPassword123!',
        dateOfBirth: new Date('1994-09-20'),
        gender: 'Male',
        connectionPreference: 'Dating',
        city: 'Mumbai',
        interests: ['running', 'hiking'],
        role: 'user',
        isActive: true,
      },
      {
        fullName: 'Member Three',
        email: 'member3-it@example.com',
        password: 'HashedPassword123!',
        dateOfBirth: new Date('1996-11-05'),
        gender: 'Other',
        connectionPreference: 'Friendship',
        city: 'Pune',
        interests: ['art'],
        role: 'user',
        isActive: true,
      },
    ]);

    tokenOrganizer = generateToken({ id: organizer._id.toString(), role: 'organizer' });
    tokenA = generateToken({ id: memberA._id.toString(), role: 'user' });
    tokenB = generateToken({ id: memberB._id.toString(), role: 'user' });
    tokenC = generateToken({ id: memberC._id.toString(), role: 'user' });
  });

  const createPublishedEvent = async ({ price = 0, capacity = 10, startOffsetMs = 48 * 3600 * 1000, durationMs = 2 * 3600 * 1000 } = {}) => {
    const eventDoc = new Event({
      title: `Integration Event ${Date.now()}`,
      description: 'Real DB integration test community event description.',
      category: 'Running',
      activityType: 'Social Run',
      location: { city: 'Mumbai', address: 'Marine Drive' },
      startDateTime: new Date(Date.now() + startOffsetMs),
      endDateTime: new Date(Date.now() + startOffsetMs + durationMs),
      capacity,
      bookedCount: 0,
      price,
      status: 'published',
      organizer: organizer._id,
    });
    eventDoc.$locals = { adminApprovedPublish: true };
    await eventDoc.save();
    return eventDoc;
  };

  it('enforces real DB atomic concurrency for booking and paid dummy payment confirmation + simulated refund', async () => {
    const paidEvent = await createPublishedEvent({ price: 499, capacity: 1 });

    // Concurrent booking attempts for capacity=1: strictly 1 wins slot reservation, 1 fails
    const [resA, resB] = await Promise.allSettled([
      BookingService.createBookingCheckout(memberA._id, paidEvent._id),
      BookingService.createBookingCheckout(memberB._id, paidEvent._id),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === 'fulfilled');
    const rejected = [resA, resB].filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.message).toMatch(/fully booked/i);

    const winnerCheckout = fulfilled[0].value;
    const winnerUser =
      winnerCheckout.booking.user.toString() === memberA._id.toString() ? memberA : memberB;
    const winnerToken = winnerUser._id.equals(memberA._id) ? tokenA : tokenB;
    const loserToken = winnerUser._id.equals(memberA._id) ? tokenB : tokenA;
    const loserUser = winnerUser._id.equals(memberA._id) ? memberB : memberA;

    expect(winnerCheckout.booking.status).toBe(BOOKING_STATUSES.PENDING_PAYMENT);
    expect(winnerCheckout.payment.status).toBe(PAYMENT_STATUSES.CREATED);
    expect(winnerCheckout.payment.amount).toBe(499);

    // Concurrent duplicate payment success requests on same PaymentTransaction
    const [pay1, pay2] = await Promise.all([
      PaymentService.processDummyPayment(winnerUser._id, winnerCheckout.payment._id, {
        outcome: DUMMY_PAYMENT_OUTCOMES.SUCCESS,
      }),
      PaymentService.processDummyPayment(winnerUser._id, winnerCheckout.payment._id, {
        outcome: DUMMY_PAYMENT_OUTCOMES.SUCCESS,
      }),
    ]);

    expect(pay1.booking.status).toBe(BOOKING_STATUSES.CONFIRMED);
    expect(pay2.booking.status).toBe(BOOKING_STATUSES.CONFIRMED);
    expect([pay1.idempotent, pay2.idempotent].sort()).toEqual([false, true]);

    const txCount = await PaymentTransaction.countDocuments({
      booking: winnerCheckout.booking._id,
      status: PAYMENT_STATUSES.SUCCEEDED,
    });
    expect(txCount).toBe(1);

    // Winner cancels confirmed paid booking -> simulated refund processed + slot freed back to 0
    const cancelRes = await request(app)
      .delete(`/api/bookings/${winnerCheckout.booking._id}`)
      .set('Authorization', `Bearer ${winnerToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe(BOOKING_STATUSES.CANCELLED);
    expect(cancelRes.body.data.booking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.REFUNDED);
    expect(cancelRes.body.data.booking.refundStatus).toBe(BOOKING_REFUND_STATUSES.REFUNDED);
    expect(cancelRes.body.data.booking.refundAmount).toBe(499);

    const updatedEventAfterCancel = await Event.findById(paidEvent._id);
    expect(updatedEventAfterCancel.bookedCount).toBe(0);

    // Loser now books the freed slot and simulates payment failure -> slot released back to 0 again
    const loserCheckout = await BookingService.createBookingCheckout(loserUser._id, paidEvent._id);
    expect(loserCheckout.booking.status).toBe(BOOKING_STATUSES.PENDING_PAYMENT);

    const failRes = await request(app)
      .post(`/api/payments/${loserCheckout.payment._id}/process`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ outcome: 'failure', reason: 'Insufficient funds test' });

    expect(failRes.status).toBe(200);
    expect(failRes.body.data.transaction.status).toBe(PAYMENT_STATUSES.FAILED);
    expect(failRes.body.data.booking.status).toBe(BOOKING_STATUSES.CANCELLED);

    const eventAfterFailure = await Event.findById(paidEvent._id);
    expect(eventAfterFailure.bookedCount).toBe(0);

    // User can cleanly re-initiate a fresh checkout after a failed payment
    const retryCheckout = await BookingService.createBookingCheckout(loserUser._id, paidEvent._id);
    expect(retryCheckout.booking.status).toBe(BOOKING_STATUSES.PENDING_PAYMENT);
    expect(retryCheckout.booking.paymentExpiresAt).toBeTruthy();
    expect(retryCheckout.paymentCapabilities.realGatewayConfigured).toBe(false);
    expect(retryCheckout.payment._id.toString()).not.toBe(loserCheckout.payment._id.toString());

    // Duplicate checkout attempt while pending_payment hold is active is idempotent and does NOT double-book
    const dupCheckoutRes = await request(app)
      .post(`/api/bookings/${paidEvent._id}`)
      .set('Authorization', `Bearer ${loserToken}`);
    expect(dupCheckoutRes.status).toBe(200);
    expect(dupCheckoutRes.body.data.requiresPayment).toBe(true);
    expect(dupCheckoutRes.body.data.booking._id).toBe(retryCheckout.booking._id.toString());
    const eventDuringHold = await Event.findById(paidEvent._id);
    expect(eventDuringHold.bookedCount).toBe(1);

    // Simulate abandoned checkout expiry: past paymentExpiresAt automatically releases capacity once
    await Booking.findByIdAndUpdate(retryCheckout.booking._id, {
      $set: { paymentExpiresAt: new Date(Date.now() - 60 * 1000) },
    });
    const [sweep1, sweep2] = await Promise.all([
      BookingService.releaseExpiredPendingBookings({ eventId: paidEvent._id }),
      BookingService.releaseExpiredPendingBookings({ eventId: paidEvent._id }),
    ]);
    expect(sweep1.releasedCount + sweep2.releasedCount).toBe(1);

    const expiredBooking = await Booking.findById(retryCheckout.booking._id);
    expect(expiredBooking.status).toBe(BOOKING_STATUSES.CANCELLED);
    expect(expiredBooking.paymentStatus).toBe(BOOKING_PAYMENT_STATUSES.CANCELLED);
    const expiredTx = await PaymentTransaction.findById(retryCheckout.payment._id);
    expect(expiredTx.status).toBe(PAYMENT_STATUSES.CANCELLED);
    const eventAfterAbandonment = await Event.findById(paidEvent._id);
    expect(eventAfterAbandonment.bookedCount).toBe(0);
  }, 20000);

  it('enforces real DB QR uniqueness, wrong-event rejection, check-in authorization, and single-use check-in', async () => {
    const event1 = await createPublishedEvent({ price: 0, capacity: 10 });
    const event2 = await createPublishedEvent({ price: 0, capacity: 10 });

    const booking1 = await BookingService.createBooking(memberA._id, event1._id);
    const booking2 = await BookingService.createBooking(memberB._id, event1._id);
    expect(booking1.checkInCode).toBeTruthy();
    expect(booking1.checkInCode).not.toBe(booking2.checkInCode);

    // Unauthorized normal user cannot check in attendee
    const unauthCheckIn = await request(app)
      .post(`/api/events/${event1._id}/check-in`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ checkInCode: booking1.checkInCode });
    expect(unauthCheckIn.status).toBe(403);

    // Wrong-event QR ticket is rejected
    const wrongEventCheckIn = await request(app)
      .post(`/api/events/${event2._id}/check-in`)
      .set('Authorization', `Bearer ${tokenOrganizer}`)
      .send({
        qrData: JSON.stringify({
          type: 'hobby_dating_checkin',
          bookingId: booking1._id.toString(),
          eventId: event1._id.toString(),
          checkInCode: booking1.checkInCode,
        }),
      });
    expect(wrongEventCheckIn.status).toBe(400);

    // Valid organizer check-in succeeds once
    const firstCheckIn = await request(app)
      .post(`/api/events/${event1._id}/check-in`)
      .set('Authorization', `Bearer ${tokenOrganizer}`)
      .send({ checkInCode: booking1.checkInCode });
    expect(firstCheckIn.status).toBe(200);
    expect(firstCheckIn.body.data.booking.checkedIn).toBe(true);

    // QR reuse / duplicate check-in rejected with 409
    const reuseCheckIn = await request(app)
      .post(`/api/events/${event1._id}/check-in`)
      .set('Authorization', `Bearer ${tokenOrganizer}`)
      .send({ checkInCode: booking1.checkInCode });
    expect(reuseCheckIn.status).toBe(409);

    // Post-check-in cancellation rejected with 400
    const cancelCheckedIn = await request(app)
      .delete(`/api/bookings/${booking1._id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cancelCheckedIn.status).toBe(400);
  }, 20000);

  it('enforces mixer eligibility, privacy.allowDiscovery, blocking, 24h expiry, and concurrent canonical mutual matching in DB', async () => {
    // Active mixer event: ended 2 hours ago (inside 24h window)
    const activeEvent = new Event({
      title: 'Completed Trail Mixer',
      description: 'Post-event social mixer integration test.',
      category: 'Hiking',
      location: { city: 'Mumbai', address: 'SGNP' },
      startDateTime: new Date(Date.now() - 4 * 3600 * 1000),
      endDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      capacity: 20,
      bookedCount: 3,
      price: 0,
      status: 'completed',
      organizer: organizer._id,
    });
    activeEvent.$locals = { adminApprovedPublish: true };
    await activeEvent.save();

    // Confirmed + checked-in for A and B; confirmed but UNVERIFIED for C
    await Booking.create([
      {
        user: memberA._id,
        event: activeEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
        checkedInAt: new Date(),
      },
      {
        user: memberB._id,
        event: activeEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
        checkedInAt: new Date(),
      },
      {
        user: memberC._id,
        event: activeEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: false,
      },
    ]);

    // Unverified C rejected from mixer access
    await expect(MixerService.getEligibleAttendees(activeEvent._id, memberC._id)).rejects.toMatchObject({
      statusCode: 403,
    });

    // Member A tags Member B (one-sided -> private, no match, no notification to B)
    const oneSided = await MixerService.createPrivateTag(activeEvent._id, memberA._id, memberB._id);
    expect(oneSided.matched).toBe(false);
    expect(oneSided.match).toBeNull();
    expect(await Match.countDocuments({ event: activeEvent._id })).toBe(0);
    expect(await Notification.countDocuments({ recipient: memberB._id })).toBe(0);

    // Duplicate tag A -> B rejected with 409
    await expect(
      MixerService.createPrivateTag(activeEvent._id, memberA._id, memberB._id)
    ).rejects.toMatchObject({ statusCode: 409 });

    // Member B reciprocates -> canonical Match created + both notified
    const mutual = await MixerService.createPrivateTag(activeEvent._id, memberB._id, memberA._id);
    expect(mutual.matched).toBe(true);
    expect(mutual.match).toBeTruthy();
    expect(await Match.countDocuments({ event: activeEvent._id })).toBe(1);
    expect(await Notification.countDocuments({ recipient: memberA._id, type: 'mutual_match' })).toBe(1);
    expect(await Notification.countDocuments({ recipient: memberB._id, type: 'mutual_match' })).toBe(1);

    // Concurrent reciprocal upsert/match protection test with two fresh attendees on another active event
    const concurrentEvent = new Event({
      title: 'Concurrent Match Mixer',
      description: 'Testing concurrent match creation in real DB.',
      category: 'Running',
      location: { city: 'Mumbai', address: 'Juhu' },
      startDateTime: new Date(Date.now() - 3 * 3600 * 1000),
      endDateTime: new Date(Date.now() - 1 * 3600 * 1000),
      capacity: 10,
      bookedCount: 3,
      price: 0,
      status: 'completed',
      organizer: organizer._id,
    });
    concurrentEvent.$locals = { adminApprovedPublish: true };
    await concurrentEvent.save();

    await Booking.create([
      {
        user: memberA._id,
        event: concurrentEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      },
      {
        user: memberB._id,
        event: concurrentEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      },
      {
        user: memberC._id,
        event: concurrentEvent._id,
        status: BOOKING_STATUSES.CONFIRMED,
        checkedIn: true,
      },
    ]);

    // Concurrent reciprocal mutual tagging -> strictly one canonical Match document in DB
    await Promise.all([
      MixerService.createPrivateTag(concurrentEvent._id, memberB._id, memberC._id),
      MixerService.createPrivateTag(concurrentEvent._id, memberC._id, memberB._id),
    ]);
    const [bSorted, cSorted] = [memberB._id.toString(), memberC._id.toString()].sort();
    expect(
      await Match.countDocuments({
        event: concurrentEvent._id,
        userA: bSorted,
        userB: cSorted,
      })
    ).toBe(1);

    // Also verify sequential A<->C creates strictly one Match document
    await MixerService.createPrivateTag(concurrentEvent._id, memberA._id, memberC._id);
    await MixerService.createPrivateTag(concurrentEvent._id, memberC._id, memberA._id);
    const [aSorted, cSorted2] = [memberA._id.toString(), memberC._id.toString()].sort();
    expect(
      await Match.countDocuments({
        event: concurrentEvent._id,
        userA: aSorted,
        userB: cSorted2,
      })
    ).toBe(1);

    // Blocking & privacy.allowDiscovery=false enforcement
    await Block.create({ blocker: memberA._id, blocked: memberB._id });
    await User.findByIdAndUpdate(memberC._id, { $set: { 'privacy.allowDiscovery': false } });

    const mixerListAfterBlock = await MixerService.getEligibleAttendees(concurrentEvent._id, memberA._id);
    // Both B (blocked) and C (allowDiscovery=false) must be excluded!
    expect(mixerListAfterBlock.attendees).toHaveLength(0);

    // Blocked user interaction rejected via createPrivateTag
    await expect(
      MixerService.createPrivateTag(concurrentEvent._id, memberA._id, memberB._id)
    ).rejects.toMatchObject({ statusCode: 403 });

    // Direct tagging of allowDiscovery=false target also rejected
    await expect(
      MixerService.createPrivateTag(concurrentEvent._id, memberB._id, memberC._id)
    ).rejects.toMatchObject({ statusCode: 400 });

    // Non-participant B cannot access A<->C match
    const acMatch = await Match.findOne({
      event: concurrentEvent._id,
      userA: aSorted,
      userB: cSorted2,
    });
    const unauthorizedMatchRes = await request(app)
      .get(`/api/mixer/matches/${acMatch._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(unauthorizedMatchRes.status).toBe(403);

    // Expire activeEvent beyond 24h -> new tags & discovery fail with 410 MIXER_EXPIRED, while existing match remains accessible!
    await Event.findByIdAndUpdate(activeEvent._id, {
      $set: { endDateTime: new Date(Date.now() - 25 * 3600 * 1000) },
    });

    await expect(
      MixerService.createPrivateTag(activeEvent._id, memberA._id, memberB._id)
    ).rejects.toMatchObject({ statusCode: 410, code: 'MIXER_EXPIRED' });

    const expiredPairRes = await MixerService.getEligibleAttendees(activeEvent._id, memberA._id).catch(
      (err) => err
    );
    expect(expiredPairRes.statusCode).toBe(410);
    expect(expiredPairRes.code).toBe('MIXER_EXPIRED');

    // Existing matches remain accessible after mixer window expires
    const matchesRes = await request(app)
      .get('/api/mixer/matches')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.data.matches.length).toBeGreaterThanOrEqual(2);
  }, 20000);
});
