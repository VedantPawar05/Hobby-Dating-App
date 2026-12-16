import { z } from 'zod';

export function extractIndianMobileDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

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
      .refine((val) => /^[+\d\s().-]+$/.test(val), {
        message: 'Phone number contains invalid characters',
      })
      .refine((val) => /^[6-9]\d{9}$/.test(extractIndianMobileDigits(val)), {
        message: 'Please enter a valid 10-digit Indian mobile number',
      }),
    preferredTime: z
      .enum(['morning', 'afternoon', 'evening', 'anytime'])
      .optional()
      .default('anytime'),
    topic: z
      .enum(['', 'Booking', 'Payment', 'Account / Login', 'QR / Mixer'])
      .optional()
      .default(''),
    message: z
      .string({ error: 'Please share how we can help' })
      .trim()
      .min(15, 'Please share at least 15 meaningful characters about how we can help')
      .max(500, 'Message cannot exceed 500 characters'),
    // Hidden spam honeypot field — legitimate UI leaves this blank
    website: z.string().max(100).optional().default(''),
  })
  .strict('Unrecognized fields provided for callback request');
