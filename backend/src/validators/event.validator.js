import { z } from 'zod';
import {
  EVENT_CATEGORIES,
  ALLOWED_EVENT_STATUSES,
  EVENT_STATUSES,
} from '../constants/event.constants.js';
import { normalizeCityName, resolveSupportedCity } from '../utils/city.js';

export const createEventSchema = z
  .object({
    title: z
      .string({ error: 'Event title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title cannot exceed 120 characters'),
    description: z
      .string({ error: 'Description is required' })
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(2000, 'Description cannot exceed 2000 characters'),
    category: z.enum(EVENT_CATEGORIES, {
      error: () => `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
    }),
    activityType: z.string().trim().max(100).optional().default(''),
    coverImage: z
      .string()
      .trim()
      .url('Cover image must be a valid URL')
      .refine((val) => /^https?:\/\//i.test(val), {
        message: 'Cover image URL must use HTTP or HTTPS',
      })
      .or(z.literal(''))
      .optional()
      .nullable()
      .transform((val) => (val === '' ? null : val)),
    location: z.object({
      city: z
        .string({ error: 'City is required' })
        .trim()
        .min(1, 'Please select a valid city.')
        .max(100, 'City cannot exceed 100 characters')
        .refine((val) => resolveSupportedCity(val) !== null, {
          message: 'Please select a valid city.',
        })
        .transform((val) => resolveSupportedCity(val)),
      address: z
        .string({ error: 'Address is required' })
        .trim()
        .min(3, 'Address must be at least 3 characters')
        .max(200, 'Address cannot exceed 200 characters'),
      latitude: z.number().min(-90).max(90).optional().nullable(),
      longitude: z.number().min(-180).max(180).optional().nullable(),
    }),
    startDateTime: z
      .string({ error: 'Start date and time is required' })
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Invalid start date and time format',
      })
      .transform((val) => new Date(val)),
    endDateTime: z
      .string({ error: 'End date and time is required' })
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Invalid end date and time format',
      })
      .transform((val) => new Date(val)),
    capacity: z
      .number({ error: 'Capacity is required' })
      .int('Capacity must be an integer')
      .min(1, 'Capacity must be at least 1 slot'),
    price: z
      .number()
      .min(0, 'Price cannot be negative')
      .optional()
      .default(0),
    status: z
      .enum([EVENT_STATUSES.DRAFT, EVENT_STATUSES.PENDING], {
        error: () =>
          'Organizers can only create events in draft or pending review status',
      })
      .optional()
      .default(EVENT_STATUSES.DRAFT),
  })
  .refine((data) => data.startDateTime.getTime() > Date.now(), {
    message: 'Event start date and time must be in the future.',
    path: ['startDateTime'],
  })
  .refine((data) => data.endDateTime > data.startDateTime, {
    message: 'Event end date and time must be after the start date and time.',
    path: ['endDateTime'],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    activityType: z.string().trim().max(100).optional(),
    coverImage: z
      .string()
      .trim()
      .url('Cover image must be a valid URL')
      .refine((val) => /^https?:\/\//i.test(val), {
        message: 'Cover image URL must use HTTP or HTTPS',
      })
      .or(z.literal(''))
      .optional()
      .nullable()
      .transform((val) => (val === '' ? null : val)),
    location: z
      .object({
        city: z
          .string()
          .trim()
          .min(1, 'Please select a valid city.')
          .max(100, 'City cannot exceed 100 characters')
          .refine((val) => resolveSupportedCity(val) !== null, {
            message: 'Please select a valid city.',
          })
          .transform((val) => resolveSupportedCity(val))
          .optional(),
        address: z.string().trim().min(3).max(200).optional(),
        latitude: z.number().min(-90).max(90).optional().nullable(),
        longitude: z.number().min(-180).max(180).optional().nullable(),
      })
      .optional(),
    startDateTime: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Invalid start date and time format',
      })
      .transform((val) => new Date(val))
      .optional(),
    endDateTime: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Invalid end date and time format',
      })
      .transform((val) => new Date(val))
      .optional(),
    capacity: z.number().int().min(1).optional(),
    price: z.number().min(0).optional(),
    status: z
      .enum([EVENT_STATUSES.DRAFT, EVENT_STATUSES.PENDING, EVENT_STATUSES.CANCELLED], {
        error: () =>
          'Event updates can only transition status to draft, pending, or cancelled',
      })
      .optional(),
  })
  .strict('Unpermitted fields provided for event update')
  .refine(
    (data) => {
      if (data.startDateTime) {
        return data.startDateTime.getTime() > Date.now();
      }
      return true;
    },
    {
      message: 'Event start date and time must be in the future.',
      path: ['startDateTime'],
    }
  )
  .refine(
    (data) => {
      if (data.startDateTime && data.endDateTime) {
        return data.endDateTime > data.startDateTime;
      }
      return true;
    },
    {
      message: 'Event end date and time must be after the start date and time.',
      path: ['endDateTime'],
    }
  );

export const eventQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    category: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === 'All' || val === '' ? undefined : val))
      .refine(
        (val) => !val || EVENT_CATEGORIES.includes(val),
        `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`
      ),
    city: z.string().trim().optional(),
    activityType: z.string().trim().optional(),
    date: z
      .string()
      .trim()
      .refine((val) => !val || !isNaN(Date.parse(val)), 'Invalid date format')
      .optional(),
    startDate: z
      .string()
      .trim()
      .refine((val) => !val || !isNaN(Date.parse(val)), 'Invalid startDate')
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine((val) => !val || !isNaN(Date.parse(val)), 'Invalid endDate')
      .optional(),
    priceType: z.enum(['all', 'free', 'paid']).optional(),
    minPrice: z.coerce.number().min(0, 'minPrice cannot be negative').optional(),
    maxPrice: z.coerce.number().min(0, 'maxPrice cannot be negative').optional(),
    availability: z.enum(['all', 'available', 'full']).optional(),
    timeframe: z.enum(['upcoming', 'past']).optional().default('upcoming'),
    isFree: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((val) => (typeof val === 'string' ? val === 'true' : val))
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z
      .enum(['startDateTime', 'endDateTime', 'createdAt', 'price', 'title', 'bookedCount'])
      .default('startDateTime'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .refine(
    (data) => {
      if (data.minPrice !== undefined && data.maxPrice !== undefined) {
        return data.minPrice <= data.maxPrice;
      }
      return true;
    },
    {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['maxPrice'],
    }
  )
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.startDate) <= new Date(data.endDate);
      }
      return true;
    },
    {
      message: 'startDate must be earlier than or equal to endDate',
      path: ['endDate'],
    }
  );

export const organizerEventsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(ALLOWED_EVENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const attendeesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const checkInSchema = z
  .object({
    qrData: z.string().trim().min(1, 'QR payload cannot be empty').max(1000).optional(),
    checkInCode: z
      .string()
      .trim()
      .min(4, 'Check-in code must be at least 4 characters')
      .max(64, 'Check-in code cannot exceed 64 characters')
      .optional(),
  })
  .strict('Unrecognized fields provided for check-in')
  .refine((data) => Boolean(data.qrData || data.checkInCode), {
    message: 'Either qrData or checkInCode is required',
  });
