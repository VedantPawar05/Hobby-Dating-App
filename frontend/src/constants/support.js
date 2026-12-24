import { isValidEmail, validateEmail, extractApiFieldErrors } from '../utils/authValidation.js';

const rawSupportEmail = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim();
const rawSupportPhone = (process.env.NEXT_PUBLIC_SUPPORT_PHONE || '').trim();

export const SUPPORT_CONTACT = {
  email: rawSupportEmail || null,
  emailHref: rawSupportEmail
    ? `mailto:${rawSupportEmail}?subject=${encodeURIComponent('VibeMeet Support Inquiry')}`
    : null,
  isEmailConfigured: Boolean(rawSupportEmail),

  phoneDisplay: rawSupportPhone || null,
  phoneHref: rawSupportPhone ? `tel:${rawSupportPhone.replace(/[^\d+]/g, '')}` : null,
  isPhoneConfigured: Boolean(rawSupportPhone),
};

export const SUPPORT_TOPICS = ['Booking', 'Payment', 'Account / Login', 'QR / Mixer'];
export const SUPPORT_PREFERRED_TIMES = ['anytime', 'morning', 'afternoon', 'evening'];

const DUMMY_MOBILE_PATTERNS = [
  /^(\d)\1{9}$/, // e.g. 9999999999, 8888888888
  /^[6-9]0{9}$/, // e.g. 9000000000
  /^(\d{2})\1{4}$/, // e.g. 9898989898, 9090909090
];

export function normalizeIndianPhone(rawValue) {
  const digits = String(rawValue || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Validates an Indian mobile number and returns a clear inline error message or '' when valid.
 */
export function validateIndianPhone(rawValue) {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned) {
    return 'Mobile number is required.';
  }
  if (!/^\+?[\d\s().-]+$/.test(cleaned)) {
    return 'Phone number contains invalid characters.';
  }
  if (cleaned.startsWith('+') && !/^\+91(?:[\s().-]*\d){10}$/.test(cleaned)) {
    return 'Only Indian mobile numbers (+91 followed by 10 digits) are supported.';
  }
  const normalized = normalizeIndianPhone(cleaned);
  if (normalized.length !== 10) {
    return 'Please enter a complete 10-digit Indian mobile number.';
  }
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return 'Indian mobile numbers must start with 6, 7, 8, or 9.';
  }
  if (DUMMY_MOBILE_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return 'Please enter a real, active 10-digit mobile number.';
  }
  return '';
}

export function isValidIndianPhone(rawValue) {
  return validateIndianPhone(rawValue) === '';
}

/**
 * Validates a single callback / contact form field and returns an error string or ''.
 */
export function validateSupportCallbackField(field, value) {
  switch (field) {
    case 'name': {
      const trimmed = String(value || '').trim();
      if (!trimmed) return 'Full name is required.';
      if (trimmed.length < 2) return 'Please enter your full name (at least 2 characters).';
      if (trimmed.length > 100) return 'Full name cannot exceed 100 characters.';
      return '';
    }
    case 'email': {
      const trimmed = String(value || '').trim();
      if (!trimmed) return 'Email address is required.';
      if (trimmed.length > 150) return 'Email cannot exceed 150 characters.';
      if (!isValidEmail(trimmed)) {
        return validateEmail(trimmed);
      }
      return '';
    }
    case 'phone':
      return validateIndianPhone(value);
    case 'message': {
      const trimmed = String(value || '').trim();
      if (!trimmed) return 'Please describe how we can help.';
      if (trimmed.length < 15) {
        return 'Please share at least 15 meaningful characters about how we can help.';
      }
      if (trimmed.length > 500) return 'Message cannot exceed 500 characters.';
      return '';
    }
    case 'preferredTime':
      return SUPPORT_PREFERRED_TIMES.includes(value) ? '' : 'Please choose a valid time window.';
    case 'topic':
      return !value || SUPPORT_TOPICS.includes(value) ? '' : 'Please choose a valid topic.';
    default:
      return '';
  }
}

/**
 * Validates all callback / contact form fields and returns { errors, isValid }.
 */
export function validateSupportCallbackForm(formData) {
  const fields = ['name', 'email', 'phone', 'preferredTime', 'topic', 'message'];
  const errors = {};
  for (const field of fields) {
    const err = validateSupportCallbackField(field, formData?.[field]);
    if (err) errors[field] = err;
  }
  return { errors, isValid: Object.keys(errors).length === 0 };
}

/**
 * Builds a consistent confirmation summary for both /contact and the Footer callback modal.
 */
export function buildSubmittedCallbackSummary(res, fallback) {
  const created = res?.data?.callbackRequest;
  return {
    id: created?._id || null,
    name: created?.name || fallback.name,
    email: created?.email || fallback.email,
    phone: created?.phone || fallback.phone,
    preferredTime: created?.preferredTime || fallback.preferredTime,
    topic: created?.topic || fallback.topic || '',
    confirmationText:
      res?.message || 'Callback request received! Our support team will reach out shortly.',
  };
}

/**
 * Standardizes duplicate-request (429), validation (400), and server/network error feedback
 * across Contact Customer Support and the callback request modal.
 */
export function parseSupportCallbackError(err) {
  if (err?.status === 429) {
    return {
      isDuplicate: true,
      fieldErrors: {},
      bannerMessage:
        err?.message ||
        'A callback request for this email or phone was already submitted recently. Our team will reach out shortly.',
    };
  }

  const parsed = extractApiFieldErrors(
    err,
    'Unable to submit support request right now. Please try again.'
  );
  return {
    isDuplicate: false,
    fieldErrors: parsed.fieldErrors,
    bannerMessage: parsed.bannerMessage,
  };
}
