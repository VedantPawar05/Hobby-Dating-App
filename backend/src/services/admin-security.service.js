import { User } from '../models/user.model.js';
import { USER_ROLES } from '../constants/user.constants.js';
import {
  ADMIN_SESSION_TIMEOUT_MS,
  ADMIN_SESSION_WARNING_MS,
} from '../constants/admin.constants.js';
import { generateToken } from '../utils/token.js';
import {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri,
  generateOtpQrDataUrl,
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
} from '../utils/totp.js';

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export class AdminSecurityService {
  /**
   * Returns non-sensitive 2FA status for an administrator account.
   */
  static async getTwoFactorStatus(adminId) {
    const query = User.findById(adminId);
    const admin = await (typeof query?.select === 'function'
      ? query.select('+adminTwoFactorRecoveryCodeHashes')
      : query);

    if (!admin || admin.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    const recoveryCodesRemaining = Array.isArray(admin.adminTwoFactorRecoveryCodeHashes)
      ? admin.adminTwoFactorRecoveryCodeHashes.filter((entry) => !entry.usedAt).length
      : 0;

    return {
      enabled: Boolean(admin.adminTwoFactorEnabled),
      recoveryCodesRemaining,
    };
  }

  /**
   * Generates a new encrypted pending TOTP secret and QR setup payload after verifying current password.
   * Does not enable 2FA until verified via enableTwoFactor().
   */
  static async setupTwoFactor(adminId, { currentPassword }) {
    const query = User.findById(adminId);
    const admin = await (typeof query?.select === 'function'
      ? query.select('+password')
      : query);

    if (!admin || admin.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    if (admin.adminTwoFactorEnabled) {
      throw createHttpError(
        'Two-factor authentication is already enabled. Disable it first to reconfigure.',
        409
      );
    }

    const isPasswordValid = await admin.comparePassword(currentPassword);
    if (!isPasswordValid) {
      throw createHttpError('Current password is incorrect', 400);
    }

    const secret = generateTotpSecret();
    admin.adminTwoFactorPendingSecretEncrypted = encryptTotpSecret(secret);
    await admin.save();

    const otpauthUrl = buildOtpAuthUri({
      secret,
      email: admin.email,
      issuer: 'VibeMeet Admin',
    });
    const qrCodeDataUrl = await generateOtpQrDataUrl(otpauthUrl);

    return {
      otpauthUrl,
      qrCodeDataUrl,
      manualEntryKey: secret,
    };
  }

  /**
   * Confirms a TOTP code against the pending encrypted secret, activates 2FA,
   * and returns single-use plain recovery codes once while persisting only their hashes.
   */
  static async enableTwoFactor(adminId, { code }) {
    const query = User.findById(adminId);
    const admin = await (typeof query?.select === 'function'
      ? query.select('+adminTwoFactorPendingSecretEncrypted +adminTwoFactorRecoveryCodeHashes')
      : query);

    if (!admin || admin.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    if (admin.adminTwoFactorEnabled) {
      throw createHttpError('Two-factor authentication is already enabled', 409);
    }

    if (!admin.adminTwoFactorPendingSecretEncrypted) {
      throw createHttpError('Please initiate 2FA setup before verifying an enrollment code', 400);
    }

    const pendingSecret = decryptTotpSecret(admin.adminTwoFactorPendingSecretEncrypted);
    const totpCheck = verifyTotpCode(pendingSecret, code);
    if (!totpCheck.valid) {
      throw createHttpError('Invalid or expired authenticator verification code', 400);
    }

    const { plainCodes, hashedRecords } = generateRecoveryCodes();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TIMEOUT_MS);

    admin.adminTwoFactorEnabled = true;
    admin.adminTwoFactorSecretEncrypted = encryptTotpSecret(pendingSecret);
    admin.adminTwoFactorPendingSecretEncrypted = null;
    admin.adminTwoFactorLastUsedStep = totpCheck.matchedStep;
    admin.adminTwoFactorRecoveryCodeHashes = hashedRecords;
    admin.adminSessionLastActivityAt = now;
    admin.adminSessionExpiresAt = expiresAt;
    await admin.save();

    const token = generateToken({
      id: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      tv: admin.tokenVersion || 0,
      twoFactorVerified: true,
    });

    return {
      enabled: true,
      recoveryCodes: plainCodes,
      recoveryCodesRemaining: hashedRecords.length,
      user: admin.toSafeObject(),
      token,
    };
  }

  /**
   * Disables administrator 2FA after verifying both current password and a valid TOTP/recovery code.
   */
  static async disableTwoFactor(adminId, { currentPassword, code }) {
    const query = User.findById(adminId);
    const admin = await (typeof query?.select === 'function'
      ? query.select(
          '+password +adminTwoFactorSecretEncrypted +adminTwoFactorRecoveryCodeHashes +adminTwoFactorLastUsedStep'
        )
      : query);

    if (!admin || admin.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    if (!admin.adminTwoFactorEnabled) {
      throw createHttpError('Two-factor authentication is not currently enabled', 400);
    }

    const isPasswordValid = await admin.comparePassword(currentPassword);
    if (!isPasswordValid) {
      throw createHttpError('Current password is incorrect', 400);
    }

    let codeVerified = false;
    if (admin.adminTwoFactorSecretEncrypted) {
      const secret = decryptTotpSecret(admin.adminTwoFactorSecretEncrypted);
      const totpCheck = verifyTotpCode(secret, code, {
        lastUsedStep: admin.adminTwoFactorLastUsedStep,
      });
      if (totpCheck.valid) {
        codeVerified = true;
      }
    }

    if (!codeVerified && Array.isArray(admin.adminTwoFactorRecoveryCodeHashes)) {
      const normalized = normalizeRecoveryCode(code);
      if (normalized.length >= 6) {
        const hash = hashRecoveryCode(normalized);
        const matchEntry = admin.adminTwoFactorRecoveryCodeHashes.find(
          (entry) => !entry.usedAt && entry.hash === hash
        );
        if (matchEntry) {
          codeVerified = true;
        }
      }
    }

    if (!codeVerified) {
      throw createHttpError('Invalid two-factor verification or recovery code', 401);
    }

    admin.adminTwoFactorEnabled = false;
    admin.adminTwoFactorSecretEncrypted = null;
    admin.adminTwoFactorPendingSecretEncrypted = null;
    admin.adminTwoFactorLastUsedStep = null;
    admin.adminTwoFactorRecoveryCodeHashes = [];
    await admin.save();

    return {
      enabled: false,
      user: admin.toSafeObject(),
    };
  }

  /**
   * Regenerates hashed recovery codes after verifying password and current TOTP code.
   */
  static async regenerateRecoveryCodes(adminId, { currentPassword, code }) {
    const query = User.findById(adminId);
    const admin = await (typeof query?.select === 'function'
      ? query.select(
          '+password +adminTwoFactorSecretEncrypted +adminTwoFactorRecoveryCodeHashes +adminTwoFactorLastUsedStep'
        )
      : query);

    if (!admin || admin.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    if (!admin.adminTwoFactorEnabled || !admin.adminTwoFactorSecretEncrypted) {
      throw createHttpError('Two-factor authentication must be enabled first', 400);
    }

    const isPasswordValid = await admin.comparePassword(currentPassword);
    if (!isPasswordValid) {
      throw createHttpError('Current password is incorrect', 400);
    }

    const secret = decryptTotpSecret(admin.adminTwoFactorSecretEncrypted);
    const totpCheck = verifyTotpCode(secret, code, {
      lastUsedStep: admin.adminTwoFactorLastUsedStep,
    });
    if (!totpCheck.valid) {
      throw createHttpError(
        totpCheck.reason === 'replayed'
          ? 'This verification code has already been used. Wait for the next code.'
          : 'Invalid or expired two-factor verification code',
        401
      );
    }

    const { plainCodes, hashedRecords } = generateRecoveryCodes();
    admin.adminTwoFactorLastUsedStep = totpCheck.matchedStep;
    admin.adminTwoFactorRecoveryCodeHashes = hashedRecords;
    await admin.save();

    return {
      recoveryCodes: plainCodes,
      recoveryCodesRemaining: hashedRecords.length,
    };
  }

  /**
   * Returns current backend-enforced admin session timings without extending the inactivity deadline.
   */
  static getSessionStatus(adminUser) {
    if (!adminUser || adminUser.role !== USER_ROLES.ADMIN) {
      throw createHttpError('Forbidden: Administrator access required', 403);
    }

    const now = new Date();
    const expiresAt = adminUser.adminSessionExpiresAt
      ? new Date(adminUser.adminSessionExpiresAt)
      : null;
    const remainingMs = expiresAt ? Math.max(0, expiresAt.getTime() - now.getTime()) : null;

    return {
      active: remainingMs === null ? true : remainingMs > 0,
      timeoutMs: ADMIN_SESSION_TIMEOUT_MS,
      warningThresholdMs: ADMIN_SESSION_WARNING_MS,
      lastActivityAt: adminUser.adminSessionLastActivityAt || null,
      expiresAt,
      remainingMs,
      serverNow: now,
    };
  }

  /**
   * Extends the administrator's inactivity deadline and issues a fresh session JWT.
   */
  static async extendSession(adminId) {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== USER_ROLES.ADMIN || !admin.isActive || admin.deletedAt) {
      throw createHttpError('Administrator account unavailable', 401);
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TIMEOUT_MS);
    admin.adminSessionLastActivityAt = now;
    admin.adminSessionExpiresAt = expiresAt;
    await admin.save();

    const token = generateToken({
      id: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      tv: admin.tokenVersion || 0,
      twoFactorVerified: Boolean(admin.adminTwoFactorEnabled),
    });

    return {
      extended: true,
      timeoutMs: ADMIN_SESSION_TIMEOUT_MS,
      warningThresholdMs: ADMIN_SESSION_WARNING_MS,
      lastActivityAt: now,
      expiresAt,
      remainingMs: ADMIN_SESSION_TIMEOUT_MS,
      token,
    };
  }
}

export default AdminSecurityService;
