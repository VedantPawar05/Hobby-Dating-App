import { z } from 'zod';

export const createCallbackRequestSchema = z
  .object({
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters'),
    email: z
      .string({ error: 'Email address is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address')
      .max(150, 'Email cannot exceed 150 characters'),
    phone: z
      .string({ error: 'Phone number is required' })
      .trim()
      .regex(/^[+\d\s().-]{7,25}$/, 'Please enter a valid phone number')
      .refine((val) => val.replace(/\D/g, '').length >= 7, {
        message: 'Phone number must contain at least 7 digits',
      }),
    preferredTime: z
      .enum(['morning', 'afternoon', 'evening', 'anytime'])
      .optional()
      .default('anytime'),
    message: z
      .string({ error: 'Please share a brief note about how we can help' })
      .trim()
      .min(5, 'Please share at least 5 characters about your request')
      .max(500, 'Message cannot exceed 500 characters'),
    // Hidden spam honeypot field — legitimate UI leaves this blank
    website: z.string().max(100).optional().default(''),
  })
  .strict('Unrecognized fields provided for callback request');
