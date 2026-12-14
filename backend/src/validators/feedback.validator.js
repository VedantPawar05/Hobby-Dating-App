import { z } from 'zod';
import mongoose from 'mongoose';

export const submitFeedbackSchema = z
  .object({
    rating: z
      .number({ error: 'Rating is required' })
      .int('Rating must be a whole number between 1 and 5')
      .min(1, 'Rating must be between 1 and 5')
      .max(5, 'Rating must be between 1 and 5'),
    connectionHelpfulness: z
      .number()
      .int('Helpfulness rating must be a whole number between 1 and 5')
      .min(1, 'Helpfulness rating must be between 1 and 5')
      .max(5, 'Helpfulness rating must be between 1 and 5')
      .optional()
      .nullable(),
    comment: z
      .string()
      .trim()
      .max(1000, 'Comment cannot exceed 1000 characters')
      .optional()
      .default(''),
    improvementSuggestion: z
      .string()
      .trim()
      .max(1000, 'Suggestion cannot exceed 1000 characters')
      .optional()
      .default(''),
  })
  .strict('Unrecognized fields provided in feedback submission');

export const adminFeedbackQuerySchema = z.object({
  eventId: z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Invalid event ID format',
    })
    .optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
