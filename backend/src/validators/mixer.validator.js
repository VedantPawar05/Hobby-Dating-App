import mongoose from 'mongoose';
import { z } from 'zod';

export const mixerQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export const createMixerTagSchema = z
  .object({
    toUserId: z
      .string({ error: 'Target attendee ID (toUserId) is required' })
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: 'Invalid target attendee ID format',
      }),
  })
  .strict('Unrecognized fields provided');

export const matchesQuerySchema = z.object({
  eventId: z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Invalid event ID format',
    })
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createConnectionRequestSchema = z
  .object({
    toUserId: z
      .string({ error: 'Target attendee ID (toUserId) is required' })
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: 'Invalid target attendee ID format',
      }),
    note: z.string().trim().max(240, 'Note cannot exceed 240 characters').optional().default(''),
  })
  .strict('Unrecognized fields provided');

export const respondConnectionRequestSchema = z
  .object({
    action: z.enum(['accept', 'reject', 'cancel'], {
      error: () => 'Action must be one of: accept, reject, cancel',
    }),
  })
  .strict('Unrecognized fields provided');

export const createDiscussionMessageSchema = z
  .object({
    content: z
      .string({ error: 'Message content is required' })
      .trim()
      .min(1, 'Message cannot be empty')
      .max(1000, 'Message cannot exceed 1000 characters'),
  })
  .strict('Unrecognized fields provided');

export const discussionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export const photoQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});


