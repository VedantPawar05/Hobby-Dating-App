import { z } from 'zod';
import { EVENT_CATEGORIES } from '../constants/event.constants.js';
import { resolveSupportedCity } from '../utils/city.js';

const SUBSCRIBABLE_CATEGORIES = EVENT_CATEGORIES.filter((c) => c !== 'All');

export const subscribeWaitlistSchema = z
  .object({
    city: z
      .string({ error: 'City is required' })
      .trim()
      .min(1, 'Please select a valid city.')
      .refine((val) => resolveSupportedCity(val) !== null, {
        message: 'Please select a valid city.',
      })
      .transform((val) => resolveSupportedCity(val)),
    categories: z
      .array(
        z.enum(SUBSCRIBABLE_CATEGORIES, {
          error: () => `Category must be one of: ${SUBSCRIBABLE_CATEGORIES.join(', ')}`,
        })
      )
      .max(10, 'Cannot select more than 10 categories')
      .optional()
      .default([])
      .transform((arr) => [...new Set(arr)]),
    consent: z.literal(true, {
      error: () => 'Please confirm notification consent before subscribing.',
    }),
  })
  .strict('Unrecognized fields provided for waitlist subscription');
