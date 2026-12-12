import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { Event } from '../src/models/event.model.js';
import { Booking } from '../src/models/booking.model.js';
import { ModerationLog } from '../src/models/moderation-log.model.js';
import { Report } from '../src/models/report.model.js';
import { generateToken, verifyToken } from '../src/utils/token.js';
import {
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
  encryptTotpSecret,
  decryptTotpSecret,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  hashRecoveryCode,
} from '../src/utils/totp.js';
import { ADMIN_SESSION_TIMEOUT_MS } from '../src/constants/admin.constants.js';

describe('Admin Two-Factor Authentication & Session Timeout Security', () => {
  const adminId = new mongoose.Types.ObjectId().toString();
  const memberId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('TOTP Cryptography & Model Secret Hygiene', () => {
    it('encrypts TOTP secrets with AES-256-GCM and verifies codes with replay protection', () => {
      const secret = generateTotpSecret();
      const encrypted = encryptTotpSecret(secret);

      expect(encrypted).not.toContain(secret);
      expect(decryptTotpSecret(encrypted)).toBe(secret);

      const nowMs = 1_750_000_000_000;
      const validCode = generateTotpCode(secret, { timestampMs: nowMs });
      const firstCheck = verifyTotpCode(secret, validCode, { timestampMs: nowMs });
      expect(firstCheck.valid).toBe(true);

      const replayCheck = verifyTotpCode(secret, validCode, {
        timestampMs: nowMs,
        lastUsedStep: firstCheck.matchedStep,
      });
      expect(replayCheck.valid).toBe(false);
      expect(replayCheck.reason).toBe('replayed');
    });

    it('strips all sensitive 2FA secrets and recovery hashes from safe user serialization', () => {
      const admin = new User({
        _id: adminId,
        fullName: 'Admin Security',
        email: 'sec-admin@example.com',
        role: 'admin',
        city: 'Delhi',
        isActive: true,
        adminTwoFactorEnabled: true,
        adminTwoFactorSecretEncrypted: 'iv:tag:cipher',
        adminTwoFactorPendingSecretEncrypted: 'iv:tag:pending',
        adminTwoFactorLastUsedStep: 12345,
        adminTwoFactorRecoveryCodeHashes: [{ hash: 'abc', usedAt: null }],
      });

      const safe = admin.toSafeObject();
      const json = admin.toJSON();

      for (const obj of [safe, json]) {
        expect(obj.adminTwoFactorEnabled).toBe(true);
        expect(obj.adminTwoFactorSecretEncrypted).toBeUndefined();
        expect(obj.adminTwoFactorPendingSecretEncrypted).toBeUndefined();
        expect(obj.adminTwoFactorLastUsedStep).toBeUndefined();
        expect(obj.adminTwoFactorRecoveryCodeHashes).toBeUndefined();
      }
    });
  });

  describe('Admin 2FA Login Flow & Challenge Restrictions', () => {
    it('issues a challenge token without full session cookies when admin 2FA is enabled', async () => {
      const secret = generateTotpSecret();
      const admin = new User({
        _id: adminId,
        fullName: 'Root Admin',
        email: 'root@vibemeet.test',
        password: 'HashedPassword123!',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminTwoFactorEnabled: true,
        adminTwoFactorSecretEncrypted: encryptTotpSecret(secret),
      });
      vi.spyOn(admin, 'comparePassword').mockResolvedValue(true);

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue(admin),
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'root@vibemeet.test',
        password: 'StrongPassword123',
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.requiresTwoFactor).toBe(true);
      expect(loginRes.body.data.challengeToken).toBeTruthy();
      expect(loginRes.body.data.user).toBeUndefined();
      expect(loginRes.body.data.token).toBeUndefined();
      expect(loginRes.headers['set-cookie']).toBeUndefined();

      // Challenge token must NOT grant access to protected endpoints
      const blockedAdminRes = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${loginRes.body.data.challengeToken}`);
      expect(blockedAdminRes.status).toBe(401);

      const blockedProfileRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.data.challengeToken}`);
      expect(blockedProfileRes.status).toBe(401);
    });

    it('completes admin login with a valid TOTP code and enforces replay + single-use recovery codes', async () => {
      const secret = generateTotpSecret();
      const { plainCodes, hashedRecords } = generateRecoveryCodes();
      const admin = new User({
        _id: adminId,
        fullName: 'Root Admin',
        email: 'root@vibemeet.test',
        password: 'HashedPassword123!',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminTwoFactorEnabled: true,
        adminTwoFactorSecretEncrypted: encryptTotpSecret(secret),
        adminTwoFactorRecoveryCodeHashes: hashedRecords,
      });
      vi.spyOn(admin, 'save').mockResolvedValue(admin);

      const challengeToken = generateToken(
        {
          id: adminId,
          email: admin.email,
          role: 'admin',
          tv: 0,
          purpose: 'admin_2fa_login',
        },
        { expiresIn: '5m' }
      );

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(admin),
      });

      const validTotp = generateTotpCode(secret);
      const verifyRes = await request(app)
        .post('/api/auth/admin/2fa/verify-login')
        .send({ challengeToken, code: validTotp });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.user.role).toBe('admin');
      expect(verifyRes.body.data.token).toBeTruthy();
      expect(verifyRes.body.data.twoFactorVerified).toBe(true);
      expect(verifyRes.body.data.user.adminSessionExpiresAt).toBeTruthy();

      const issued = verifyToken(verifyRes.body.data.token);
      expect(issued.twoFactorVerified).toBe(true);
      expect(issued.purpose).toBeUndefined();

      // Replaying the same TOTP code immediately is rejected
      const replayRes = await request(app)
        .post('/api/auth/admin/2fa/verify-login')
        .send({ challengeToken, code: validTotp });
      expect(replayRes.status).toBe(401);

      // Single-use recovery code works once and is then marked used
      const recoveryRes = await request(app)
        .post('/api/auth/admin/2fa/verify-login')
        .send({ challengeToken, code: plainCodes[0] });
      expect(recoveryRes.status).toBe(200);
      expect(admin.adminTwoFactorRecoveryCodeHashes[0].usedAt).toBeTruthy();

      const reuseRecoveryRes = await request(app)
        .post('/api/auth/admin/2fa/verify-login')
        .send({ challengeToken, code: plainCodes[0] });
      expect(reuseRecoveryRes.status).toBe(401);
    });

    it('keeps ordinary member login unaffected by admin 2FA', async () => {
      const member = new User({
        _id: memberId,
        fullName: 'Ordinary Member',
        email: 'member@vibemeet.test',
        password: 'HashedPassword123!',
        role: 'user',
        city: 'Pune',
        isActive: true,
        adminTwoFactorEnabled: false,
      });
      vi.spyOn(member, 'comparePassword').mockResolvedValue(true);

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue(member),
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'member@vibemeet.test',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.requiresTwoFactor).toBeUndefined();
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.role).toBe('user');
    });
  });

  describe('Admin 2FA Enrollment & Management (/api/admin/security/2fa/*)', () => {
    it('prevents non-admin members from accessing admin 2FA endpoints', async () => {
      const member = new User({
        _id: memberId,
        fullName: 'Regular User',
        email: 'user@vibemeet.test',
        role: 'user',
        city: 'Pune',
        isActive: true,
      });
      const memberToken = generateToken({ id: memberId, email: member.email, role: 'user' });
      vi.spyOn(User, 'findById').mockResolvedValue(member);

      const res = await request(app)
        .get('/api/admin/security/2fa/status')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(403);
    });

    it('supports setup, verification activation, and secure disablement for admins', async () => {
      const admin = new User({
        _id: adminId,
        fullName: 'VibeMeet Admin',
        email: 'admin@vibemeet.test',
        password: 'HashedPassword123!',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminTwoFactorEnabled: false,
        adminSessionExpiresAt: new Date(Date.now() + ADMIN_SESSION_TIMEOUT_MS),
      });
      vi.spyOn(admin, 'comparePassword').mockResolvedValue(true);
      vi.spyOn(admin, 'save').mockResolvedValue(admin);

      vi.spyOn(User, 'findById').mockImplementation(() => {
        const resObj = admin;
        return {
          select: vi.fn().mockResolvedValue(resObj),
          then: (onFulfilled, onRejected) => Promise.resolve(resObj).then(onFulfilled, onRejected),
        };
      });

      const adminToken = generateToken({ id: adminId, email: admin.email, role: 'admin' });

      // Step 1: Setup
      const setupRes = await request(app)
        .post('/api/admin/security/2fa/setup')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ currentPassword: 'StrongPassword123' });

      expect(setupRes.status).toBe(200);
      expect(setupRes.body.data.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(setupRes.body.data.manualEntryKey).toBeTruthy();
      expect(admin.adminTwoFactorEnabled).toBe(false);
      expect(admin.adminTwoFactorPendingSecretEncrypted).toBeTruthy();

      // Step 2: Enable with valid code generated from setup key
      const totpCode = generateTotpCode(setupRes.body.data.manualEntryKey);
      const enableRes = await request(app)
        .post('/api/admin/security/2fa/enable')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ code: totpCode });

      expect(enableRes.status).toBe(200);
      expect(enableRes.body.data.enabled).toBe(true);
      expect(enableRes.body.data.recoveryCodes).toHaveLength(8);
      expect(admin.adminTwoFactorEnabled).toBe(true);
      expect(admin.adminTwoFactorPendingSecretEncrypted).toBeNull();

      // Ensure stored recovery hash matches returned code cleanly
      const expectedHash = hashRecoveryCode(normalizeRecoveryCode(enableRes.body.data.recoveryCodes[0]));
      expect(admin.adminTwoFactorRecoveryCodeHashes[0].hash).toBe(expectedHash);

      // Step 3: Disable using password + valid recovery code
      const disableRes = await request(app)
        .post('/api/admin/security/2fa/disable')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          currentPassword: 'StrongPassword123',
          code: enableRes.body.data.recoveryCodes[0],
        });

      expect(disableRes.status).toBe(200);
      expect(disableRes.body.data.enabled).toBe(false);
      expect(admin.adminTwoFactorEnabled).toBe(false);
    });
  });

  describe('Admin Backend-Enforced Inactivity Session Timeout', () => {
    it('rejects expired admin sessions with ADMIN_SESSION_EXPIRED and bumps tokenVersion', async () => {
      const expiredAdmin = new User({
        _id: adminId,
        fullName: 'Expired Admin',
        email: 'expired@vibemeet.test',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminSessionLastActivityAt: new Date(Date.now() - ADMIN_SESSION_TIMEOUT_MS - 60_000),
        adminSessionExpiresAt: new Date(Date.now() - 5_000),
      });

      vi.spyOn(User, 'findById').mockResolvedValue(expiredAdmin);
      const revokeSpy = vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue(expiredAdmin);

      const token = generateToken({ id: adminId, email: expiredAdmin.email, role: 'admin' });
      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'ADMIN_SESSION_EXPIRED' })])
      );
      expect(revokeSpy).toHaveBeenCalledWith(
        expiredAdmin._id,
        expect.objectContaining({
          $inc: { tokenVersion: 1 },
          $set: {
            adminSessionLastActivityAt: null,
            adminSessionExpiresAt: null,
          },
        })
      );
    });

    it('returns admin session countdown without extending on passive poll, and extends explicitly', async () => {
      const futureExpiry = new Date(Date.now() + 90_000);
      const activeAdmin = new User({
        _id: adminId,
        fullName: 'Active Admin',
        email: 'active@vibemeet.test',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminTwoFactorEnabled: true,
        adminSessionLastActivityAt: new Date(),
        adminSessionExpiresAt: futureExpiry,
      });

      vi.spyOn(User, 'findById').mockResolvedValue(activeAdmin);
      vi.spyOn(activeAdmin, 'save').mockResolvedValue(activeAdmin);

      const token = generateToken({ id: adminId, email: activeAdmin.email, role: 'admin' });

      const pollRes = await request(app)
        .get('/api/admin/security/session')
        .set('Authorization', `Bearer ${token}`);

      expect(pollRes.status).toBe(200);
      expect(pollRes.body.data.active).toBe(true);
      expect(pollRes.body.data.remainingMs).toBeLessThanOrEqual(90_000);

      const extendRes = await request(app)
        .post('/api/admin/security/session/extend')
        .set('Authorization', `Bearer ${token}`);

      expect(extendRes.status).toBe(200);
      expect(extendRes.body.data.extended).toBe(true);
      expect(extendRes.body.data.remainingMs).toBe(ADMIN_SESSION_TIMEOUT_MS);
      expect(extendRes.body.data.token).toBeTruthy();
    });

    it('allows active admin requests through protected admin routes when session is valid', async () => {
      const activeAdmin = new User({
        _id: adminId,
        fullName: 'Active Admin',
        email: 'active@vibemeet.test',
        role: 'admin',
        city: 'Mumbai',
        isActive: true,
        adminSessionExpiresAt: new Date(Date.now() + ADMIN_SESSION_TIMEOUT_MS),
      });

      vi.spyOn(User, 'findById').mockResolvedValue(activeAdmin);
      vi.spyOn(User, 'countDocuments').mockResolvedValue(1);
      vi.spyOn(Event, 'countDocuments').mockResolvedValue(1);
      vi.spyOn(Booking, 'countDocuments').mockResolvedValue(0);
      vi.spyOn(Report, 'countDocuments').mockResolvedValue(0);
      vi.spyOn(ModerationLog, 'find').mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        populate: vi.fn().mockResolvedValue([]),
      });

      const token = generateToken({ id: adminId, email: activeAdmin.email, role: 'admin' });
      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
    });
  });
});
