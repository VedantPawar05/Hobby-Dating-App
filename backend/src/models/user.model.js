import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  USER_ROLES,
  ALLOWED_ROLES,
  GENDERS,
  CONNECTION_PREFERENCES,
  SUPPORTED_INTERESTS,
  normalizeGender,
  normalizeConnectionPreference,
} from '../constants/user.constants.js';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Prevents password from being returned in normal queries
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    gender: {
      type: String,
      set: (val) => (val === null || val === undefined || val === '' ? null : normalizeGender(val)),
      enum: {
        values: GENDERS,
        message: '{VALUE} is not a valid gender option',
      },
      default: null,
    },
    connectionPreference: {
      type: String,
      set: (val) =>
        val === null || val === undefined || val === ''
          ? 'Both'
          : normalizeConnectionPreference(val),
      enum: {
        values: CONNECTION_PREFERENCES,
        message: '{VALUE} is not a valid connection preference',
      },
      default: 'Both',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [100, 'City cannot exceed 100 characters'],
      index: true,
    },
    locality: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Area or locality cannot exceed 100 characters'],
    },
    onboardingCompleted: {
      type: Boolean,
    },
    onboardingCompletedAt: {
      type: Date,
      default: null,
    },
    profilePicture: {
      type: String,
      default: null,
      trim: true,
    },
    bio: {
      type: String,
      default: '',
      maxlength: [500, 'Bio cannot exceed 500 characters'],
    },
    interests: {
      type: [String],
      default: [],
      set: (arr) =>
        Array.isArray(arr)
          ? [...new Set(arr.map((item) => String(item).trim().toLowerCase()).filter(Boolean))]
          : [],
      validate: {
        validator(arr) {
          if (!Array.isArray(arr)) return false;
          if (arr.length > 20) return false;
          return arr.every((item) => SUPPORTED_INTERESTS.includes(item));
        },
        message: 'Interests must be a list of up to 20 supported hobby values',
      },
    },
    role: {
      type: String,
      enum: {
        values: ALLOWED_ROLES,
        message: '{VALUE} is not a valid role',
      },
      default: USER_ROLES.USER,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    privacy: {
      profileVisibility: {
        type: String,
        enum: ['public', 'members_only', 'matches_only'],
        default: 'members_only',
      },
      showInterests: {
        type: Boolean,
        default: true,
      },
      showCity: {
        type: Boolean,
        default: true,
      },
      allowDiscovery: {
        type: Boolean,
        default: true,
      },
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    emailVerificationTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    adminTwoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    adminTwoFactorSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    adminTwoFactorPendingSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    adminTwoFactorLastUsedStep: {
      type: Number,
      default: null,
      select: false,
    },
    adminTwoFactorRecoveryCodeHashes: {
      type: [
        {
          _id: false,
          hash: { type: String, required: true },
          usedAt: { type: Date, default: null },
        },
      ],
      default: [],
      select: false,
    },
    adminSessionLastActivityAt: {
      type: Date,
      default: null,
    },
    adminSessionExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    bufferTimeoutMS: 2000,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.emailVerificationTokenHash;
        delete ret.emailVerificationExpiresAt;
        delete ret.adminTwoFactorSecretEncrypted;
        delete ret.adminTwoFactorPendingSecretEncrypted;
        delete ret.adminTwoFactorLastUsedStep;
        delete ret.adminTwoFactorRecoveryCodeHashes;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.emailVerificationTokenHash;
        delete ret.emailVerificationExpiresAt;
        delete ret.adminTwoFactorSecretEncrypted;
        delete ret.adminTwoFactorPendingSecretEncrypted;
        delete ret.adminTwoFactorLastUsedStep;
        delete ret.adminTwoFactorRecoveryCodeHashes;
        delete ret.__v;
        return ret;
      },
    },
  }
);

/**
 * Pre-save middleware to automatically hash modified passwords.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

/**
 * Compares candidate password with stored hash.
 * @param {string} candidatePassword
 * @returns {Promise<boolean>}
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    throw new Error('Password hash not selected in query');
  }
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Returns whether a decoded JWT token has been invalidated by logout, password change/reset,
 * suspension, deactivation, or account deletion.
 *
 * @param {{ tv?: number, iat?: number }} decoded
 * @returns {boolean}
 */
userSchema.methods.hasTokenBeenRevoked = function (decoded) {
  if (!decoded) return true;
  const currentVersion = Number(this.tokenVersion || 0);
  if (currentVersion > 0 && decoded.tv !== currentVersion) {
    return true;
  }
  if (typeof decoded.tv === 'number' && decoded.tv !== currentVersion) {
    return true;
  }
  return false;
};

/**
 * Returns a safe representation of the user object excluding password and internal tokens.
 * @returns {Record<string, any>}
 */
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpiresAt;
  delete obj.emailVerificationTokenHash;
  delete obj.emailVerificationExpiresAt;
  delete obj.adminTwoFactorSecretEncrypted;
  delete obj.adminTwoFactorPendingSecretEncrypted;
  delete obj.adminTwoFactorLastUsedStep;
  delete obj.adminTwoFactorRecoveryCodeHashes;
  delete obj.__v;
  return obj;
};

export const User = mongoose.model('User', userSchema);
export default User;

