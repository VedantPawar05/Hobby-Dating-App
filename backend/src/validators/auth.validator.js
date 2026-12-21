import { z } from 'zod';
import {
  GENDERS,
  CONNECTION_PREFERENCES,
  SUPPORTED_INTERESTS,
  normalizeGender,
  normalizeConnectionPreference,
} from '../constants/user.constants.js';
import { normalizeCityName } from '../utils/city.js';

export const strongPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain at least one uppercase letter, one lowercase letter, and one number'
  );

export const registerSchema = z
  .object({
    fullName: z
      .string({ error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    password: strongPasswordSchema,
    dateOfBirth: z
      .union([z.string(), z.date()], {
        error: 'Date of birth is required',
      })
      .refine((val) => !isNaN(new Date(val).getTime()), {
        message: 'Invalid date format for date of birth',
      })
      .transform((val) => new Date(val))
      .refine(
        (date) => {
          const cutoff = new Date();
          cutoff.setFullYear(cutoff.getFullYear() - 18);
          return date <= cutoff;
        },
        { message: 'Users must be at least 18 years of age' }
      ),
    gender: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? null : normalizeGender(val)),
      z
        .enum(GENDERS, {
          error: () => `Gender must be one of: ${GENDERS.join(', ')}`,
        })
        .nullable()
        .optional()
        .default(null)
    ),
    connectionPreference: z.preprocess(
      (val) =>
        val === '' || val === null || val === undefined
          ? 'Both'
          : normalizeConnectionPreference(val),
      z
        .enum(CONNECTION_PREFERENCES, {
          error: () =>
            `Connection preference must be one of: ${CONNECTION_PREFERENCES.join(', ')}`,
        })
        .optional()
        .default('Both')
    ),
    city: z
      .string({ error: 'City is required' })
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City cannot exceed 100 characters')
      .transform(normalizeCityName),
    locality: z
      .string()
      .trim()
      .max(100, 'Area or locality cannot exceed 100 characters')
      .optional()
      .default(''),
    bio: z
      .string()
      .trim()
      .max(500, 'Bio cannot exceed 500 characters')
      .optional()
      .default(''),
    interests: z.preprocess(
      (val) =>
        Array.isArray(val)
          ? [...new Set(val.map((item) => String(item).trim().toLowerCase()).filter(Boolean))]
          : val,
      z
        .array(
          z.enum(SUPPORTED_INTERESTS, {
            error: () =>
              `Each interest must be one of the supported values: ${SUPPORTED_INTERESTS.join(', ')}`,
          })
        )
        .max(20, 'Cannot select more than 20 interests')
        .optional()
        .default([])
    ),
    profilePicture: z
      .string()
      .trim()
      .url('Profile picture must be a valid URL')
      .refine((val) => /^https?:\/\//i.test(val), {
        message: 'Profile picture URL must use HTTP or HTTPS',
      })
      .or(z.literal(''))
      .optional()
      .nullable()
      .transform((val) => (val === '' ? null : val)),
  })
  .strict('Unpermitted fields provided for registration');

export const loginSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password cannot be empty'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
  })
  .strict('Unrecognized fields provided')
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const forgotPasswordSchema = z
  .object({
    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
  })
  .strict('Unrecognized fields provided');

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ error: 'Reset token is required' })
      .trim()
      .min(16, 'Invalid reset token format')
      .max(256, 'Invalid reset token format'),
    newPassword: strongPasswordSchema,
  })
  .strict('Unrecognized fields provided');

export const verifyEmailSchema = z
  .object({
    token: z
      .string({ error: 'Verification token is required' })
      .trim()
      .min(16, 'Invalid verification token format')
      .max(256, 'Invalid verification token format'),
  })
  .strict('Unrecognized fields provided');

export const resendVerificationSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address')
      .optional(),
  })
  .strict('Unrecognized fields provided');

export const adminTwoFactorLoginVerifySchema = z
  .object({
    challengeToken: z
      .string({ error: 'Two-factor challenge token is required' })
      .trim()
      .min(16, 'Invalid two-factor challenge token'),
    code: z
      .string({ error: 'Verification code is required' })
      .trim()
      .min(6, 'Verification code must be at least 6 characters')
      .max(20, 'Verification code cannot exceed 20 characters'),
  })
  .strict('Unrecognized fields provided');

export const adminTwoFactorSetupSchema = z
  .object({
    currentPassword: z
      .string({ error: 'Current password is required' })
      .min(1, 'Current password is required'),
  })
  .strict('Unrecognized fields provided');

export const adminTwoFactorCodeSchema = z
  .object({
    code: z
      .string({ error: 'Verification code is required' })
      .trim()
      .min(6, 'Verification code must be 6 digits')
      .max(20, 'Verification code cannot exceed 20 characters'),
  })
  .strict('Unrecognized fields provided');

export const adminTwoFactorDisableSchema = z
  .object({
    currentPassword: z
      .string({ error: 'Current password is required' })
      .min(1, 'Current password is required'),
    code: z
      .string({ error: 'Verification or recovery code is required' })
      .trim()
      .min(6, 'Code must be at least 6 characters')
      .max(20, 'Code cannot exceed 20 characters'),
  })
  .strict('Unrecognized fields provided');



