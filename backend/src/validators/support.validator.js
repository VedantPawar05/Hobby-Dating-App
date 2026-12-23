import { z } from 'zod';

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

const DUMMY_MOBILE_PATTERNS = [
  /^(\d)\1{9}$/, // e.g. 9999999999, 8888888888
  /^[6-9]0{9}$/, // e.g. 9000000000
  /^(\d{2})\1{4}$/, // e.g. 9898989898, 9090909090
];

export function isStrictEmail(raw) {
  const email = String(raw || '').trim();
  if (!email || email.length > 150 || email.includes('..')) return false;
  return STRICT_EMAIL_REGEX.test(email);
}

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

export function isValidIndianMobile(raw) {
  const cleaned = String(raw || '').trim();
  if (!cleaned || !/^\+?[\d\s().-]+$/.test(cleaned)) {
    return false;
  }
  if (cleaned.startsWith('+') && !/^\+91(?:[\s().-]*\d){10}$/.test(cleaned)) {
    return false;
  }
  const normalized = extractIndianMobileDigits(cleaned);
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return false;
  }
  return !DUMMY_MOBILE_PATTERNS.some((pattern) => pattern.test(normalized));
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
      .refine(isStrictEmail, {
        message: 'Please provide a valid email address',
      })
      .max(150, 'Email cannot exceed 150 characters'),
    phone: z
      .string({ error: 'Phone number is required' })
      .trim()
      .refine((val) => /^\+?[\d\s().-]+$/.test(val), {
        message: 'Phone number contains invalid characters',
      })
      .refine(isValidIndianMobile, {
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
