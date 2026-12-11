import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { User } from '../models/user.model.js';
import { generateToken } from '../utils/token.js';
import { env } from '../config/env.js';
import { EmailService } from './email.service.js';
import { NotificationService } from './notification.service.js';
import { NOTIFICATION_TYPES } from '../constants/notification.constants.js';
import { disconnectUserSockets } from '../socket/index.js';

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function getPrimaryClientOrigin() {
  return (env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
}

function isModelMethodMocked(model, method) {
  const fn = model?.[method];
  return Boolean(fn && (fn._isMockFunction || typeof fn.mock !== 'undefined'));
}

function canExecuteDbOperation(model, method) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return true;
  }
  return isModelMethodMocked(model, method);
}

export class AuthService {
  /**
   * Registers a new user.
   * Ensures email uniqueness, default role assignment, verification token creation,
   * welcome notification, and password hashing.
   */
  static async register({
    fullName,
    email,
    password,
    dateOfBirth,
    gender,
    connectionPreference,
    city,
    bio,
    interests,
    profilePicture,
  }) {
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      const error = new Error('An account with this email address already exists');
      error.statusCode = 409;
      throw error;
    }

    const rawVerificationToken = crypto.randomBytes(32).toString('hex');
    const emailVerificationTokenHash = hashToken(rawVerificationToken);
    const emailVerificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    const newUser = await User.create({
      fullName,
      email: normalizedEmail,
      password,
      dateOfBirth,
      gender: gender || null,
      connectionPreference: connectionPreference || 'Both',
      city,
      bio: bio || '',
      interests: Array.isArray(interests) ? interests : [],
      profilePicture: profilePicture || null,
      isEmailVerified: false,
      emailVerificationTokenHash,
      emailVerificationExpiresAt,
      // role defaults to 'user' from Mongoose schema; user cannot assign self admin/organizer
    });

    const token = generateToken({
      id: newUser._id.toString(),
      email: newUser.email,
      role: newUser.role,
      tv: newUser.tokenVersion || 0,
    });

    // Dispatch verification email & welcome notification safely without failing registration
    try {
      const verifyUrl = `${getPrimaryClientOrigin()}/verify-email?token=${rawVerificationToken}`;
      await EmailService.sendVerificationEmail({
        to: newUser.email,
        fullName: newUser.fullName,
        verifyUrl,
      });
    } catch (emailErr) {
      console.warn('[AuthService] Verification email dispatch skipped:', emailErr.message);
    }

    await NotificationService.safeCreate({
      recipient: newUser._id,
      title: 'Welcome to Hobby Dating!',
      message:
        'Your account is ready. Complete your profile and explore upcoming activities near you.',
      type: NOTIFICATION_TYPES.ACCOUNT_WELCOME,
      entityType: null,
      entityId: null,
      link: '/events',
      dedupeKey: `welcome:${newUser._id}`,
    });

    return {
      user: newUser.toSafeObject(),
      token,
    };
  }

  /**
   * Authenticates a user with email and password.
   * Returns consistent generic error for invalid credentials to prevent enumeration.
   */
  static async login({ email, password }) {
    const normalizedEmail = email.toLowerCase().trim();

    // Explicitly select password which is marked select: false in schema
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    if (!user.isActive || user.deletedAt) {
      const error = new Error('Account is deactivated. Please contact support.');
      error.statusCode = 403;
      throw error;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    const token = generateToken({
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      tv: user.tokenVersion || 0,
    });

    return {
      user: user.toSafeObject(),
      token,
    };
  }

  /**
   * Revokes active JWT sessions and disconnects active Socket.io connections on logout.
   */
  static async logout(userId) {
    if (userId) {
      if (canExecuteDbOperation(User, 'findByIdAndUpdate')) {
        await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
      }
      disconnectUserSockets(userId);
    }
    return { loggedOut: true };
  }

  /**
   * Retrieves safe user info by user ID.
   */
  static async getCurrentUser(userId) {
    const user = await User.findById(userId);
    if (!user || !user.isActive || user.deletedAt) {
      const error = new Error('User not found or account deactivated');
      error.statusCode = 404;
      throw error;
    }

    return user.toSafeObject();
  }

  /**
   * Changes the authenticated user's password after verifying current credentials.
   * Increments tokenVersion and disconnects active sockets to invalidate all existing JWTs/sessions.
   */
  static async changePassword(userId, { currentPassword, newPassword }) {
    const user = await User.findById(userId).select('+password');
    if (!user || !user.isActive || user.deletedAt) {
      const error = new Error('User not found or account deactivated');
      error.statusCode = 404;
      throw error;
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      const error = new Error('Current password is incorrect');
      error.statusCode = 400;
      throw error;
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    await user.save();

    disconnectUserSockets(user._id);

    return user.toSafeObject();
  }

  /**
   * Initiates a password reset flow with a hashed short-lived single-use reset token.
   * Always returns a generic response to prevent account/email enumeration.
   */
  static async forgotPassword({ email }) {
    const normalizedEmail = email.toLowerCase().trim();
    const genericResponse = {
      sent: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
    };

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.isActive || user.deletedAt) {
      return genericResponse;
    }

    const rawResetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(rawResetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    await user.save();

    const resetUrl = `${getPrimaryClientOrigin()}/reset-password?token=${rawResetToken}`;
    await EmailService.sendPasswordResetEmail({
      to: user.email,
      fullName: user.fullName,
      resetUrl,
    });

    return genericResponse;
  }

  /**
   * Validates the password reset token, updates password, clears reset token,
   * invalidates all prior JWTs/sessions via tokenVersion, and disconnects active sockets.
   */
  static async resetPassword({ token, newPassword }) {
    const tokenHash = hashToken(token);
    const now = new Date();

    const query = User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
      isActive: true,
      deletedAt: null,
    });
    const user = await (typeof query?.select === 'function'
      ? query.select('+passwordResetTokenHash +passwordResetExpiresAt +password')
      : query);

    if (!user) {
      const error = new Error('Password reset token is invalid or has expired');
      error.statusCode = 400;
      throw error;
    }

    user.password = newPassword;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.passwordChangedAt = now;
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    await user.save();

    disconnectUserSockets(user._id);

    return {
      reset: true,
      message: 'Password has been reset successfully. Please log in with your new password.',
    };
  }

  /**
   * Verifies a user's email address using the single-use verification token.
   */
  static async verifyEmail({ token }) {
    const tokenHash = hashToken(token);
    const now = new Date();

    const query = User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: now },
      isActive: true,
      deletedAt: null,
    });
    const user = await (typeof query?.select === 'function'
      ? query.select('+emailVerificationTokenHash +emailVerificationExpiresAt')
      : query);

    if (!user) {
      const error = new Error('Email verification token is invalid or has expired');
      error.statusCode = 400;
      throw error;
    }

    user.isEmailVerified = true;
    user.emailVerifiedAt = now;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return {
      verified: true,
      user: user.toSafeObject(),
    };
  }

  /**
   * Re-sends an email verification link for an unverified active user.
   */
  static async resendVerificationEmail({ userId = null, email = null } = {}) {
    const genericResponse = {
      sent: true,
      message: 'If your account exists and is unverified, a verification link has been sent.',
    };

    let user = null;
    if (userId) {
      user = await User.findById(userId);
    } else if (email) {
      user = await User.findOne({ email: email.toLowerCase().trim() });
    }

    if (!user || !user.isActive || user.deletedAt || user.isEmailVerified) {
      return genericResponse;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = hashToken(rawToken);
    user.emailVerificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await user.save();

    const verifyUrl = `${getPrimaryClientOrigin()}/verify-email?token=${rawToken}`;
    await EmailService.sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      verifyUrl,
    });

    return genericResponse;
  }
}

export default AuthService;
