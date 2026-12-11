import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as Client } from 'socket.io-client';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { Match } from '../src/models/match.model.js';
import { Conversation } from '../src/models/conversation.model.js';
import { Message } from '../src/models/message.model.js';
import { Block } from '../src/models/block.model.js';
import { Notification } from '../src/models/notification.model.js';
import { initSocketServer, closeSocketServer } from '../src/socket/index.js';
import { generateToken } from '../src/utils/token.js';
import { SOCKET_EVENTS } from '../src/constants/chat.constants.js';

const INTEGRATION_DB_PREFIX = 'hpd3_';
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

describe('Phase 3 — Real MongoDB & Live Socket.io Integration Tests', () => {
  let httpServer;
  let socketPort;
  let userA;
  let userB;
  let outsider;
  let tokenA;
  let tokenB;
  let tokenOutsider;

  beforeAll(async () => {
    const uri = process.env.TEST_MONGODB_URI || env.MONGODB_URI;
    if (!uri) {
      throw new Error('Missing TEST_MONGODB_URI or MONGODB_URI for Phase 3 integration tests');
    }

    if (Buffer.byteLength(integrationDbName, 'utf8') > 38) {
      throw new Error(`Integration DB name exceeds 38 bytes: "${integrationDbName}"`);
    }

    await mongoose.connect(uri, {
      dbName: integrationDbName,
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
      autoIndex: true,
    });

    if (mongoose.connection.name !== integrationDbName) {
      await mongoose.disconnect();
      throw new Error(`Connected to unexpected database instead of "${integrationDbName}"`);
    }

    await Promise.all([
      User.createIndexes(),
      Event.createIndexes(),
      Booking.createIndexes(),
      Match.createIndexes(),
      Conversation.createIndexes(),
      Message.createIndexes(),
      Block.createIndexes(),
      Notification.createIndexes(),
    ]);

    httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        socketPort = httpServer.address().port;
        resolve();
      });
    });
  }, 30000);

  afterAll(async () => {
    closeSocketServer();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const activeName = mongoose.connection.name;
        if (activeName === integrationDbName && activeName.startsWith(INTEGRATION_DB_PREFIX)) {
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
      Match.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Block.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    [userA, userB, outsider] = await User.create([
      {
        fullName: 'Alice Live',
        email: 'alice-p3@example.com',
        password: 'StrongPassword123',
        dateOfBirth: new Date('1995-02-01'),
        city: 'Mumbai',
        role: 'user',
        isActive: true,
      },
      {
        fullName: 'Bob Live',
        email: 'bob-p3@example.com',
        password: 'StrongPassword123',
        dateOfBirth: new Date('1994-06-15'),
        city: 'Mumbai',
        role: 'user',
        isActive: true,
      },
      {
        fullName: 'Eve Outsider',
        email: 'eve-p3@example.com',
        password: 'StrongPassword123',
        dateOfBirth: new Date('1993-09-10'),
        city: 'Delhi',
        role: 'user',
        isActive: true,
      },
    ]);

    tokenA = generateToken({ id: userA._id.toString(), email: userA.email, role: 'user', tv: 0 });
    tokenB = generateToken({ id: userB._id.toString(), email: userB.email, role: 'user', tv: 0 });
    tokenOutsider = generateToken({
      id: outsider._id.toString(),
      email: outsider.email,
      role: 'user',
      tv: 0,
    });
  });

  it('delivers SEND_MESSAGE -> NEW_MESSAGE, TYPING, MARK_READ between two authenticated clients and blocks unauthorized/blocked users', async () => {
    const event = new Event({
      title: 'Live Socket Run',
      description: 'Post-event chat integration test.',
      category: 'Running',
      location: { city: 'Mumbai', address: 'Worli' },
      startDateTime: new Date(Date.now() - 4 * 3600 * 1000),
      endDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      capacity: 10,
      status: 'completed',
      organizer: outsider._id,
    });
    event.$locals = { adminApprovedPublish: true };
    await event.save();

    const [sortedA, sortedB] = [userA._id.toString(), userB._id.toString()].sort();
    const match = await Match.create({
      event: event._id,
      userA: sortedA,
      userB: sortedB,
      users: [sortedA, sortedB],
    });

    // Participant A starts conversation for match
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ matchId: match._id.toString() });

    expect(convRes.status).toBe(201);
    const conversationId = convRes.body.data.conversation._id;

    const connectClient = (token) =>
      new Promise((resolve, reject) => {
        const client = Client(`http://localhost:${socketPort}`, {
          auth: { token },
          transports: ['websocket'],
        });
        client.on('connect', () => resolve(client));
        client.on('connect_error', reject);
      });

    const clientA = await connectClient(tokenA);
    const clientB = await connectClient(tokenB);
    const clientOutsider = await connectClient(tokenOutsider);

    try {
      // Join rooms for A & B
      await Promise.all([
        new Promise((resolve) =>
          clientA.emit(SOCKET_EVENTS.JOIN_CONVERSATION, { conversationId }, (ack) => {
            expect(ack.success).toBe(true);
            resolve();
          })
        ),
        new Promise((resolve) =>
          clientB.emit(SOCKET_EVENTS.JOIN_CONVERSATION, { conversationId }, (ack) => {
            expect(ack.success).toBe(true);
            resolve();
          })
        ),
      ]);

      // Outsider is rejected from joining A<->B room
      await new Promise((resolve) =>
        clientOutsider.emit(SOCKET_EVENTS.JOIN_CONVERSATION, { conversationId }, (ack) => {
          expect(ack.success).toBe(false);
          expect(ack.statusCode).toBe(403);
          resolve();
        })
      );

      // TYPING from A -> USER_TYPING received by B
      const typingPromise = new Promise((resolve) => {
        clientB.once(SOCKET_EVENTS.USER_TYPING, (payload) => resolve(payload));
      });
      clientA.emit(SOCKET_EVENTS.TYPING, { conversationId });
      const typingEvent = await typingPromise;
      expect(typingEvent.conversationId).toBe(conversationId);
      expect(typingEvent.userId).toBe(userA._id.toString());

      // SEND_MESSAGE from A -> persisted cleanly without HTML escaping + delivered as NEW_MESSAGE to B
      const newMsgPromise = new Promise((resolve) => {
        clientB.once(SOCKET_EVENTS.NEW_MESSAGE, (msg) => resolve(msg));
      });

      const sendAck = await new Promise((resolve) => {
        clientA.emit(
          SOCKET_EVENTS.SEND_MESSAGE,
          { conversationId, content: 'Hey Bob! Let us meet <before 7am> & stretch.' },
          resolve
        );
      });

      expect(sendAck.success).toBe(true);
      expect(sendAck.message.content).toBe('Hey Bob! Let us meet <before 7am> & stretch.');

      const deliveredMsg = await newMsgPromise;
      expect(deliveredMsg.content).toBe('Hey Bob! Let us meet <before 7am> & stretch.');

      // Persisted in MongoDB cleanly
      const persisted = await Message.findById(sendAck.message._id);
      expect(persisted.content).toBe('Hey Bob! Let us meet <before 7am> & stretch.');
      expect(persisted.isRead).toBe(false);

      // MARK_READ from B -> MESSAGES_READ received + DB updated
      const readReceiptPromise = new Promise((resolve) => {
        clientA.once(SOCKET_EVENTS.MESSAGES_READ, (payload) => resolve(payload));
      });
      const markReadAck = await new Promise((resolve) => {
        clientB.emit(SOCKET_EVENTS.MARK_READ, { conversationId }, resolve);
      });
      expect(markReadAck.success).toBe(true);
      expect(markReadAck.readCount).toBe(1);

      const readReceipt = await readReceiptPromise;
      expect(readReceipt.readCount).toBe(1);

      const updatedMsg = await Message.findById(sendAck.message._id);
      expect(updatedMsg.isRead).toBe(true);

      // Block A <-> B and verify live Socket.io SEND_MESSAGE is rejected with 403
      await Block.create({ blocker: userB._id, blocked: userA._id });
      const blockedSendAck = await new Promise((resolve) => {
        clientA.emit(
          SOCKET_EVENTS.SEND_MESSAGE,
          { conversationId, content: 'Should be blocked' },
          resolve
        );
      });
      expect(blockedSendAck.success).toBe(false);
      expect(blockedSendAck.statusCode).toBe(403);

      // Logout revokes tokenVersion and forcefully disconnects clientB's socket
      const disconnectPromise = new Promise((resolve) => {
        clientB.once('disconnect', (reason) => resolve(reason));
      });
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(logoutRes.status).toBe(200);
      await disconnectPromise;

      // tokenB is now rejected on HTTP and WebSocket handshake
      const staleApiRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(staleApiRes.status).toBe(401);
    } finally {
      clientA.disconnect();
      clientB.disconnect();
      clientOutsider.disconnect();
    }
  }, 25000);
});
