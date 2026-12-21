import { z } from 'zod';
import mongoose from 'mongoose';
import {
  GENDERS,
  ALLOWED_ROLES,
  CONNECTION_PREFERENCES,
  SUPPORTED_INTERESTS,
  normalizeGender,
  normalizeConnectionPreference,
} from '../constants/user.constants.js';
import { normalizeCityName } from '../utils/city.js';

export const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters')
      .optional(),
    city: z
      .string()
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City cannot exceed 100 characters')
      .transform(normalizeCityName)
      .optional(),
    locality: z
      .string()
      .trim()
      .max(100, 'Area or locality cannot exceed 100 characters')
      .optional(),
    onboardingCompleted: z.boolean().optional(),
    gender: z.preprocess(
      (val) => (val === '' ? null : typeof val === 'string' ? normalizeGender(val) : val),
      z
        .enum(GENDERS, {
          error: () => `Gender must be one of: ${GENDERS.join(', ')}`,
        })
        .nullable()
        .optional()
    ),
    connectionPreference: z.preprocess(
      (val) => (typeof val === 'string' ? normalizeConnectionPreference(val) : val),
      z
        .enum(CONNECTION_PREFERENCES, {
          error: () =>
            `Connection preference must be one of: ${CONNECTION_PREFERENCES.join(', ')}`,
        })
        .optional()
    ),
    bio: z
      .string()
      .trim()
      .max(500, 'Bio cannot exceed 500 characters')
      .optional(),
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
    dateOfBirth: z
      .union([z.string(), z.date()])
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
      )
      .optional(),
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
    ),
    privacy: z
      .object({
        profileVisibility: z.enum(['public', 'members_only', 'matches_only']).optional(),
        showInterests: z.boolean().optional(),
        showCity: z.boolean().optional(),
        allowDiscovery: z.boolean().optional(),
      })
      .strict('Unrecognized fields in privacy settings')
      .optional(),
  })
  .strict('Unrecognized fields are not permitted in profile updates');

export const blockUserSchema = z
  .object({
    targetUserId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid target user ID format'),
    reason: z.string().trim().max(200).optional().default(''),
  })
  .strict('Unrecognized fields provided for block request');

export const deactivateAccountSchema = z
  .object({
    password: z.string().min(1, 'Password is required to confirm account deactivation'),
    reason: z.string().trim().max(500).optional().default(''),
  })
  .strict('Unrecognized fields provided for account deactivation');

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, 'Password is required to confirm account deletion'),
    confirmation: z.literal('DELETE', {
      errorMap: () => ({ message: 'Please type DELETE to confirm permanent account deletion' }),
    }),
    reason: z.string().trim().max(500).optional().default(''),
  })
  .strict('Unrecognized fields provided for account deletion');

export const updateUserRoleSchema = z
  .object({
    role: z.enum(ALLOWED_ROLES, {
      error: () => `Role must be one of: ${ALLOWED_ROLES.join(', ')}`,
    }),
    reason: z
      .string()
      .trim()
      .max(500, 'Reason cannot exceed 500 characters')
      .optional()
      .default(''),
  })
  .strict('Unrecognized fields provided for role update');
