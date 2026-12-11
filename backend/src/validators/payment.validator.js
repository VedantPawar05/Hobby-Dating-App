import { z } from 'zod';
import {
  ALLOWED_PAYMENT_STATUSES,
  ALLOWED_DUMMY_PAYMENT_OUTCOMES,
} from '../constants/payment.constants.js';

export const initiatePaymentSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(4, 'Idempotency key must be at least 4 characters')
      .max(120, 'Idempotency key cannot exceed 120 characters')
      .optional(),
  })
  .strict();

export const processDummyPaymentSchema = z
  .object({
    outcome: z.enum(ALLOWED_DUMMY_PAYMENT_OUTCOMES, {
      error: () =>
        `Simulation outcome must be one of: ${ALLOWED_DUMMY_PAYMENT_OUTCOMES.join(', ')}`,
    }),
    reason: z
      .string()
      .trim()
      .max(300, 'Reason cannot exceed 300 characters')
      .optional()
      .default(''),
  })
  .strict();

export const paymentQuerySchema = z.object({
  status: z.enum(ALLOWED_PAYMENT_STATUSES).optional(),
  bookingId: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, 'Invalid bookingId filter')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
